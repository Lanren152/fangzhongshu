"""建场景：一男一女 + 标准骨架 + 自发光纯色材质 + 正交相机 + 纯白背景。

用法（无界面）：
  blender.exe -b --python build_scene.py -- --save scene.blend
之后由 pose_render.py 加载 scene.blend 摆姿势并渲染。
"""
import bpy
import bmesh
import math
import sys
import addon_utils
from mathutils import Vector

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def clear_scene():
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.armatures):
        for item in list(block):
            if item.users == 0:
                block.remove(item)


def make_human(name, gender, style="default"):
    sc = bpy.context.scene
    sc.MPFB_NH_add_phenotype = True
    sc.MPFB_NH_phenotype_gender = gender
    sc.MPFB_NH_add_breast = (gender == "female")
    sc.MPFB_NH_detailed_helpers = True
    sc.MPFB_NH_mask_helpers = True
    sc.MPFB_NH_extra_vertex_groups = True
    sc.MPFB_NH_load_clothes = False
    # 造型：参考图是时装插画比例（长腿、小头、纤细），贴近 "ideal proportions" 目标
    sc.MPFB_NH_phenotype_race = "asian"
    sc.MPFB_NH_phenotype_influence = 0.9
    sc.MPFB_NH_phenotype_age = "young"
    if style == "slim":
        sc.MPFB_NH_phenotype_proportions = "min"      # 宽臀窄肩的柔美女体
        sc.MPFB_NH_phenotype_muscle = "minmuscle"
        sc.MPFB_NH_phenotype_weight = "averageweight"  # 柔和丰腴曲线（避免 minweight 把胸腿削成细棍）
        sc.MPFB_NH_phenotype_height = "maxheight"
        sc.MPFB_NH_breast_influence = 1.0
        sc.MPFB_NH_phenotype_breastsize = "maxcup"
        sc.MPFB_NH_phenotype_breastfirmness = "maxfirmness"
    else:
        sc.MPFB_NH_phenotype_proportions = "max"      # 宽肩窄臀的男性体块
        sc.MPFB_NH_phenotype_muscle = "averagemuscle"
        sc.MPFB_NH_phenotype_weight = "minweight"
        sc.MPFB_NH_phenotype_height = "maxheight"
    bpy.ops.mpfb.create_human()
    obj = bpy.context.object
    obj.name = name

    # 进一步推大女方胸部（沿 MakeHuman 官方 maxcup 形态键适度外推至丰满圆润挺拔，避免过度下垂）
    if gender == "female" and obj.data.shape_keys:
        for kb in obj.data.shape_keys.key_blocks:
            if "maxcup" in kb.name and kb.value > 0.01:
                kb.slider_max = 3.0
                kb.value = min(1.85, kb.value * 1.50)
            elif "avcup" in kb.name:
                kb.value = 0.0
            # 略微收细腰腹、保持柔美臀腿弧线
            elif "min$wg" in kb.name:
                kb.value = min(1.0, kb.value + 0.18)
        bpy.context.view_layer.update()

    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    sc.MPFB_ADR_standard_rig = "game_engine"
    bpy.ops.mpfb.add_standard_rig()

    rig = obj.parent if (obj.parent and obj.parent.type == "ARMATURE") else None
    if rig is None:
        rigs = [o for o in bpy.data.objects if o.type == "ARMATURE"]
        rig = rigs[-1]
    rig.name = name + ".rig"

    for m in obj.modifiers:
        if m.type == "ARMATURE":
            m.use_deform_preserve_volume = True

    return obj, rig


def emission_material(name, rgb):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (rgb[0], rgb[1], rgb[2], 1.0)
    em.inputs["Strength"].default_value = 1.0
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    mat.blend_method = "OPAQUE"
    return mat


def assign_material(obj, mat):
    obj.data.materials.clear()
    obj.data.materials.append(mat)


def _catmull_rom(pts, steps=20):
    """在控制点序列上采样平滑 Catmull-Rom 样条，返回 (pos, tangent) 列表。"""
    p = [Vector(pts[0])] + [Vector(x) for x in pts] + [Vector(pts[-1])]
    n_seg = len(pts) - 1
    samples = []
    for k in range(steps + 1):
        u = k / float(steps) * n_seg
        seg = min(int(u), n_seg - 1)
        t = u - seg
        p0, p1, p2, p3 = p[seg], p[seg + 1], p[seg + 2], p[seg + 3]
        t2, t3 = t * t, t * t * t
        pos = 0.5 * (
            (2.0 * p1)
            + (-p0 + p2) * t
            + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
            + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3
        )
        tan = 0.5 * (
            (-p0 + p2)
            + (4.0 * p0 - 10.0 * p1 + 8.0 * p2 - 2.0 * p3) * t
            + (-3.0 * p0 + 9.0 * p1 - 9.0 * p2 + 3.0 * p3) * t2
        )
        if tan.length < 1e-6:
            tan = (p2 - p1) if (p2 - p1).length > 1e-6 else Vector((0.0, 0.0, -1.0))
        samples.append((pos, tan.normalized(), k / float(steps)))
    return samples


def _add_loft_strand(bm, ctrl_pts, rx_fn, ry_fn, steps=22, rings=12):
    """沿平滑样条生成封闭椭圆截面锥形发缕（两端封口）。"""
    samples = _catmull_rom(ctrl_pts, steps=steps)
    ring_verts = []
    ref = Vector((1.0, 0.0, 0.0))
    for pos, tan, s in samples:
        rx = max(rx_fn(s), 0.0012)
        ry = max(ry_fn(s), 0.0012)
        side = ref - tan * ref.dot(tan)
        if side.length < 1e-4:
            side = Vector((0.0, 1.0, 0.0)) - tan * tan.y
        side.normalize()
        up = tan.cross(side).normalized()
        ring = []
        for j in range(rings):
            ang = 2.0 * math.pi * j / rings
            v = pos + side * (math.cos(ang) * rx) + up * (math.sin(ang) * ry)
            ring.append(bm.verts.new(v))
        ring_verts.append(ring)

    for i in range(len(ring_verts) - 1):
        r0, r1 = ring_verts[i], ring_verts[i + 1]
        for j in range(rings):
            jn = (j + 1) % rings
            bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
    bm.faces.new(list(reversed(ring_verts[0])))
    bm.faces.new(ring_verts[-1])


def _add_sculpted_cap(bm, center, radii, face_cut_fn, u_seg=28, v_seg=20):
    """生成贴合头骨的平滑变形椭球发帽，避开面部区域。"""
    cx, cy, cz = center
    rx, ry, rz = radii
    grid = []
    for iv in range(1, v_seg):
        phi = math.pi * iv / v_seg  # 0=top, pi=bottom
        row = []
        for iu in range(u_seg):
            theta = 2.0 * math.pi * iu / u_seg  # 0=+X, pi/2=+Y(back), -pi/2=-Y(front)
            nx = math.sin(phi) * math.cos(theta)
            ny = math.sin(phi) * math.sin(theta)
            nz = math.cos(phi)
            p = Vector((cx + nx * rx, cy + ny * ry, cz + nz * rz))
            p = face_cut_fn(p, nx, ny, nz)
            row.append(bm.verts.new(p))
        grid.append(row)

    top_p = face_cut_fn(Vector((cx, cy, cz + rz)), 0.0, 0.0, 1.0)
    bot_p = face_cut_fn(Vector((cx, cy, cz - rz)), 0.0, 0.0, -1.0)
    v_top = bm.verts.new(top_p)
    v_bot = bm.verts.new(bot_p)

    for iu in range(u_seg):
        iun = (iu + 1) % u_seg
        bm.faces.new((v_top, grid[0][iu], grid[0][iun]))
        bm.faces.new((v_bot, grid[-1][iun], grid[-1][iu]))
    for iv in range(len(grid) - 1):
        for iu in range(u_seg):
            iun = (iu + 1) % u_seg
            bm.faces.new((grid[iv][iu], grid[iv + 1][iu], grid[iv + 1][iun], grid[iv][iun]))


def _finalize_hair_obj(name, bm, rig, mat, weight_fn):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    assign_material(obj, mat)

    # 绑定到角色骨架
    obj.parent = rig
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = rig
    mod.use_deform_preserve_volume = True

    vgroups = {}
    for v in mesh.vertices:
        wmap = weight_fn(v.co)
        total = sum(wmap.values()) or 1.0
        for bname, w in wmap.items():
            if w <= 1e-4:
                continue
            vg = vgroups.get(bname)
            if vg is None:
                vg = obj.vertex_groups.new(name=bname)
                vgroups[bname] = vg
            vg.add([v.index], w / total, "REPLACE")
    return obj


def body_surface_y(verts, z, half_band=0.018, half_width=0.075, pct=0.85):
    """在身体网格中量取给定高度处的背后表面 y（排除手臂等偏离中线的顶点）."""
    band = [v.y for v in verts if abs(v.z - z) < half_band and abs(v.x) < half_width]
    if not band:
        return None
    band.sort()
    return band[min(len(band) - 1, int(len(band) * pct))]


def measure_head(obj, rig):
    """用评估后（已套用 shape key）的网格量出头骨包围盒与颈部/肩部高度。"""
    dg = bpy.context.evaluated_depsgraph_get()
    ev = obj.evaluated_get(dg)
    mw = obj.matrix_world
    verts = [mw @ v.co for v in ev.data.vertices]
    neck_z = (rig.matrix_world @ rig.data.bones["neck_01"].head_local).z
    top = max(v.z for v in verts)
    skull = [v for v in verts if v.z > neck_z]
    xs = [v.x for v in skull]
    ys = [v.y for v in skull]
    zs = [v.z for v in skull]
    cx = 0.5 * (min(xs) + max(xs))
    rx = 0.5 * (max(xs) - min(xs))
    cy = 0.5 * (min(ys) + max(ys))
    ry = 0.5 * (max(ys) - min(ys))
    cz = 0.5 * (min(zs) + max(zs))
    rz = 0.5 * (max(zs) - min(zs))
    return {
        "verts": verts,
        "center": (cx, cy, cz),
        "radii": (rx, ry, rz),
        "neck_z": neck_z,
        "top_z": top,
        "shoulder_z": (rig.matrix_world @ rig.data.bones["spine_03"].head_local).z,
    }


def _cap_face_mask(p, center, radii, front_limit, low_limit, pull):
    """把发帽正面下半部分往颅内收，形成干净的发际线（其余部分保持贴合头骨的外扩）。"""
    cx, cy, cz = center
    rx, ry, rz = radii
    nx = (p.x - cx) / rx
    ny = (p.y - cy) / ry
    nz = (p.z - cz) / rz
    a = max(0.0, (-ny - front_limit) / max(1e-6, 1.0 - front_limit))
    b = max(0.0, (low_limit - nz) / max(1e-6, low_limit + 1.0))
    t = min(1.0, a) * min(1.0, b)
    if t <= 0.0:
        return p
    k = 1.0 - pull * t
    return Vector((cx + (p.x - cx) * k, cy + (p.y - cy) * k, cz + (p.z - cz) * k))


def _smoothstep(edge0, edge1, x):
    if edge1 < edge0:
        return 1.0 - _smoothstep(edge1, edge0, x)
    t = max(0.0, min(1.0, (x - edge0) / max(1e-6, edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


def build_male_hair(rig, mat, body, info):
    """男方短发：浑圆贴合头骨短发冠（无台阶缺口）+ 清晰分层前额短刘海 + 顺颈收拢后发际。"""
    bm = bmesh.new()
    cx, cy, cz = info["center"]
    rx, ry, rz = info["radii"]

    # 1. C1 连续浑圆短发冠（彻底消除后脑勺与后上方台阶缺口）
    center = (cx, cy + ry * 0.015, cz + rz * 0.045)
    radii = (rx * 1.08, ry * 1.085, rz * 1.09)

    def cap_shape(p, nx, ny, nz):
        # 顶部平滑微隆（用 smoothstep 连续过渡，绝不出现硬开关台阶）
        top_w = _smoothstep(0.10, 0.85, nz) * _smoothstep(0.65, -0.35, ny)
        p.z += rz * 0.045 * top_w
        # 后脑饱满圆润，连贯过渡到后颈发际
        back_w = _smoothstep(-0.10, 0.70, ny) * _smoothstep(-0.65, 0.20, nz)
        p.y += ry * 0.030 * back_w
        # 正面下方平滑收进颅内，保留干净额-鼻-唇-下巴侧脸
        p = _cap_face_mask(p, center, radii, front_limit=-0.02, low_limit=0.30, pull=0.30)
        # 仅在极底部平滑收进后颈，不削切后脑圆弧
        bot_t = _smoothstep(-0.58, -0.95, nz)
        if bot_t > 0.0:
            target_z = info["neck_z"] + rz * 0.05
            if p.z < target_z:
                p.z = p.z * (1.0 - bot_t) + target_z * bot_t
            p.x *= (1.0 - 0.22 * bot_t)
        return p

    _add_sculpted_cap(bm, center, radii, cap_shape, u_seg=36, v_seg=26)

    # 2. 前额清晰分层短刘海（对照 classic.webp & prone_tiger.webp）
    front_pts = [v.y for v in info["verts"] if abs(v.z - (cz + rz * 0.35)) < rz * 0.25 and abs(v.x) < rx * 0.5]
    front_y = min(front_pts) if front_pts else (cy - ry)
    hl_z = cz + rz * 0.52

    bangs = [
        ( 0.18, 0.30, 0.48, 0.24, 0.18),
        (-0.22, 0.36, 0.38, 0.21, 0.16),
        ( 0.02, 0.22, 0.34, 0.26, 0.18),
        ( 0.56, 0.14, 0.40, 0.18, 0.13),
        (-0.56, 0.14, 0.40, 0.18, 0.13),
    ]
    for xf, fwd, drop, wx, wy in bangs:
        x0 = cx + rx * xf
        pts = [
            (x0 * 0.85, front_y + ry * 0.50, hl_z + rz * 0.26),
            (x0 * 1.02, front_y - ry * (fwd * 0.45), hl_z + rz * 0.02),
            (x0 * 1.06, front_y - ry * fwd, hl_z - rz * (drop * 0.58)),
            (x0 * 0.96, front_y - ry * (fwd * 0.72), hl_z - rz * drop),
        ]
        _add_loft_strand(
            bm, pts,
            lambda s, w=rx * wx: w * (max(0.0, 1.0 - s) ** 0.82),
            lambda s, w=ry * wy: w * (max(0.0, 1.0 - s) ** 0.82),
            steps=18, rings=10,
        )

    # 3. 后颈顺颈贴合收尾（平滑衔接后脑圆弧与后颈皮肤，无外突台阶）
    for sgn in (1.0, -1.0):
        z0 = info["neck_z"] + rz * 0.36
        z1 = info["neck_z"] - rz * 0.06
        pts = []
        for k, z in enumerate((z0, 0.5 * (z0 + z1), z1)):
            by = body_surface_y(info["verts"], z, half_band=0.025, half_width=rx * 0.8) or (cy + ry * 0.75)
            extra = ry * (0.045 if k == 0 else (0.035 if k == 1 else 0.010))
            pts.append((cx + sgn * rx * 0.26, by + extra, z))
        _add_loft_strand(
            bm, pts,
            lambda s: rx * 0.18 * (max(0.0, 1.0 - s) ** 0.85),
            lambda s: ry * 0.08 * (max(0.0, 1.0 - s) ** 0.85),
            steps=12, rings=8,
        )

    return _finalize_hair_obj("M_hair", bm, rig, mat, lambda co: {"head": 1.0})


def build_female_hair(rig, mat, body, info):
    """女方丰盈波浪长发（V2 删面覆壳发冠 + 清晰额头/发际线/发冠三段 + 蓬松女性卷发波浪 + 丰厚齐润发尾）。"""
    bm = bmesh.new()
    cx, cy, cz = info["center"]
    rx, ry, rz = info["radii"]
    neck_z = info["neck_z"]
    shoulder_z = info["shoulder_z"]

    # 1. 覆壳生成发冠（规格：rx*1.22 / ry*1.20 / rz*1.18，中心后移 ry*0.10、上移 rz*0.05，实测头顶高出颅骨 ~11%）
    cap_cx, cap_cy, cap_cz = cx, cy + ry * 0.10, cz + rz * 0.04
    cap_rx, cap_ry, cap_rz = rx * 1.22, ry * 1.20, rz * 1.15

    # 弧形发际线阈值（左右对称：正中 nx=0 处约 0.46 完整露出饱满额头，向两侧额角对称柔降至 0.22）
    def _hairline_nz(nx):
        return 0.32 + 0.14 * math.cos(2.4 * nx)

    u_seg, v_seg = 72, 48
    grid = []
    vert_norm = {}

    def _cap_point(nx, ny, nz):
        px = cap_cx + nx * cap_rx
        py = cap_cy + ny * cap_ry
        pz = cap_cz + nz * cap_rz

        # 加体积：头顶 nz > 0.55 蓬松圆润微抬，后脑 ny > 0.25 饱满外扩（实测头顶高出颅骨 ~11.5%）
        if nz > 0.55:
            pz += rz * 0.04 * nz * _smoothstep(0.55, 0.85, nz)
        # 头顶左右与额顶前上微蓬起（女性柔和饱满发冠，绝不压瘪、不显鸡蛋尖）
        crown_round = _smoothstep(0.22, 0.72, nz) * _smoothstep(0.98, 0.65, nz)
        px += (px - cap_cx) * 0.07 * crown_round
        fore_puff = _smoothstep(-0.10, -0.78, ny) * _smoothstep(0.46, 0.74, nz) * _smoothstep(0.98, 0.76, nz)
        py -= ry * 0.12 * fore_puff
        pz += rz * 0.05 * fore_puff
        if ny > 0.25:
            py += ry * 0.10 * ny * _smoothstep(0.25, 0.48, ny)

        # 发际线极窄贴根带（仅 hl 到 hl+0.09 过渡贴近额骨表面，绝不凹入颅内，
        # 既消除安全帽硬檐，又让发际线上方立刻蓬松拱起，清楚呈现「额头-发际线-发冠」三段）
        hl = _hairline_nz(nx)
        if ny < -0.08 and nz >= hl - 0.04:
            front_w = _smoothstep(-0.08, -0.45, ny)
            edge_w = 1.0 - _smoothstep(hl, hl + 0.09, nz)
            root_t = front_w * edge_w
            if root_t > 0.0:
                root_x = cx + nx * (rx * 1.03)
                root_y = cy + ny * (ry * 1.01)
                root_z = cz + nz * (rz * 1.02)
                px = px * (1.0 - root_t) + root_x * root_t
                py = py * (1.0 - root_t) + root_y * root_t
                pz = pz * (1.0 - root_t) + root_z * root_t

        # 底部在颈后平滑收束，避免切出硬折角
        bot_t = _smoothstep(-0.58, -0.96, nz)
        if bot_t > 0.0:
            target_z = neck_z - rz * 0.08
            if pz < target_z:
                pz = pz * (1.0 - bot_t) + target_z * bot_t
        return Vector((px, py, pz))

    for iv in range(1, v_seg):
        phi = math.pi * iv / v_seg
        row = []
        for iu in range(u_seg):
            theta = 2.0 * math.pi * iu / u_seg  # 0=+X, pi/2=+Y(back), -pi/2=-Y(front)
            nx = math.sin(phi) * math.cos(theta)
            ny = math.sin(phi) * math.sin(theta)
            nz = math.cos(phi)
            v = bm.verts.new(_cap_point(nx, ny, nz))
            vert_norm[v] = (nx, ny, nz)
            row.append(v)
        grid.append(row)

    v_top = bm.verts.new(_cap_point(0.0, 0.0, 1.0))
    vert_norm[v_top] = (0.0, 0.0, 1.0)
    v_bot = bm.verts.new(_cap_point(0.0, 0.0, -1.0))
    vert_norm[v_bot] = (0.0, 0.0, -1.0)

    cap_faces = []
    for iu in range(u_seg):
        iun = (iu + 1) % u_seg
        cap_faces.append(bm.faces.new((v_top, grid[0][iu], grid[0][iun])))
        cap_faces.append(bm.faces.new((v_bot, grid[-1][iun], grid[-1][iu])))
    for iv in range(len(grid) - 1):
        for iu in range(u_seg):
            iun = (iu + 1) % u_seg
            cap_faces.append(bm.faces.new((grid[iv][iu], grid[iv + 1][iu], grid[iv + 1][iun], grid[iv][iun])))

    # 2. 删除面部区域顶点所在整面（规格：nz < nz_thresh 且 ny < -0.18）
    def _is_face_vert(v):
        nx, ny, nz = vert_norm[v]
        return (nz < _hairline_nz(nx)) and (ny < -0.18)

    del_faces = [f for f in cap_faces if any(_is_face_vert(v) for v in f.verts)]
    if del_faces:
        bmesh.ops.delete(bm, geom=del_faces, context="FACES")
    orphan_verts = [v for v in bm.verts if not v.link_faces]
    if orphan_verts:
        bmesh.ops.delete(bm, geom=orphan_verts, context="VERTS")

    # 边界链轻平滑消除网格斜切锯齿
    for _ in range(3):
        updates = {}
        for v in bm.verts:
            if not v.is_boundary:
                continue
            nb = [e.other_vert(v).co for e in v.link_edges if e.other_vert(v).is_boundary]
            if len(nb) == 2:
                updates[v] = v.co * 0.5 + (nb[0] + nb[1]) * 0.25
        for v, co in updates.items():
            v.co = co

    # 3. 后侧波浪长发主瀑：起点深埋入发冠后部（零后脑方角台阶），顺后脑与颈背贴合流下（零背缝白洞），
    #    中下段呈优雅柔美波浪，发尾宽润丰厚（>= 发冠宽 0.55 倍，绝不收尖）
    z_top = cap_cz + cap_rz * 0.14
    total_len = (z_top - shoulder_z) + rz * 1.62

    # (x偏移比例, 长度倍率, 柔波幅, 波形频率, 相位, 宽半轴, 厚半轴)
    wave_strands = [
        ( 0.00, 1.00, 0.16, 1.9, -0.30, 0.72, 0.42),
        ( 0.36, 0.96, 0.16, 1.9,  0.05, 0.62, 0.38),
        (-0.36, 0.97, 0.16, 1.9, -0.05, 0.62, 0.38),
        ( 0.60, 0.90, 0.14, 1.8,  0.30, 0.46, 0.34),
        (-0.60, 0.91, 0.14, 1.8,  0.20, 0.46, 0.34),
    ]

    for xf, len_k, amp_y, freq, phase, wx_k, wy_k in wave_strands:
        n_ctrl = 16
        z_end = z_top - total_len * len_k
        pts = []
        for i in range(n_ctrl):
            s = i / float(n_ctrl - 1)
            z = z_top + (z_end - z_top) * s
            by = body_surface_y(info["verts"], z, half_band=0.032, half_width=rx * 1.15)
            if by is None:
                by = cy + ry * 0.75
            # 起点埋在发冠内侧(0.48*cap_ry)，顺滑过渡贴背流下，消除后脑台阶与背脊白洞
            crown_y = cap_cy + cap_ry * (0.48 - 0.10 * abs(xf))
            top_blend = 1.0 - _smoothstep(0.0, 0.34, s)
            wave_env = _smoothstep(0.14, 0.42, s)
            wave_y = ry * amp_y * math.sin(s * math.pi * freq + phase) * wave_env
            swell = ry * (0.10 + 0.14 * _smoothstep(0.35, 0.92, s))
            y_body = by + swell + wave_y
            y_pos = crown_y * top_blend + y_body * (1.0 - top_blend)
            # 正面轮廓：耳下微收、肩上柔展、末端保持宽润丰厚（约发冠宽 0.58~0.68 倍）
            x_scale = 0.80 - 0.08 * math.sin(s * math.pi * 1.2) + 0.18 * _smoothstep(0.35, 0.80, s) - 0.08 * _smoothstep(0.82, 1.0, s)
            x_pos = cx + rx * xf * x_scale
            pts.append((x_pos, y_pos, z))

        def _rx(s, wx=rx * wx_k):
            top_in = 0.72 + 0.28 * _smoothstep(0.0, 0.28, s)
            end_hold = 1.0 - 0.24 * _smoothstep(0.65, 0.95, s)
            tip_round = 1.0 - 0.20 * _smoothstep(0.95, 1.0, s)
            return wx * top_in * end_hold * tip_round

        def _ry(s, wy=ry * wy_k):
            top_in = 0.55 + 0.45 * _smoothstep(0.0, 0.30, s)
            end_hold = 1.0 - 0.26 * _smoothstep(0.65, 0.95, s)
            tip_round = 1.0 - 0.24 * _smoothstep(0.95, 1.0, s)
            return wy * top_in * end_hold * tip_round

        _add_loft_strand(bm, pts, _rx, _ry, steps=36, rings=14)

    # 4. 颈侧柔和修饰长发缕（耳下微收、披肩微展，正面勾勒女性长发柔美弧度）
    for sgn in (1.0, -1.0):
        z0 = cap_cz + cap_rz * 0.04
        z1 = shoulder_z - rz * 0.45
        side_pts = []
        for i in range(8):
            s = i / 7.0
            z = z0 + (z1 - z0) * s
            by = body_surface_y(info["verts"], z, half_band=0.030, half_width=rx * 1.15) or (cy + ry * 0.75)
            y_pos = (cap_cy + ry * 0.16) * (1.0 - s) + (by + ry * 0.18) * s + ry * 0.08 * math.sin(s * math.pi * 1.6)
            # 耳下略收、到肩部轻柔外摆形成女性长发轮廓
            x_curve = 0.86 - 0.08 * math.sin(s * math.pi) + 0.10 * _smoothstep(0.45, 0.90, s)
            x_pos = cx + sgn * rx * x_curve
            side_pts.append((x_pos, y_pos, z))
        _add_loft_strand(
            bm, side_pts,
            lambda s: rx * 0.25 * (0.85 + 0.15 * math.sin(s * math.pi * 0.8)) * (1.0 - 0.30 * _smoothstep(0.68, 1.0, s)),
            lambda s: ry * 0.24 * (1.0 - 0.30 * _smoothstep(0.68, 1.0, s)),
            steps=24, rings=10,
        )

    # 5. 平滑骨骼权重：头冠 100% head，颈背过渡到 neck_01，肩胛及以下过渡到 spine_03
    head_z = neck_z + rz * 0.65
    neck_mid_z = neck_z - rz * 0.05
    back_z = shoulder_z + rz * 0.25

    def female_hair_weights(co):
        z = co.z
        if z >= head_z:
            return {"head": 1.0}
        if z >= neck_mid_z:
            t = 0.5 * (1.0 - math.cos((head_z - z) / max(1e-6, head_z - neck_mid_z) * math.pi))
            return {"head": 1.0 - t, "neck_01": t}
        if z >= back_z:
            t = 0.5 * (1.0 - math.cos((neck_mid_z - z) / max(1e-6, neck_mid_z - back_z) * math.pi))
            return {"neck_01": 1.0 - t, "spine_03": t}
        return {"spine_03": 1.0}

    return _finalize_hair_obj("F_hair", bm, rig, mat, female_hair_weights)


def setup_camera(scene):
    cam_data = bpy.data.cameras.new("Cam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = 2.4
    cam = bpy.data.objects.new("Cam", cam_data)
    scene.collection.objects.link(cam)
    cam.location = (0.0, -6.0, 0.75)
    cam.rotation_euler = (1.5708, 0.0, 0.0)  # 看向 +Y
    scene.camera = cam
    return cam


def setup_render(scene):
    scene.render.engine = "BLENDER_EEVEE_NEXT"
    scene.render.resolution_x = 2048
    scene.render.resolution_y = 1536
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = False
    scene.render.filter_size = 0.01
    scene.render.dither_intensity = 0.0
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    # 纯白世界
    world = bpy.data.worlds.get("World") or bpy.data.worlds.new("World")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (1.0, 1.0, 1.0, 1.0)
        bg.inputs[1].default_value = 1.0


def main():
    addon_utils.enable("bl_ext.user_default.mpfb", default_set=True)
    # 触发属性注册
    from bl_ext.user_default.mpfb.ui.new_human.newhuman import newhumanpanel  # noqa: F401
    scene = bpy.context.scene
    clear_scene()

    female, f_rig = make_human("F", "female", "slim")
    male, m_rig = make_human("M", "male")

    mat_f = emission_material("EMI_F", (1.0, 0.0, 0.0))
    mat_m = emission_material("EMI_M", (0.0, 0.0, 1.0))
    assign_material(female, mat_f)
    assign_material(male, mat_m)

    f_info = measure_head(female, f_rig)
    m_info = measure_head(male, m_rig)
    f_hair = build_female_hair(f_rig, mat_f, female, f_info)
    m_hair = build_male_hair(m_rig, mat_m, male, m_info)

    setup_camera(scene)
    setup_render(scene)

    for ob in (female, male, f_hair, m_hair):
        ob.location = (0.0, 0.0, 0.0)

    if "--save" in ARGS:
        path = ARGS[ARGS.index("--save") + 1]
        bpy.ops.wm.save_as_mainfile(filepath=path)
        print("SAVED", path)

    if "--render" in ARGS:
        path = ARGS[ARGS.index("--render") + 1]
        scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        print("RENDERED", path)


main()
