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
    """女方波浪长发（V3 量化外轮廓版：高发际线露额 + 波瓣发冠 + 越肩大波浪长发垂至 z≈1.15 + 独立弯尖发梢）。"""
    bm = bmesh.new()
    cx, cy, cz = info["center"]
    rx, ry, rz = info["radii"]
    neck_z = info["neck_z"]
    shoulder_z = info["shoulder_z"]

    # 1. 波瓣发冠（正面半宽保持 ±0.125m，侧面外缘多出颅骨 >=0.025m 且带 2~3 个清晰波峰）
    cap_cx, cap_cy, cap_cz = cx, cy + ry * 0.10, cz + rz * 0.05
    cap_rx, cap_ry, cap_rz = rx * 1.18, ry * 1.22, rz * 1.16

    # 发际线上抬（规格：基准 0.45，正中更高约 0.55 露出饱满完整额头，向两侧额角对称弧降）
    def _hairline_nz(nx):
        return 0.45 + 0.10 * math.cos(2.4 * nx)

    u_seg, v_seg = 84, 56
    grid = []
    vert_norm = {}

    def _cap_point(phi, theta):
        nx = math.sin(phi) * math.cos(theta)
        ny = math.sin(phi) * math.sin(theta)
        nz = math.cos(phi)

        # 规格第2条：绕竖轴波瓣 1 + 0.055*sin(4.5θ) + 0.03*sin(8θ+2.1)，极点处平滑归零避免顶心凹坑
        pole_w = _smoothstep(0.0, 0.28, phi)
        lobe_theta = (0.055 * math.sin(4.5 * theta) + 0.03 * math.sin(8.0 * theta + 2.1)) * pole_w
        lobe_phi = (0.068 * math.sin(5.0 * phi - 0.50) + 0.030 * math.sin(9.0 * phi + 1.0)) * pole_w
        # 面颊前缘过渡压弱波瓣，头顶、侧鬓与后脑释放清晰波瓣
        back_top_w = _smoothstep(-0.35, 0.15, ny) * 0.85 + _smoothstep(0.45, 0.80, nz) * 0.65
        back_top_w = min(1.0, back_top_w)

        # 正面发冠半宽保持 ±0.125m 左右（并带 2 个轻微柔美波峰，绝不撑宽正面）
        kx = 1.0 + 0.42 * lobe_theta * back_top_w
        ky = 1.0 + (lobe_theta * 0.55 + lobe_phi) * back_top_w
        kz = 1.0 + (lobe_theta * 0.30 + lobe_phi * 0.78) * back_top_w

        px = cap_cx + nx * cap_rx * kx
        py = cap_cy + ny * cap_ry * ky
        pz = cap_cz + nz * cap_rz * kz

        # 头顶与后脑体积加厚
        if nz > 0.55:
            pz += rz * 0.045 * nz * _smoothstep(0.55, 0.85, nz)
        if ny > 0.25:
            py += ry * 0.11 * ny * _smoothstep(0.25, 0.50, ny)

        # 发际线极窄贴根过渡带（不凹入颅内，消除帽檐感，清晰呈现 额头 -> 发际线 -> 蓬松波瓣发冠）
        hl = _hairline_nz(nx)
        if ny < -0.05 and nz >= hl - 0.04:
            front_w = _smoothstep(-0.05, -0.45, ny)
            edge_w = 1.0 - _smoothstep(hl, hl + 0.08, nz)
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

    # 2. 删面露出完整饱满额头与脸部（规格：nz < nz_thresh 且 ny < -0.18）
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

    # 3. 越过肩线、垂至 z≈1.15 的大波浪长发主瀑 + 独立分离的柔美柳叶弯尖发梢（发梢过渡半宽 ≈ 0.03m，末梢自然收尖）
    # 规格第1条：肩线 z≈1.72 处总半宽达到 0.20~0.23m（超越肩宽 0.18m），垂至 z≈1.15，末端独立分叉挂在轮廓外
    z_top = cap_cz + cap_rz * 0.04  # 埋入发冠后中缘无缝承接，消除颈后勒马尾深凹

    def _add_wave_tail(x_shoulder, x_end, z_end, y_out, amp_y, freq, phase, rx_mid, ry_mid, rx_tip=0.030, ry_tip=0.026, tip_kick_x=0.0, tip_kick_y=0.04):
        n_ctrl = 20
        pts = []
        for i in range(n_ctrl):
            s = i / float(n_ctrl - 1)
            z = z_top + (z_end - z_top) * s
            by = body_surface_y(info["verts"], z, half_band=0.032, half_width=0.14)
            if by is None:
                by = cy + ry * 0.85
            # 顶部(z>1.84)严守发冠宽度不外膨（正面无斗篷斜直线），到耳下→肩线(z=1.72)弧形展开至 x_shoulder，
            # 中下段带大波浪起伏并在末梢轻盈外弯分离
            w_expand = _smoothstep(0.16, 0.36, s)
            x_start = cx + x_shoulder * 0.26
            x_body = x_shoulder * (1.0 - _smoothstep(0.36, 0.90, s)) + x_end * _smoothstep(0.36, 0.90, s)
            x_wave = 0.022 * math.sin(s * math.pi * 2.4 + phase) * _smoothstep(0.24, 0.72, s)
            x_pos = x_start * (1.0 - w_expand) + (cx + x_body + x_wave) * w_expand + tip_kick_x * _smoothstep(0.72, 1.0, s)

            # Y 方向：顶部柔和衔接发冠后缘（消除颈后深凹），肩下明显浮离背部并带清晰波峰，末端独立轻翘
            y_start = cap_cy + cap_ry * 0.78
            w_out = _smoothstep(0.06, 0.32, s)
            wave_y = amp_y * math.sin(s * math.pi * freq + phase) * _smoothstep(0.14, 0.38, s)
            y_body = max(by + 0.048, 0.118) + y_out * _smoothstep(0.15, 0.85, s) + wave_y + tip_kick_y * _smoothstep(0.72, 1.0, s)
            y_pos = y_start * (1.0 - w_out) + y_body * w_out
            pts.append((x_pos, y_pos, z))

        def _rx(s):
            grow = 0.45 + 0.55 * _smoothstep(0.0, 0.28, s)
            # s=0.60..0.88 从主宽柔和收至尖端基准半宽 rx_tip (~0.03m)，s=0.88..1.00 优雅削成柳叶弯尖（告别圆头香肠！）
            mid_taper = 1.0 - _smoothstep(0.58, 0.88, s)
            base = rx_tip + (rx_mid * grow - rx_tip) * mid_taper
            leaf_tip = 1.0 - 0.86 * (_smoothstep(0.86, 1.0, s) ** 1.15)
            return base * leaf_tip

        def _ry(s):
            grow = 0.50 + 0.50 * _smoothstep(0.0, 0.26, s)
            mid_taper = 1.0 - _smoothstep(0.56, 0.88, s)
            base = ry_tip + (ry_mid * grow - ry_tip) * mid_taper
            leaf_tip = 1.0 - 0.86 * (_smoothstep(0.86, 1.0, s) ** 1.15)
            return base * leaf_tip

        _add_loft_strand(bm, pts, _rx, _ry, steps=44, rings=14)

    # 5 缕大波浪长发主瀑（z≈1.72 处左右最外缘 |x|+rx_mid ≈ 0.172 + 0.046 = 0.218m，稳稳超出肩线 0.18m！）
    # 1) 中央最长尾（垂至 z=1.14，后飘最远，末端向后轻扬成飘逸柳叶尖梢）
    _add_wave_tail(
        x_shoulder=0.00, x_end=0.02, z_end=1.14,
        y_out=0.112, amp_y=0.042, freq=2.4, phase=-0.3,
        rx_mid=0.076, ry_mid=0.052, rx_tip=0.030, ry_tip=0.026,
        tip_kick_x=0.015, tip_kick_y=0.068,
    )
    # 2) 左侧越肩长波浪缕（z=1.72 处外展至 0.218m，垂至 z=1.22，末端向左外后方独立弯出柳叶尖梢）
    _add_wave_tail(
        x_shoulder=0.172, x_end=0.192, z_end=1.22,
        y_out=0.075, amp_y=0.036, freq=2.2, phase=0.5,
        rx_mid=0.046, ry_mid=0.042, rx_tip=0.030, ry_tip=0.025,
        tip_kick_x=0.058, tip_kick_y=0.032,
    )
    # 3) 右侧越肩长波浪缕（垂至 z=1.18，与左侧微错位，正面腰侧与四分之三皆清晰露出独立尖梢）
    _add_wave_tail(
        x_shoulder=-0.172, x_end=-0.188, z_end=1.18,
        y_out=0.082, amp_y=0.038, freq=2.2, phase=-0.9,
        rx_mid=0.046, ry_mid=0.042, rx_tip=0.030, ry_tip=0.025,
        tip_kick_x=-0.056, tip_kick_y=0.036,
    )
    # 4) 后中偏侧阶梯发尾缕（垂至 z=1.34 / 1.38，侧面和四分之三清晰分出 3 层高低错开的独立柳叶尖梢）
    _add_wave_tail(
        x_shoulder=0.088, x_end=0.112, z_end=1.34,
        y_out=0.098, amp_y=0.036, freq=2.0, phase=1.4,
        rx_mid=0.054, ry_mid=0.040, rx_tip=0.028, ry_tip=0.024,
        tip_kick_x=0.022, tip_kick_y=0.068,
    )
    _add_wave_tail(
        x_shoulder=-0.088, x_end=-0.108, z_end=1.38,
        y_out=0.090, amp_y=0.035, freq=2.0, phase=1.1,
        rx_mid=0.052, ry_mid=0.038, rx_tip=0.028, ry_tip=0.024,
        tip_kick_x=-0.022, tip_kick_y=0.062,
    )

    # 4. 平滑脊柱骨骼权重（覆盖 head -> neck_01 -> spine_03 -> spine_02 -> spine_01，保证垂至 z=1.15 时随弯腰/仰卧自然贴合）
    z_head = neck_z + rz * 0.55
    z_neck = neck_z - rz * 0.05
    z_s3 = shoulder_z + 0.12
    z_s2 = shoulder_z - 0.14

    def _cos_blend(a, b, z):
        return 0.5 * (1.0 - math.cos((a - z) / max(1e-6, a - b) * math.pi))

    def female_hair_weights(co):
        z = co.z
        if z >= z_head:
            return {"head": 1.0}
        if z >= z_neck:
            t = _cos_blend(z_head, z_neck, z)
            return {"head": 1.0 - t, "neck_01": t}
        if z >= z_s3:
            t = _cos_blend(z_neck, z_s3, z)
            return {"neck_01": 1.0 - t, "spine_03": t}
        if z >= z_s2:
            t = _cos_blend(z_s3, z_s2, z)
            return {"spine_03": 1.0 - t, "spine_02": t}
        return {"spine_02": 0.65, "spine_01": 0.35}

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
