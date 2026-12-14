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
    """女方大波浪长卷发（V4 蓬、长、卷：高露额发际线 + 波瓣发冠 + 垂至腰线 z≈0.98 + 5个圆润大波峰 + 末端半径0.04m半圆回勾小卷）。"""
    bm = bmesh.new()
    cx, cy, cz = info["center"]
    rx, ry, rz = info["radii"]
    neck_z = info["neck_z"]
    shoulder_z = info["shoulder_z"]

    # 1. 波瓣发冠（正面半宽约 ±0.125m，头顶比颅骨高 10~12%，侧面后缘带饱满波瓣）
    cap_cx, cap_cy, cap_cz = cx, cy + ry * 0.10, cz + rz * 0.035
    cap_rx, cap_ry, cap_rz = rx * 1.18, ry * 1.22, rz * 1.135

    # 发际线上抬（正中约 0.55 完整露额头，向两侧额角对称柔降）
    def _hairline_nz(nx):
        return 0.45 + 0.10 * math.cos(2.4 * nx)

    u_seg, v_seg = 96, 64
    grid = []
    vert_norm = {}

    def _cap_point(phi, theta):
        nx = math.sin(phi) * math.cos(theta)
        ny = math.sin(phi) * math.sin(theta)
        nz = math.cos(phi)

        pole_w = _smoothstep(0.0, 0.28, phi)
        lobe_theta = (0.055 * math.sin(4.5 * theta) + 0.03 * math.sin(8.0 * theta + 2.1)) * pole_w
        lobe_phi = (0.062 * math.sin(5.0 * phi - 0.50) + 0.028 * math.sin(9.0 * phi + 1.0)) * pole_w
        back_top_w = min(1.0, _smoothstep(-0.35, 0.15, ny) * 0.85 + _smoothstep(0.45, 0.80, nz) * 0.65)

        kx = 1.0 + 0.42 * lobe_theta * back_top_w
        ky = 1.0 + (lobe_theta * 0.55 + lobe_phi) * back_top_w
        kz = 1.0 + (lobe_theta * 0.26 + lobe_phi * 0.58) * back_top_w

        px = cap_cx + nx * cap_rx * kx
        py = cap_cy + ny * cap_ry * ky
        pz = cap_cz + nz * cap_rz * kz

        # 头顶比颅骨高 10~12%（~0.032m），顶部 nz > 0.60 叠加无奇点 ±0.015m 自然波瓣起伏（3/4 与侧面皆蓬松起伏）
        if nz > 0.55:
            pz += rz * 0.040 * nz * _smoothstep(0.55, 0.85, nz)
        if nz > 0.60:
            top_w = _smoothstep(0.60, 0.78, nz)
            top_rip = 0.015 * (
                0.62 * math.sin(ny * 7.2 - 0.5) * math.cos(nx * 5.0 + 0.4)
                + 0.38 * math.cos(ny * 10.5 + 1.2)
            )
            pz += top_rip * top_w
            py += 0.008 * math.sin(ny * 6.0 + 0.8) * top_w
        if ny > 0.25:
            py += ry * 0.11 * ny * _smoothstep(0.25, 0.50, ny)

        # 发际线柔顺贴根过渡带（绝不凹进颅内，且在大低头视角下额顶圆润无硬棱）
        hl = _hairline_nz(nx)
        if ny < -0.05 and nz >= hl - 0.04:
            front_w = _smoothstep(-0.05, -0.45, ny)
            edge_w = 1.0 - _smoothstep(hl, hl + 0.14, nz)
            root_t = front_w * edge_w
            if root_t > 0.0:
                root_x = cx + nx * (rx * 1.02)
                root_y = cy + ny * (ry * 1.01)
                root_z = cz + nz * (rz * 1.02)
                px = px * (1.0 - root_t) + root_x * root_t
                py = py * (1.0 - root_t) + root_y * root_t
                pz = pz * (1.0 - root_t) + root_z * root_t

        bot_t = _smoothstep(-0.66, -0.96, nz)
        if bot_t > 0.0:
            target_z = neck_z - rz * 0.10
            if pz < target_z:
                pz = pz * (1.0 - bot_t) + target_z * bot_t
        return Vector((px, py, pz)), (nx, ny, nz)

    for iv in range(1, v_seg):
        phi = math.pi * iv / v_seg
        row = []
        for iu in range(u_seg):
            theta = 2.0 * math.pi * iu / u_seg  # 0=+X, pi/2=+Y(back), -pi/2=-Y(front)
            pt, nrm = _cap_point(phi, theta)
            v = bm.verts.new(pt)
            vert_norm[v] = nrm
            row.append(v)
        grid.append(row)

    pt_top, nrm_top = _cap_point(0.0, 0.0)
    v_top = bm.verts.new(pt_top)
    vert_norm[v_top] = nrm_top
    pt_bot, nrm_bot = _cap_point(math.pi, 0.0)
    v_bot = bm.verts.new(pt_bot)
    vert_norm[v_bot] = nrm_bot

    cap_faces = []
    for iu in range(u_seg):
        iun = (iu + 1) % u_seg
        cap_faces.append(bm.faces.new((v_top, grid[0][iu], grid[0][iun])))
        cap_faces.append(bm.faces.new((v_bot, grid[-1][iun], grid[-1][iu])))
    for iv in range(len(grid) - 1):
        for iu in range(u_seg):
            iun = (iu + 1) % u_seg
            cap_faces.append(bm.faces.new((grid[iv][iu], grid[iv + 1][iu], grid[iv + 1][iun], grid[iv][iun])))

    # 2. 删面露出完整饱满额头与脸部
    def _is_face_vert(v):
        nx, ny, nz = vert_norm[v]
        return (nz < _hairline_nz(nx)) and (ny < -0.18)

    del_faces = [f for f in cap_faces if any(_is_face_vert(v) for v in f.verts)]
    if del_faces:
        bmesh.ops.delete(bm, geom=del_faces, context="FACES")
    orphan_verts = [v for v in bm.verts if not v.link_faces]
    if orphan_verts:
        bmesh.ops.delete(bm, geom=orphan_verts, context="VERTS")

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

    # 对发冠顶部非边界顶点做 2 轮轻微拉普拉斯柔化，消除大低头视角下额顶多边形硬角（保留整体高度与波瓣）
    crown_top_verts = [v for v in bm.verts if (not v.is_boundary) and vert_norm.get(v, (0, 0, 0))[2] > 0.42]
    if crown_top_verts:
        bmesh.ops.smooth_vert(bm, verts=crown_top_verts, factor=0.45, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        bmesh.ops.smooth_vert(bm, verts=crown_top_verts, factor=0.35, use_axis_x=True, use_axis_y=True, use_axis_z=True)

    # 3. 蓬、长、卷大波浪长发：
    #    - 长：垂至 z ≈ 0.96–1.00m（腰线附近）
    #    - 蓬：肩线 z ≈ 1.72m 半宽 0.20–0.23m，最宽处达 0.25–0.26m 挂在肩外
    #    - 卷：中心线正弦波（振幅 0.038–0.046m，波长 0.18m），截面半径同相波动（波峰 ×1.25 / 波谷 ×0.90），侧面可数 >=4 个圆润波峰
    #    - 卷尾：末端回勾一个半径 ~0.04m 的半圆小卷
    z_top = cap_cz + cap_rz * 0.04  # ≈ 1.99m，埋入发冠无缝承接

    def _add_curly_strand(
        x_shoulder, x_mid, z_end,
        y_out, amp_y, amp_x, wavelength, phase_y, phase_x,
        rx_base, ry_base,
        curl_r=0.042, curl_dir_y=1.0, curl_dir_x=0.0,
        pulse_axis="y", seed=0.0,
    ):
        """生成不规则有机大波浪卷发：振幅沿程 ±30% 慢变 + 相位微扰 + 波谷贴背/波峰外鼓 + 末端半径~0.04m半圆回勾。"""
        n_body = 28
        n_curl = 8
        pts = []
        k_wave = 2.0 * math.pi / wavelength
        z_curl_start = z_end + curl_r * 0.85

        def _wave_eval(u, dist):
            # 1) 沿程 ±30% 慢变振幅包络 + 局部相位微扰（相邻波峰大小、节奏各异，绝不像弹簧/丝带）
            amp_mod_y = 1.0 + 0.30 * math.sin(u * 4.9 + 0.8 + seed) * (0.65 + 0.35 * math.cos(u * 2.7 - seed))
            amp_mod_x = 1.0 + 0.30 * math.cos(u * 4.5 - 0.6 + seed * 1.3)
            warp_y = 0.48 * math.sin(u * 3.7 + phase_y * 1.4 + seed) + 0.22 * math.cos(u * 7.1 - seed)
            warp_x = 0.42 * math.sin(u * 3.5 + phase_x * 1.2 - seed)
            sv_y = math.sin(k_wave * dist + phase_y + warp_y)
            sv_x = math.sin(k_wave * dist + phase_x + warp_x)
            return sv_y, sv_x, amp_mod_y, amp_mod_x

        for i in range(n_body):
            u = i / float(n_body - 1)
            z = z_top + (z_curl_start - z_top) * u
            dist = z_top - z
            by = body_surface_y(info["verts"], z, half_band=0.032, half_width=0.14)
            if by is None:
                by = cy + ry * 0.85

            sv_y, sv_x, amp_mod_y, amp_mod_x = _wave_eval(u, dist)

            # X 方向：顶部收在发冠内，肩线展到 x_shoulder，中下段不规则波浪起伏
            w_exp = _smoothstep(0.10, 0.28, u)
            x_start = cx + x_shoulder * 0.24
            x_env = x_shoulder * (1.0 - _smoothstep(0.28, 0.72, u)) + x_mid * _smoothstep(0.28, 0.72, u)
            xw = amp_x * amp_mod_x * sv_x * _smoothstep(0.16, 0.34, u) * (1.0 - 0.25 * _smoothstep(0.85, 1.0, u))
            x_pos = x_start * (1.0 - w_exp) + (cx + x_env + xw) * w_exp

            # Y 方向（波谷贴背 y ≈ by + 0.01，只有波峰向外鼓出；颈后 z>1.76 保持柔顺过渡避免低头/仰卧折出尖三角）
            y_start = cap_cy + cap_ry * 0.72
            w_out = _smoothstep(0.08, 0.28, u)
            wave_01 = 0.5 * (1.0 + sv_y)
            # 波谷处紧贴背部表面(by + 0.01 + 极薄内偏)，波峰从肩线起自然不规则外鼓
            y_trough = by + 0.010 + ry_base * 0.26
            peak_env = _smoothstep(0.16, 0.34, u)
            y_peak_lift = (2.0 * amp_y * amp_mod_y + y_out * 0.32) * wave_01 * peak_env
            tail_free = 0.018 * _smoothstep(0.78, 1.0, u)
            y_body = y_trough + y_peak_lift + tail_free
            y_pos = y_start * (1.0 - w_out) + y_body * w_out

            pts.append((x_pos, y_pos, z))

        # 末端回勾一个半径 curl_r (≈0.038m) 的半圆小卷（~180° 灵动柔美回勾，不扎成钳子）
        p_end = Vector(pts[-1])
        dir_vec = Vector((curl_dir_x, curl_dir_y, 0.0))
        if dir_vec.length < 1e-5:
            dir_vec = Vector((0.0, 1.0, 0.0))
        dir_vec.normalize()
        c_center = p_end + dir_vec * curl_r
        for j in range(1, n_curl + 1):
            t = j / float(n_curl)
            ang = t * math.radians(178.0)
            p_c = c_center - dir_vec * (curl_r * math.cos(ang)) - Vector((0.0, 0.0, curl_r * math.sin(ang)))
            p_c = c_center + (p_c - c_center) * (1.0 - 0.16 * t)
            pts.append((p_c.x, p_c.y, p_c.z))

        # 精确同步不规则波峰×1.25 / 波谷×0.90 截面呼吸
        def _pulse_at(s):
            if s >= 0.86:
                return 1.0
            u = s / 0.86
            dist = (z_top - z_curl_start) * u
            sv_y, sv_x, _, _ = _wave_eval(u, dist)
            if pulse_axis == "x":
                sgn_x = 1.0 if x_shoulder >= 0 else -1.0
                sv = sgn_x * sv_x
            else:
                sv = sv_y
            env = _smoothstep(0.16, 0.32, u)
            return 1.0 * (1.0 - env) + (1.075 + 0.175 * sv) * env

        def _rx(s):
            cap_round = _smoothstep(0.0, 0.04, s) * 0.72 + 0.28
            grow = (0.52 + 0.48 * _smoothstep(0.0, 0.26, s)) * cap_round
            p = _pulse_at(s)
            curl_taper = 1.0 - 0.38 * _smoothstep(0.74, 0.90, s) - 0.56 * _smoothstep(0.90, 1.0, s)
            return rx_base * grow * p * max(0.06, curl_taper)

        def _ry(s):
            cap_round = _smoothstep(0.0, 0.04, s) * 0.72 + 0.28
            grow = (0.56 + 0.44 * _smoothstep(0.0, 0.24, s)) * cap_round
            p = _pulse_at(s)
            curl_taper = 1.0 - 0.38 * _smoothstep(0.74, 0.90, s) - 0.56 * _smoothstep(0.90, 1.0, s)
            return ry_base * grow * p * max(0.06, curl_taper)

        _add_loft_strand(bm, pts, _rx, _ry, steps=76, rings=14)

    # 1) 中央主大卷（主导侧面外轮廓：波谷贴背、波峰不规则外鼓，垂至腰际 z≈1.08m，仰卧停在腰背不碰男方膝盖 + 柔美半圆小卷）
    _add_curly_strand(
        x_shoulder=0.00, x_mid=0.01, z_end=1.08,
        y_out=0.065, amp_y=0.038, amp_x=0.012, wavelength=0.185,
        phase_y=-0.35, phase_x=0.2,
        rx_base=0.072, ry_base=0.034,
        curl_r=0.036, curl_dir_y=1.0, curl_dir_x=0.12,
        pulse_axis="y", seed=0.3,
    )
    # 2) 中央旁侧辅大卷（波峰大小错落，在 z≈1.20 / 1.24 回勾出层次小卷）
    _add_curly_strand(
        x_shoulder=0.078, x_mid=0.088, z_end=1.20,
        y_out=0.048, amp_y=0.034, amp_x=0.016, wavelength=0.18,
        phase_y=-0.15, phase_x=0.4,
        rx_base=0.056, ry_base=0.030,
        curl_r=0.034, curl_dir_y=1.0, curl_dir_x=0.25,
        pulse_axis="y", seed=1.7,
    )
    _add_curly_strand(
        x_shoulder=-0.078, x_mid=-0.088, z_end=1.24,
        y_out=0.046, amp_y=0.035, amp_x=0.016, wavelength=0.195,
        phase_y=-0.55, phase_x=-0.3,
        rx_base=0.056, ry_base=0.030,
        curl_r=0.034, curl_dir_y=1.0, curl_dir_x=-0.25,
        pulse_axis="y", seed=2.9,
    )
    # 3) 左侧越肩大波浪卷（主导正面左轮廓，波谷贴肩背、波峰外展至 0.21~0.24m，垂至 z≈1.14 + 半圆小卷）
    _add_curly_strand(
        x_shoulder=0.156, x_mid=0.172, z_end=1.14,
        y_out=0.028, amp_y=0.026, amp_x=0.035, wavelength=0.185,
        phase_y=-0.30, phase_x=0.2,
        rx_base=0.032, ry_base=0.028,
        curl_r=0.034, curl_dir_y=0.40, curl_dir_x=1.0,
        pulse_axis="x", seed=4.1,
    )
    # 4) 右侧越肩大波浪卷（微不对称更自然，垂至 z≈1.10 + 半圆小卷）
    _add_curly_strand(
        x_shoulder=-0.156, x_mid=-0.172, z_end=1.10,
        y_out=0.030, amp_y=0.026, amp_x=0.035, wavelength=0.18,
        phase_y=-0.45, phase_x=2.7,
        rx_base=0.032, ry_base=0.028,
        curl_r=0.034, curl_dir_y=0.40, curl_dir_x=-1.0,
        pulse_axis="x", seed=5.4,
    )

    # 4. 超宽柔和脊柱骨骼权重：在颈后 z∈[1.64, 1.92] 宽带直接平滑从 head 过渡到 neck_01/spine_03，
    #    消除低头(坐姿)或仰头(躺姿)时颈后折出硬三角形拐角
    z_head = neck_z + rz * 0.65      # ≈ 1.93m（头冠 100% head）
    z_neck_lo = neck_z - rz * 0.60   # ≈ 1.75m
    z_s3 = shoulder_z + 0.16         # ≈ 1.62m
    z_s2 = shoulder_z - 0.12         # ≈ 1.34m

    def _cos_blend(a, b, z):
        return 0.5 * (1.0 - math.cos((a - z) / max(1e-6, a - b) * math.pi))

    def female_hair_weights(co):
        z = co.z
        if z >= z_head:
            return {"head": 1.0}
        if z >= z_neck_lo:
            t = _cos_blend(z_head, z_neck_lo, z)
            return {"head": 1.0 - t, "neck_01": t * 0.55, "spine_03": t * 0.45}
        if z >= z_s3:
            t = _cos_blend(z_neck_lo, z_s3, z)
            return {"neck_01": (1.0 - t) * 0.55, "spine_03": 0.45 + t * 0.55}
        if z >= z_s2:
            t = _cos_blend(z_s3, z_s2, z)
            return {"spine_03": 1.0 - t, "spine_02": t}
        return {"spine_02": 0.70, "spine_01": 0.30}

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
