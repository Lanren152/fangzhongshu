"""基于 MPFB 官方 game_engine 骨架的解剖学 FK 摆姿与正交剪影渲染器。

用法（无界面）：
  blender -b --python rig_pose.py -- --blend scene.blend --json poses3d.json --out out/ --render
可选参数：
  --pose <name>   只渲染指定姿势
  --res <W>x<H>   覆盖分辨率（如 1024x768 快速预览，默认沿用 scene.blend 的 2048x1536）
  --debug         打印关键解剖点世界坐标与穿模/高度诊断
"""
import bpy
import sys
import json
import math
import os
from mathutils import Vector, Euler, Quaternion

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def arg(name, default=None):
    if name in ARGS:
        idx = ARGS.index(name)
        if idx + 1 < len(ARGS):
            return ARGS[idx + 1]
    return default


def deg(x):
    return math.radians(x)


def rot_body_delta(rig, bone_name, q_delta):
    """在角色解剖 rest 坐标系（+X=左, -Y=前, +Z=上）中对单根骨头施加增量旋转。

    利用共轭 q_local = q_rest^-1 * q_delta * q_rest，使父子骨骼的 rest roll 完全抵消，
    沿 FK 链逐级干净叠加，绝不引入多余扭转或拉伸。
    """
    pb = rig.pose.bones.get(bone_name)
    if pb is None:
        return
    pb.rotation_mode = "QUATERNION"
    q_rest = pb.bone.matrix_local.to_quaternion()
    pb.rotation_quaternion = q_rest.inverted() @ q_delta @ q_rest


def euler_body(rx=0.0, ry=0.0, rz=0.0, order="XYZ"):
    return Euler((deg(rx), deg(ry), deg(rz)), order).to_quaternion()


def reset_rig(rig):
    rig.location = Vector((0.0, 0.0, 0.0))
    rig.rotation_mode = "QUATERNION"
    rig.rotation_quaternion = Quaternion((1.0, 0.0, 0.0, 0.0))
    rig.scale = Vector((1.0, 1.0, 1.0))
    for pb in rig.pose.bones:
        pb.location = Vector((0.0, 0.0, 0.0))
        pb.rotation_mode = "QUATERNION"
        pb.rotation_quaternion = Quaternion((1.0, 0.0, 0.0, 0.0))
        pb.scale = Vector((1.0, 1.0, 1.0))


def compute_arm_neutral_quats(rig, side):
    """计算将 A-pose 手臂拉回自然下垂直臂 (0,0,-1) 的基准增量旋转。"""
    upper = rig.data.bones.get(f"upperarm_{side}")
    lower = rig.data.bones.get(f"lowerarm_{side}")
    if not upper or not lower:
        return Quaternion(), Quaternion()
    # 上臂 rest 方向 -> (0, 0, -1)
    u_dir = (upper.tail_local - upper.head_local).normalized()
    q_u_neutral = u_dir.rotation_difference(Vector((0.0, 0.0, -1.0)))
    # 下臂在施加 q_u_neutral 后方向 -> (0, 0, -1)
    l_dir = (lower.tail_local - lower.head_local).normalized()
    l_after_u = (q_u_neutral @ l_dir).normalized()
    q_l_neutral = l_after_u.rotation_difference(Vector((0.0, 0.0, -1.0)))
    return q_u_neutral, q_l_neutral


def apply_hand_preset(rig, preset, sides=("l", "r")):
    """把自然张开的 rest 手指温柔收拢并微曲，使四指真正向中指靠拢贴合，消除剪影指缝。"""
    if not preset or preset == "rest":
        return
    # (a1, a2, a3, converge_t): converge_t 控制食指/无名指/小指朝中指指尖聚拢的强度
    presets = {
        "relaxed": (22.0, 30.0, 20.0, 0.78),
        "cupped":  (34.0, 46.0, 30.0, 0.94),
        "flat":    (8.0,  10.0, 6.0,  0.80),
    }
    a1, a2, a3, conv_t = presets.get(preset, presets["relaxed"])
    for side in sides:
        mid1 = rig.data.bones.get(f"middle_01_{side}")
        mid3 = rig.data.bones.get(f"middle_03_{side}")
        idx1 = rig.data.bones.get(f"index_01_{side}")
        if not mid1 or not mid3 or not idx1:
            continue
        mid_tip = mid3.tail_local
        idx_tip = idx1.tail_local
        for finger in ("index", "middle", "ring", "pinky"):
            for seg, ang in (("01", a1), ("02", a2), ("03", a3)):
                pb = rig.pose.bones.get(f"{finger}_{seg}_{side}")
                if pb is None:
                    continue
                pb.rotation_mode = "QUATERNION"
                q_curl = Quaternion((1.0, 0.0, 0.0), deg(ang))
                if seg == "01" and finger != "middle":
                    fy = (pb.bone.tail_local - pb.bone.head_local).normalized()
                    # 直接朝中指指尖方向收拢，消除指根间距造成的平行指缝
                    target_dir = (mid_tip - pb.bone.head_local).normalized()
                    q_adduct_arm = Quaternion().slerp(fy.rotation_difference(target_dir), conv_t)
                    q_rest = pb.bone.matrix_local.to_quaternion()
                    q_adduct = q_rest.inverted() @ q_adduct_arm @ q_rest
                    pb.rotation_quaternion = q_adduct @ q_curl
                else:
                    pb.rotation_quaternion = q_curl
        # 拇指强力收拢贴向食指，避免剪影竖出分叉大拇指
        t1 = rig.pose.bones.get(f"thumb_01_{side}")
        if t1 is not None:
            t1.rotation_mode = "QUATERNION"
            ty = (t1.bone.tail_local - t1.bone.head_local).normalized()
            t_target = (idx_tip - t1.bone.head_local).normalized()
            q_t_arm = Quaternion().slerp(ty.rotation_difference(t_target), min(0.95, conv_t * 0.92))
            q_rest = t1.bone.matrix_local.to_quaternion()
            t1.rotation_quaternion = (q_rest.inverted() @ q_t_arm @ q_rest) @ Quaternion((1.0, 0.0, 0.0), deg(a1 * 0.35))
        for seg, ang in (("02", a2 * 0.55), ("03", a3 * 0.50)):
            pb = rig.pose.bones.get(f"thumb_{seg}_{side}")
            if pb is not None:
                pb.rotation_mode = "QUATERNION"
                pb.rotation_quaternion = Quaternion((1.0, 0.0, 0.0), deg(ang))


def orient_hands_edge_on(rig, cfg):
    """系统性防止剪影出现张开的五指巴掌：
    检查每只手掌法线在视线方向(世界Y轴)的分量；若手掌朝向镜头(|n_palm.y|>=0.32)，
    绕前臂/手掌纵轴做最小角度旋前/旋后(±85°内)使手掌转成侧向(与视线平行)；
    若前臂本身正对镜头无法转成侧向，自动升级该侧手指为强收拢 cupped 兜底。
    """
    pose = cfg.get("pose", {})
    if pose.get("hand_edge") is False:
        return
    mw3 = rig.matrix_world.to_3x3()
    for side in ("l", "r"):
        pb_low = rig.pose.bones.get(f"lowerarm_{side}")
        pb_hand = rig.pose.bones.get(f"hand_{side}")
        pb_idx = rig.pose.bones.get(f"index_01_{side}")
        pb_mid = rig.pose.bones.get(f"middle_01_{side}")
        pb_pky = rig.pose.bones.get(f"pinky_01_{side}")
        if not all((pb_low, pb_hand, pb_idx, pb_mid, pb_pky)):
            continue
        hand_axis = (mw3 @ (pb_mid.tail - pb_hand.head))
        palm_width = (mw3 @ (pb_idx.head - pb_pky.head))
        if hand_axis.length < 1e-5 or palm_width.length < 1e-5:
            continue
        hand_axis.normalize()
        palm_width.normalize()
        n_palm = palm_width.cross(hand_axis)
        if n_palm.length < 1e-5:
            continue
        n_palm.normalize()
        if abs(n_palm.y) < 0.32:
            continue

        # 旋转轴取手掌/前臂纵轴（优先 hand_axis，保证旋前/旋后自然贴合手腕）
        a = hand_axis
        n_par = a * n_palm.dot(a)
        n_perp = n_palm - n_par
        perp_len = n_perp.length
        if perp_len > 1e-4:
            e1 = n_perp / perp_len
            e2 = a.cross(e1)
            # 在 [-85°, +85°] 内寻找使 |(n_par + perp_len*(cos(th)*e1 + sin(th)*e2)).y| 最小的旋转角
            max_rad = deg(85.0)
            cands = [-max_rad, max_rad, 0.0]
            # 令 n_par.y + perp_len*(e1.y*cos + e2.y*sin) = 0
            r_amp = math.hypot(e1.y, e2.y)
            if r_amp > 1e-6:
                phi = math.atan2(e2.y, e1.y)
                rhs = -n_par.y / (perp_len * r_amp)
                if abs(rhs) <= 1.0:
                    d = math.acos(max(-1.0, min(1.0, rhs)))
                    for raw_th in (phi + d, phi - d):
                        th = math.atan2(math.sin(raw_th), math.cos(raw_th))
                        if abs(th) <= max_rad:
                            cands.append(th)
                else:
                    # 无法归零时取使同号项绝对值最小的角度
                    raw_th = phi + (math.pi if n_par.y > 0 else 0.0)
                    th = math.atan2(math.sin(raw_th), math.cos(raw_th))
                    if abs(th) <= max_rad:
                        cands.append(th)
            best_th = min(cands, key=lambda t: abs(n_par.y + perp_len * (e1.y * math.cos(t) + e2.y * math.sin(t))))
            new_ny = abs(n_par.y + perp_len * (e1.y * math.cos(best_th) + e2.y * math.sin(best_th)))

            # 将世界空间绕 a 旋转 best_th 换算到 hand_{side} 局部四元数增量
            q_delta_w = Quaternion(a, best_th)
            R_hand_w = (rig.matrix_world @ pb_hand.matrix).to_quaternion()
            q_delta_local = R_hand_w.inverted() @ q_delta_w @ R_hand_w
            pb_hand.rotation_mode = "QUATERNION"
            pb_hand.rotation_quaternion = pb_hand.rotation_quaternion @ q_delta_local
            if new_ny > 0.45:
                apply_hand_preset(rig, "cupped", sides=(side,))
        else:
            apply_hand_preset(rig, "cupped", sides=(side,))


def apply_body_pose(rig, cfg):
    """按解剖学 FK 参数给单个角色摆姿。

    坐标系约定（角色自身 rest 空间）：
      +X = 角色左侧，-Y = 角色前方（面/腹/脚尖），+Z = 上方
    对象朝向（世界空间，相机在 -Y 看向 +Y，图像平面为 X-Z）：
      facing: "front"(0°), "right"(+90°, 面朝+X), "left"(-90°, 面朝-X), "back"(180°) 或任意角度
      pitch:  绕角色左右轴 (+X) 俯仰，正=前倾，负=后仰（-90° 为仰卧）
      roll:   绕角色前后轴 (-Y) 侧倾
    """
    reset_rig(rig)

    facing = cfg.get("facing", 0.0)
    if isinstance(facing, str):
        facing = {"front": 0.0, "right": 90.0, "left": -90.0, "back": 180.0}[facing]
    pitch = float(cfg.get("pitch", 0.0))
    roll = float(cfg.get("roll", 0.0))

    # 整体朝向：先在角色局部做 roll(-Y) -> pitch(+X)，再绕世界 +Z 转到目标朝向 facing
    q_world = (
        Quaternion((0.0, 0.0, 1.0), deg(facing))
        @ Quaternion((1.0, 0.0, 0.0), deg(pitch))
        @ Quaternion((0.0, 1.0, 0.0), deg(-roll))
    )
    rig.rotation_mode = "QUATERNION"
    rig.rotation_quaternion = q_world
    sc = float(cfg.get("scale", 1.0))
    if abs(sc - 1.0) > 1e-4:
        rig.scale = Vector((sc, sc, sc))

    pose = cfg.get("pose", {})

    # 1. 骨盆微调（可独立于全身俯仰）
    if "pelvis" in pose:
        px, py, pz = pose["pelvis"]
        rot_body_delta(rig, "pelvis", euler_body(px, -py, pz, "ZXY"))

    # 2. 脊柱：把总弯曲 [flex, side, twist] 按解剖比例分摊到 spine_01 / 02 / 03
    if "spine" in pose:
        sf, ss, st = pose["spine"]
        for bn, w in (("spine_01", 0.30), ("spine_02", 0.35), ("spine_03", 0.35)):
            rot_body_delta(rig, bn, euler_body(sf * w, ss * w, st * w, "ZXY"))

    # 3. 颈与头：[flex(+低头/-仰头), side(+左倾), twist(+左转)] + 头身比缩放（默认 0.92 贴近 1/7.5~1/8 参考比例）
    if "neck" in pose:
        nf, ns, nt = pose["neck"]
        rot_body_delta(rig, "neck_01", euler_body(nf, ns, nt, "ZXY"))
    if "head" in pose:
        hf, hs, ht = pose["head"]
        rot_body_delta(rig, "head", euler_body(hf, hs, ht, "ZXY"))
    head_scale = float(cfg.get("head_scale", 0.92))
    pb_head = rig.pose.bones.get("head")
    if pb_head is not None and abs(head_scale - 1.0) > 1e-4:
        pb_head.scale = Vector((head_scale, head_scale, head_scale))

    # 4. 锁骨与双臂
    for side in ("l", "r"):
        sgn = 1.0 if side == "l" else -1.0  # L 在 +X，R 在 -X

        clav = pose.get(f"clavicle_{side}")
        if clav:
            up, fwd = clav[0], clav[1]
            # 耸肩: L 绕 +Y 负转（+X -> +Z），R 绕 +Y 正转（-X -> +Z）
            # 前伸: L 绕 +Z 负转（+X -> -Y），R 绕 +Z 正转（-X -> -Y）
            rot_body_delta(rig, f"clavicle_{side}", euler_body(0.0, -sgn * up, -sgn * fwd, "XYZ"))

        arm = pose.get(f"arm_{side}")
        if arm:
            q_u0, q_l0 = compute_arm_neutral_quats(rig, side)
            a_flex = float(arm.get("flex", 0.0))      # +向前抬臂，90=平举，180=高举过头，-向后伸
            a_abd = float(arm.get("abduct", 10.0))    # +向外侧展臂，0=紧贴体侧，90=T字平展
            a_twist = float(arm.get("twist", 0.0))    # 绕臂轴自转（+外旋/-内旋）
            a_elbow = float(arm.get("elbow", 15.0))   # 肘屈曲（0=直臂，90=直角）

            # 先归零到垂直下垂，再绕 Z 自转、Y 外展、X 前举
            q_arm = (
                euler_body(-a_flex, 0.0, 0.0)
                @ euler_body(0.0, -sgn * a_abd, 0.0)
                @ euler_body(0.0, 0.0, sgn * a_twist)
                @ q_u0
            )
            rot_body_delta(rig, f"upperarm_{side}", q_arm)

            # 肘：先归零伸直，再绕 +X 负转（下垂小臂向前上方屈曲）
            q_elbow = euler_body(-a_elbow, 0.0, 0.0) @ q_l0
            rot_body_delta(rig, f"lowerarm_{side}", q_elbow)

            wrist = arm.get("wrist")
            if wrist:
                wf, ws, wt = wrist
                rot_body_delta(rig, f"hand_{side}", euler_body(wf, sgn * ws, sgn * wt, "XYZ"))

    # 5. 双腿
    for side in ("l", "r"):
        sgn = 1.0 if side == "l" else -1.0
        leg = pose.get(f"leg_{side}")
        if not leg:
            continue
        l_flex = float(leg.get("flex", 0.0))     # +向前抬腿，-向后伸腿
        l_abd = float(leg.get("abduct", 0.0))    # +向外分开腿，-向内夹紧
        l_twist = float(leg.get("twist", 0.0))   # +外旋（膝盖朝外），-内旋
        l_knee = float(leg.get("knee", 0.0))     # +向后屈膝（0=直腿，90=直角，120=深跪）
        l_ankle = float(leg.get("ankle", 0.0))   # +绷脚尖（跖屈），-勾脚（背屈）
        l_toe = float(leg.get("toe", 0.0))       # +脚趾向上翘，-向下抓

        # 先绕 Z 扭转，再绕 Y 外展（L: -ry 把 -Z 推向 +X 外侧；R: +ry 把 -Z 推向 -X 外侧），再绕 X 前抬（-rx）
        q_thigh = (
            euler_body(-l_flex, 0.0, 0.0)
            @ euler_body(0.0, -sgn * l_abd, 0.0)
            @ euler_body(0.0, 0.0, sgn * l_twist)
        )
        rot_body_delta(rig, f"thigh_{side}", q_thigh)
        rot_body_delta(rig, f"calf_{side}", euler_body(l_knee, 0.0, 0.0))
        rot_body_delta(rig, f"foot_{side}", euler_body(l_ankle, 0.0, 0.0))
        if abs(l_toe) > 1e-4:
            rot_body_delta(rig, f"ball_{side}", euler_body(-l_toe, 0.0, 0.0))

    # 6. 手指姿态
    apply_hand_preset(rig, pose.get("hands", "relaxed"))

    # 7. 可选逐骨微调（在角色 rest 坐标系下直接叠加）
    for bn, angs in pose.get("raw", {}).items():
        pb = rig.pose.bones.get(bn)
        if pb is None:
            continue
        q_extra = euler_body(angs[0], angs[1], angs[2], "XYZ")
        q_rest = pb.bone.matrix_local.to_quaternion()
        pb.rotation_quaternion = pb.rotation_quaternion @ (q_rest.inverted() @ q_extra @ q_rest)

    # 7.5 系统性手腕侧向对齐（防止手掌平面正对镜头出现张开的五指爪子）
    bpy.context.view_layer.update()
    orient_hands_edge_on(rig, cfg)

    # 8. 世界位置放置（支持按最低点自动贴地 z=ground_z，或直接定位 pelvis_world）
    bpy.context.view_layer.update()
    if "pelvis_world" in cfg:
        target = Vector(cfg["pelvis_world"])
        cur_pelvis = rig.matrix_world @ rig.pose.bones["pelvis"].head
        rig.location += (target - cur_pelvis)
    elif "location" in cfg:
        rig.location = Vector(cfg["location"])

    if "ground_z" in cfg and cfg["ground_z"] is not None:
        bpy.context.view_layer.update()
        mesh_obj = bpy.data.objects.get(cfg["mesh"])
        if mesh_obj:
            dg = bpy.context.evaluated_depsgraph_get()
            ev = mesh_obj.evaluated_get(dg)
            mw = mesh_obj.matrix_world
            min_z = min((mw @ v.co).z for v in ev.data.vertices)
            rig.location.z += float(cfg["ground_z"]) - min_z

    bpy.context.view_layer.update()


def auto_frame_camera(scene, mesh_names, margin=0.22):
    """根据所有可见网格的评估包围盒，自动居中并缩放正交相机，确保四周留白匀称、取景完整。"""
    dg = bpy.context.evaluated_depsgraph_get()
    xs, zs = [], []
    for name in mesh_names:
        ob = bpy.data.objects.get(name)
        if not ob or ob.type != "MESH":
            continue
        ev = ob.evaluated_get(dg)
        mw = ob.matrix_world
        for v in ev.data.vertices:
            w = mw @ v.co
            xs.append(w.x)
            zs.append(w.z)
    if not xs:
        return
    min_x, max_x = min(xs), max(xs)
    min_z, max_z = min(zs), max(zs)
    cx = 0.5 * (min_x + max_x)
    cz = 0.5 * (min_z + max_z)
    span_x = max_x - min_x
    span_z = max_z - min_z
    aspect = scene.render.resolution_x / float(scene.render.resolution_y)
    # ORTHO 相机在横幅画幅下，ortho_scale 控制水平宽度（sensor_fit=AUTO 且 X>Y 时为宽）
    needed_w = max(span_x, span_z * aspect) * (1.0 + 2.0 * margin)
    cam = scene.camera
    cam.location = Vector((cx, -6.0, cz))
    cam.rotation_euler = Euler((math.pi * 0.5, 0.0, 0.0), "XYZ")
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = max(needed_w, 0.5)
    return (min_x, max_x, min_z, max_z, cam.data.ortho_scale)


def print_landmarks(rig, label):
    bones = [
        "pelvis", "spine_03", "head",
        "upperarm_l", "lowerarm_l", "hand_l",
        "upperarm_r", "lowerarm_r", "hand_r",
        "thigh_l", "calf_l", "foot_l",
        "thigh_r", "calf_r", "foot_r",
    ]
    mw = rig.matrix_world
    print(f"=== Landmarks: {label} ===")
    for bn in bones:
        pb = rig.pose.bones.get(bn)
        if pb:
            h = mw @ pb.head
            t = mw @ pb.tail
            print(f"  {bn:11s} head=({h.x:+.3f},{h.y:+.3f},{h.z:+.3f})  tail=({t.x:+.3f},{t.y:+.3f},{t.z:+.3f})")


def main():
    blend = arg("--blend")
    if blend:
        bpy.ops.wm.open_mainfile(filepath=blend)
    json_path = arg("--json")
    data = json.load(open(json_path, encoding="utf-8")) if json_path else []
    outdir = arg("--out", "")
    only_pose = arg("--pose")
    res = arg("--res")
    debug = "--debug" in ARGS
    do_render = "--render" in ARGS

    scene = bpy.context.scene
    scene.render.dither_intensity = 0.0
    if res and "x" in res.lower():
        w, h = res.lower().split("x")
        scene.render.resolution_x = int(w)
        scene.render.resolution_y = int(h)

    if outdir:
        os.makedirs(outdir, exist_ok=True)

    only_poses = set(p.strip() for p in only_pose.split(",") if p.strip()) if only_pose else None

    for pose in data:
        if only_poses and pose["name"] not in only_poses:
            continue

        used_meshes = []
        for body in pose["bodies"]:
            mesh_name = body["mesh"]
            rig = bpy.data.objects.get(mesh_name + ".rig")
            if rig is None:
                print("WARNING: rig not found for", mesh_name)
                continue
            apply_body_pose(rig, body)
            used_meshes.append(mesh_name)
            hair_name = mesh_name + "_hair"
            if bpy.data.objects.get(hair_name):
                used_meshes.append(hair_name)
            if debug:
                print_landmarks(rig, f"{pose['name']}:{mesh_name}")

        # 相机取景
        cam_cfg = pose.get("camera")
        if cam_cfg and not cam_cfg.get("auto", True):
            cam = scene.camera
            cam.location = Vector(cam_cfg.get("location", (0.0, -6.0, 0.75)))
            cam.data.ortho_scale = float(cam_cfg.get("ortho_scale", 2.4))
        else:
            margin = float((cam_cfg or {}).get("margin", 0.20))
            bbox = auto_frame_camera(scene, used_meshes, margin=margin)
            if debug and bbox:
                print(f"CAMERA auto bbox X:[{bbox[0]:+.3f},{bbox[1]:+.3f}] Z:[{bbox[2]:+.3f},{bbox[3]:+.3f}] ortho={bbox[4]:.3f}")

        if do_render and outdir:
            out_path = os.path.join(outdir, pose["name"] + ".png")
            scene.render.filepath = out_path
            bpy.ops.render.render(write_still=True)
            print("RENDERED", out_path)


if __name__ == "__main__":
    main()
