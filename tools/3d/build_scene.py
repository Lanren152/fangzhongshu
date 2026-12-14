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
from mathutils import Vector, Euler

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


def _add_male_crown_shell(
    bm,
    info,
    top_lift_m=0.013,
    side_scale=1.055,
    back_scale=1.08,
    front_scale=1.06,
    square_occiput=0.0,
    top_flat=0.0,
    forehead_step_m=0.012,
    hl_base=0.47,
    nape_z_offset=0.015,
    nape_slant=0.22,
    swept_back=0.0,
):
    """男方发冠通用生成器（删面法保留清晰额前发际线台阶 + 利落后颈斜口，彻底杜绝旧版后颈细刺 bug）。"""
    cx, cy, cz = info["center"]
    rx, ry, rz = info["radii"]
    neck_z = info["neck_z"]
    top_z = info["top_z"]

    cap_rx = rx * side_scale
    cap_ry = ry * back_scale
    cap_rz = rz + top_lift_m
    cap_cx = cx
    cap_cy = cy + ry * 0.02
    cap_cz = cz + top_lift_m * 0.35

    def _hairline_nz(nx):
        # 偏硬朗的男性发际线：额中略平、太阳穴微收
        return hl_base + 0.045 * math.cos(2.2 * nx)

    u_seg, v_seg = 72, 48
    grid = []
    vert_norm = {}

    def _pt(phi, theta):
        nx = math.sin(phi) * math.cos(theta)
        ny = math.sin(phi) * math.sin(theta)
        nz = math.cos(phi)

        # 前额与后脑分别控制半径
        ry_eff = ry * (front_scale if ny < 0.0 else back_scale)
        px = cap_cx + nx * cap_rx
        py = cap_cy + ny * ry_eff
        pz = cap_cz + nz * cap_rz

        # 精确控制发顶相对颅顶高度（top_lift_m，如 1.0–1.5cm）
        if nz > 0.45:
            tw = _smoothstep(0.45, 0.95, nz)
            target_top = top_z + top_lift_m
            pz = pz * (1.0 - 0.35 * tw) + (cz + (target_top - cz) * nz) * (0.35 * tw)

        # M1 硬朗略方顶面（压平纯球顶感，呈偏直硬的男性短发顶线）
        if top_flat > 0.0 and nz > 0.62:
            fw = _smoothstep(0.62, 0.94, nz)
            # 在前顶略微前挺、中顶微平
            pz -= top_flat * 0.010 * (fw ** 1.4) * (1.0 - 0.55 * _smoothstep(-0.15, -0.55, ny))
            if ny < -0.05:
                py -= top_flat * 0.010 * _smoothstep(-0.05, -0.52, ny) * _smoothstep(0.55, 0.85, nz)

        # M1 后脑略方（在后上枕骨区外推形成偏方硬朗的男性后脑轮廓，破除圆球感）
        if square_occiput > 0.0 and ny > 0.20 and nz > -0.15:
            # 聚焦在后上角（ny≈0.75, nz≈0.45）
            corner_w = _smoothstep(0.20, 0.72, ny) * _smoothstep(-0.15, 0.35, nz) * (1.0 - _smoothstep(0.68, 0.96, nz))
            side_w = 1.0 - 0.55 * _smoothstep(0.45, 0.90, abs(nx))
            py += square_occiput * 0.024 * corner_w * side_w
            pz += square_occiput * 0.014 * corner_w * side_w

        # M3 整体向后掠梳的柔和顶部流线（前额微后掠、枕骨偏柔和拉长）
        if swept_back > 0.0:
            if ny < 0.0 and nz > hl_base:
                sw = _smoothstep(hl_base, 0.88, nz) * _smoothstep(0.0, -0.55, ny)
                pz += swept_back * 0.010 * sw
                py += swept_back * 0.008 * sw
            if ny > 0.15:
                bw = _smoothstep(0.15, 0.85, ny) * _smoothstep(-0.45, 0.35, nz)
                py += swept_back * 0.016 * bw

        # 额前清晰发际线台阶（保留 forehead_step_m 的干净凸阶，让侧视轮廓一眼读出额头—发际线台阶—短发）
        hl = _hairline_nz(nx)
        if ny < -0.08 and nz >= hl - 0.03:
            front_w = _smoothstep(-0.08, -0.45, ny)
            step_band = _smoothstep(hl - 0.02, hl + 0.06, nz) * (1.0 - _smoothstep(hl + 0.12, hl + 0.36, nz))
            py -= forehead_step_m * front_w * step_band
            # 发际线底缘 2cm 内平滑贴合前额，但保留干脆的台阶转折
            edge_w = 1.0 - _smoothstep(hl - 0.01, hl + 0.045, nz)
            if edge_w > 0.0:
                root_x = cx + nx * (rx * 1.01)
                root_y = cy + ny * (ry * 1.01)
                root_z = cz + nz * (rz * 1.01)
                t = front_w * edge_w
                px = px * (1.0 - t) + root_x * t
                py = py * (1.0 - t) + root_y * t
                pz = pz * (1.0 - t) + root_z * t

        # 后颈收成利落斜口（下缘随 ny 斜切收进后颈皮肤，无下垂丸子也无细刺）
        if nz < -0.15:
            low_t = _smoothstep(-0.15, -0.82, nz)
            if ny > -0.10:
                # 越往后下越向内收，呈干脆斜口
                inward = nape_slant * ry * low_t * _smoothstep(-0.10, 0.70, ny)
                py -= inward
            target_z = neck_z + nape_z_offset + 0.025 * _smoothstep(0.20, -0.30, ny)
            if pz < target_z:
                pz = pz * (1.0 - low_t) + target_z * low_t
            px = cx + (px - cx) * (1.0 - 0.18 * low_t)

        return Vector((px, py, pz)), (nx, ny, nz)

    for iv in range(1, v_seg):
        phi = math.pi * iv / v_seg
        row = []
        for iu in range(u_seg):
            theta = 2.0 * math.pi * iu / u_seg
            pt, nrm = _pt(phi, theta)
            v = bm.verts.new(pt)
            vert_norm[v] = nrm
            row.append(v)
        grid.append(row)

    pt_top, nrm_top = _pt(0.0, 0.0)
    v_top = bm.verts.new(pt_top)
    vert_norm[v_top] = nrm_top
    pt_bot, nrm_bot = _pt(math.pi, 0.0)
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

    # 删除面部及耳前下颌区域面，露出完整男方侧脸轮廓
    faces_to_del = []
    for f in cap_faces:
        nrm_list = [vert_norm[v] for v in f.verts]
        avg_nx = sum(n[0] for n in nrm_list) / len(nrm_list)
        avg_ny = sum(n[1] for n in nrm_list) / len(nrm_list)
        avg_nz = sum(n[2] for n in nrm_list) / len(nrm_list)
        # 面部区（前侧发际线以下）
        if avg_ny < -0.14 and avg_nz < _hairline_nz(avg_nx):
            faces_to_del.append(f)
        # 耳下与颌下区（保证后颈斜口清爽干脆）
        elif avg_nz < -0.58 and avg_ny < 0.18:
            faces_to_del.append(f)
    if faces_to_del:
        bmesh.ops.delete(bm, geom=faces_to_del, context="FACES")

    return (cap_cx, cap_cy, cap_cz), (cap_rx, cap_ry, cap_rz)


def _add_male_sideburns(bm, info, length_k=0.34, sweep_back=0.0):
    """耳前利落男性鬓角块（紧贴颊骨与耳前，无细刺）。"""
    cx, cy, cz = info["center"]
    rx, ry, rz = info["radii"]
    for sgn in (1.0, -1.0):
        pts = [
            (cx + sgn * rx * 0.95, cy - ry * (0.14 - sweep_back * 0.06), cz + rz * 0.24),
            (cx + sgn * rx * 1.03, cy - ry * (0.18 - sweep_back * 0.12), cz + rz * 0.02),
            (cx + sgn * rx * 1.01, cy - ry * (0.16 - sweep_back * 0.16), cz - rz * (length_k * 0.72)),
            (cx + sgn * rx * 0.94, cy - ry * (0.12 - sweep_back * 0.14), cz - rz * length_k),
        ]
        _add_loft_strand(
            bm, pts,
            lambda s: 0.011 * (0.95 - 0.35 * s),
            lambda s: 0.016 * (1.00 - 0.42 * (s ** 1.4)),
            steps=14, rings=10,
        )


def _male_hair_M1_short(bm, info):
    """方案 M1：修好的现代短发 — 硬朗略方后脑、发冠高 1.3cm、清晰额前发际线台阶、耳前鬓角、后颈利落斜口，零发丝尖刺。"""
    cx, cy, cz = info["center"]
    rx, ry, rz = info["radii"]
    _add_male_crown_shell(
        bm, info,
        top_lift_m=0.013,
        side_scale=1.055,
        back_scale=1.085,
        front_scale=1.060,
        square_occiput=0.95,
        top_flat=0.75,
        forehead_step_m=0.012,
        hl_base=0.47,
        nape_z_offset=0.022,
        nape_slant=0.30,
        swept_back=0.0,
    )
    # 额前偏硬朗短发前额收边（与发冠顶面无缝顺滑齐平，前探适度形成干脆额前发际线台阶，无帽檐感也无顶面断层）
    front_pts = [
        (cx, cy - ry * 0.05, info["top_z"] - 0.002),
        (cx, cy - ry * 0.45, info["top_z"] - 0.004),
        (cx, cy - ry * 0.80, cz + rz * 0.64),
        (cx, cy - ry * 0.90, cz + rz * 0.50),
    ]
    _add_loft_strand(
        bm, front_pts,
        lambda s: rx * (0.64 - 0.16 * s),
        lambda s: 0.012 * (0.95 - 0.25 * (s ** 1.5)),
        steps=16, rings=12,
    )
    _add_male_sideburns(bm, info, length_k=0.34, sweep_back=0.0)


def _male_hair_M2_topknot(bm, info):
    """方案 M2：古典束发 — 头顶偏后扎紧凑小髻（直径约头宽 0.35，带束带收腰），其余短发紧贴头骨、额前发际线台阶与鬓角保留。"""
    cx, cy, cz = info["center"]
    rx, ry, rz = info["radii"]
    top_z = info["top_z"]

    # 1. 紧贴头骨的束发底帽（比 M1 更服帖利落，突出头顶古典小髻轮廓）
    _add_male_crown_shell(
        bm, info,
        top_lift_m=0.008,
        side_scale=1.040,
        back_scale=1.055,
        front_scale=1.045,
        square_occiput=0.15,
        top_flat=0.0,
        forehead_step_m=0.010,
        hl_base=0.49,
        nape_z_offset=0.024,
        nape_slant=0.28,
        swept_back=0.20,
    )

    # 2. 头顶偏后古典束发小髻（头宽 = 2*rx，直径 ≈ 0.35 * 2*rx → 半径 ≈ 0.36*rx）
    bun_r = rx * 0.365
    base_pos = Vector((cx, cy + ry * 0.24, top_z - 0.004))
    neck_pos = Vector((cx, cy + ry * 0.30, top_z + 0.023))
    bun_pos = Vector((cx, cy + ry * 0.38, top_z + 0.056))

    # 清晰收腰髻根（让剪影一眼读出“束发扎髻”，绝不糊成头顶长包）
    _add_loft_strand(
        bm,
        [base_pos - Vector((0.0, 0.01, 0.025)), base_pos, neck_pos, bun_pos],
        lambda s: bun_r * (0.95 - 0.38 * math.sin(s * math.pi)),
        lambda s: bun_r * (0.95 - 0.38 * math.sin(s * math.pi)),
        steps=16, rings=16,
    )
    # 束带发环（柔和贴合髻腰，无突兀小点）
    _add_ellipsoid(
        bm,
        neck_pos,
        (bun_r * 0.70, bun_r * 0.70, 0.008),
        rot_euler=(-0.22, 0.0, 0.0),
        u_seg=24, v_seg=12,
    )
    # 紧凑圆润偏柱状男子小髻（微后倾 13°，古雅干练，与女方蓬松大发髻截然不同）
    _add_ellipsoid(
        bm,
        bun_pos,
        (bun_r * 0.98, bun_r * 1.05, bun_r * 1.15),
        rot_euler=(-0.24, 0.0, 0.0),
        u_seg=32, v_seg=22,
    )
    _add_male_sideburns(bm, info, length_k=0.34, sweep_back=0.10)


def _male_hair_M3_swept_back(bm, info):
    """方案 M3：半长发向后掠 — 整体向后梳、轮廓比 M1 柔和，发尾垂至后颈下 6–7cm 并在颈后自然外翘一小撮粗发尾。"""
    cx, cy, cz = info["center"]
    rx, ry, rz = info["radii"]
    neck_z = info["neck_z"]

    # 1. 柔和后掠发冠（前额向后梳起柔和弧度，后脑顺滑衔接到颈后半长发，绝不鼓成大飞机头）
    _add_male_crown_shell(
        bm, info,
        top_lift_m=0.014,
        side_scale=1.065,
        back_scale=1.095,
        front_scale=1.050,
        square_occiput=0.0,
        top_flat=0.0,
        forehead_step_m=0.009,
        hl_base=0.47,
        nape_z_offset=-0.010,
        nape_slant=0.05,
        swept_back=0.85,
    )

    # 2. 柔和向后梳顺的顶弧（平滑覆盖额顶至后脑上缘，自然顺滑无顶面断层）
    sweep_pts = [
        (cx, cy - ry * 0.88, cz + rz * 0.56),
        (cx, cy - ry * 0.45, info["top_z"] + 0.004),
        (cx, cy + ry * 0.25, info["top_z"] + 0.003),
        (cx, cy + ry * 0.90, cz + rz * 0.34),
    ]
    _add_loft_strand(
        bm, sweep_pts,
        lambda s: rx * (0.56 + 0.12 * math.sin(s * math.pi)),
        lambda s: 0.011 * (0.75 + 0.30 * math.sin(s * math.pi)),
        steps=22, rings=12,
    )

    # 3. 颈后半长发片（垂至 neck_z 以下 6.2cm，上中段紧贴后颈曲线，底端自然柔和外翘一小撮粗发尾！）
    z_top = cz + rz * 0.22
    z_end = neck_z - 0.062  # 后颈以下 6.2cm（严格落在 5–8cm 区间）
    back_y_neck = body_surface_y(info["verts"], neck_z - 0.03, half_band=0.025, half_width=rx * 0.7) or (cy + ry * 0.70)

    panels = [
        # (x_off, z_e, y_out_flick, rx_w, ry_t)
        ( 0.000, z_end,         0.036, 0.068, 0.028),
        ( 0.050, z_end + 0.016, 0.028, 0.050, 0.025),
        (-0.050, z_end + 0.016, 0.028, 0.050, 0.025),
    ]
    for xoff, ze, y_flick, rx_w, ry_t in panels:
        n_ctrl = 16
        pts = []
        for i in range(n_ctrl):
            s = i / float(n_ctrl - 1)
            z = z_top + (ze - z_top) * s
            # 上中段紧贴后脑与后颈（不留悬空缝），末段 38% 柔和向后微翘成一小撮利落外翘发尾
            y_base = (cy + ry * 0.88) * (1.0 - s) + (back_y_neck + 0.008) * s
            nape_hug = -0.016 * math.sin(_smoothstep(0.15, 0.68, s) * math.pi)
            out_flip = y_flick * (_smoothstep(0.60, 1.0, s) ** 1.55)
            z_lift = 0.008 * (_smoothstep(0.76, 1.0, s) ** 1.8)
            pts.append((cx + xoff, y_base + nape_hug + out_flip, z + z_lift))

        _add_loft_strand(
            bm, pts,
            lambda s, r0=rx_w: max(0.012, r0 * (_smoothstep(0.0, 0.08, s) * 0.55 + 0.45) * (1.0 - 0.74 * (_smoothstep(0.62, 1.0, s) ** 1.4))),
            lambda s, r0=ry_t: max(0.011, r0 * (_smoothstep(0.0, 0.08, s) * 0.55 + 0.45) * (1.0 - 0.58 * (_smoothstep(0.62, 1.0, s) ** 1.4))),
            steps=28, rings=14,
        )
        p_end = Vector(pts[-1])
        tan_end = (Vector(pts[-1]) - Vector(pts[-2])).normalized()
        _add_ellipsoid(
            bm,
            p_end + tan_end * 0.005,
            (0.012, 0.012, 0.015),
            rot_euler=(math.atan2(tan_end.y, -tan_end.z), 0.0, 0.0),
            u_seg=14, v_seg=10,
        )

    _add_male_sideburns(bm, info, length_k=0.38, sweep_back=0.85)


def build_male_hair(rig, mat, body, info, style="M1"):
    """按 style <M1|M2|M3> 构建男方发型网格并绑定骨骼权重（M1/M2 全绑 head；M3 后颈下垂段平滑过渡至 neck_01/spine_03）。"""
    bm = bmesh.new()
    style_key = (style or "M1").strip().upper()
    builders = {
        "M1": _male_hair_M1_short,
        "M2": _male_hair_M2_topknot,
        "M3": _male_hair_M3_swept_back,
    }
    if style_key not in builders:
        raise ValueError(f"Unknown male hair style '{style}'. Expected one of: {', '.join(builders.keys())}")
    builders[style_key](bm, info)

    if style_key == "M3":
        neck_z = info["neck_z"]
        z_hi = neck_z + 0.055
        z_lo = neck_z - 0.060

        def male_m3_weights(co):
            z = co.z
            if z >= z_hi:
                return {"head": 1.0}
            if z <= z_lo:
                return {"head": 0.25, "neck_01": 0.45, "spine_03": 0.30}
            t = 0.5 * (1.0 - math.cos((z_hi - z) / max(1e-6, z_hi - z_lo) * math.pi))
            return {"head": 1.0 - 0.75 * t, "neck_01": 0.45 * t, "spine_03": 0.30 * t}

        return _finalize_hair_obj("M_hair", bm, rig, mat, male_m3_weights)

    return _finalize_hair_obj("M_hair", bm, rig, mat, lambda co: {"head": 1.0})


def _add_ellipsoid(bm, center, radii, rot_euler=(0.0, 0.0, 0.0), u_seg=28, v_seg=20):
    """在 bmesh 中添加一个可旋转的平滑三维椭球（用于发髻、麻花辫珠串、发绳结等）。"""
    c = Vector(center)
    rx, ry, rz = radii
    rot = Euler(rot_euler, "XYZ").to_matrix()
    grid = []
    for iv in range(1, v_seg):
        phi = math.pi * iv / v_seg
        row = []
        for iu in range(u_seg):
            theta = 2.0 * math.pi * iu / u_seg
            local = Vector((
                rx * math.sin(phi) * math.cos(theta),
                ry * math.sin(phi) * math.sin(theta),
                rz * math.cos(phi),
            ))
            row.append(bm.verts.new(c + rot @ local))
        grid.append(row)
    v_top = bm.verts.new(c + rot @ Vector((0.0, 0.0, rz)))
    v_bot = bm.verts.new(c + rot @ Vector((0.0, 0.0, -rz)))
    for iu in range(u_seg):
        iun = (iu + 1) % u_seg
        bm.faces.new((v_top, grid[0][iu], grid[0][iun]))
        bm.faces.new((v_bot, grid[-1][iun], grid[-1][iu]))
    for iv in range(len(grid) - 1):
        for iu in range(u_seg):
            iun = (iu + 1) % u_seg
            bm.faces.new((grid[iv][iu], grid[iv + 1][iu], grid[iv + 1][iun], grid[iv][iun]))


def _add_female_crown_shell(bm, info, cap_scale=(1.18, 1.22, 1.135), shift_yz=(0.10, 0.035), lobe_k=1.0, top_rip_k=1.0, back_puff=0.11, bot_lift=-0.10):
    """女方通用删面覆壳发冠基底：饱满露额弧形发际线 + 可控波瓣与蓬松度 + 顶冠柔化无硬角。"""
    cx, cy, cz = info["center"]
    rx, ry, rz = info["radii"]
    neck_z = info["neck_z"]

    cap_cx = cx
    cap_cy = cy + ry * shift_yz[0]
    cap_cz = cz + rz * shift_yz[1]
    cap_rx = rx * cap_scale[0]
    cap_ry = ry * cap_scale[1]
    cap_rz = rz * cap_scale[2]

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
        lobe_theta = (0.055 * math.sin(4.5 * theta) + 0.03 * math.sin(8.0 * theta + 2.1)) * pole_w * lobe_k
        lobe_phi = (0.062 * math.sin(5.0 * phi - 0.50) + 0.028 * math.sin(9.0 * phi + 1.0)) * pole_w * lobe_k
        back_top_w = min(1.0, _smoothstep(-0.35, 0.15, ny) * 0.85 + _smoothstep(0.45, 0.80, nz) * 0.65)

        kx = 1.0 + 0.42 * lobe_theta * back_top_w
        ky = 1.0 + (lobe_theta * 0.55 + lobe_phi) * back_top_w
        kz = 1.0 + (lobe_theta * 0.26 + lobe_phi * 0.58) * back_top_w

        px = cap_cx + nx * cap_rx * kx
        py = cap_cy + ny * cap_ry * ky
        pz = cap_cz + nz * cap_rz * kz

        if nz > 0.55:
            pz += rz * 0.040 * nz * _smoothstep(0.55, 0.85, nz)
        if nz > 0.60 and top_rip_k > 0.0:
            top_w = _smoothstep(0.60, 0.78, nz)
            top_rip = 0.015 * top_rip_k * (
                0.62 * math.sin(ny * 7.2 - 0.5) * math.cos(nx * 5.0 + 0.4)
                + 0.38 * math.cos(ny * 10.5 + 1.2)
            )
            pz += top_rip * top_w
            py += 0.008 * top_rip_k * math.sin(ny * 6.0 + 0.8) * top_w
        if ny > 0.25:
            py += ry * back_puff * ny * _smoothstep(0.25, 0.50, ny)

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
            target_z = neck_z + rz * bot_lift
            if pz < target_z:
                pz = pz * (1.0 - bot_t) + target_z * bot_t
        return Vector((px, py, pz)), (nx, ny, nz)

    for iv in range(1, v_seg):
        phi = math.pi * iv / v_seg
        row = []
        for iu in range(u_seg):
            theta = 2.0 * math.pi * iu / u_seg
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

    crown_top_verts = [v for v in bm.verts if (not v.is_boundary) and vert_norm.get(v, (0, 0, 0))[2] > 0.42]
    if crown_top_verts:
        bmesh.ops.smooth_vert(bm, verts=crown_top_verts, factor=0.45, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        bmesh.ops.smooth_vert(bm, verts=crown_top_verts, factor=0.35, use_axis_x=True, use_axis_y=True, use_axis_z=True)

    return (cap_cx, cap_cy, cap_cz), (cap_rx, cap_ry, cap_rz)


def _hair_A_wavy(bm, info):
    """方案 A：大波浪长卷加强版 — 波峰更不规则（±38% 振幅慢变 + 相位错落）、波谷贴背、垂到腰线 z≈0.98m、末端半圆小卷。"""
    cx, cy, cz = info["center"]
    rx, ry, rz = info["radii"]
    (cap_cx, cap_cy, cap_cz), (cap_rx, cap_ry, cap_rz) = _add_female_crown_shell(
        bm, info, cap_scale=(1.18, 1.22, 1.135), shift_yz=(0.10, 0.035), lobe_k=1.05, top_rip_k=1.0, back_puff=0.12
    )
    z_top = cap_cz + cap_rz * 0.04

    def _add_curly_strand(
        x_shoulder, x_mid, z_end,
        y_out, amp_y, amp_x, wavelength, phase_y, phase_x,
        rx_base, ry_base,
        curl_r=0.040, curl_dir_y=1.0, curl_dir_x=0.0,
        pulse_axis="y", seed=0.0,
    ):
        n_body = 30
        n_curl = 8
        pts = []
        k_wave = 2.0 * math.pi / wavelength
        z_curl_start = z_end + curl_r * 0.85

        def _wave_eval(u, dist):
            # 加强版不规则：振幅沿程 ±38% 慢变 + 非均匀相位扭曲，让相邻波峰大小/宽窄明显错落
            amp_mod_y = 1.0 + 0.38 * math.sin(u * 5.3 + 0.9 + seed) * (0.60 + 0.40 * math.cos(u * 2.9 - seed))
            amp_mod_x = 1.0 + 0.36 * math.cos(u * 4.7 - 0.5 + seed * 1.3)
            warp_y = 0.62 * math.sin(u * 3.9 + phase_y * 1.5 + seed) + 0.28 * math.cos(u * 7.6 - seed)
            warp_x = 0.48 * math.sin(u * 3.6 + phase_x * 1.3 - seed)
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

            w_exp = _smoothstep(0.10, 0.28, u)
            x_start = cx + x_shoulder * 0.24
            x_env = x_shoulder * (1.0 - _smoothstep(0.28, 0.72, u)) + x_mid * _smoothstep(0.28, 0.72, u)
            xw = amp_x * amp_mod_x * sv_x * _smoothstep(0.16, 0.34, u) * (1.0 - 0.25 * _smoothstep(0.85, 1.0, u))
            x_pos = x_start * (1.0 - w_exp) + (cx + x_env + xw) * w_exp

            y_start = cap_cy + cap_ry * 0.72
            w_out = _smoothstep(0.08, 0.28, u)
            wave_01 = 0.5 * (1.0 + sv_y)
            y_trough = by + 0.002 + ry_base * 0.18
            peak_env = _smoothstep(0.14, 0.32, u)
            y_peak_lift = (2.0 * amp_y * amp_mod_y + y_out * 0.34) * wave_01 * peak_env
            tail_free = 0.022 * _smoothstep(0.76, 1.0, u)
            y_body = y_trough + y_peak_lift + tail_free
            y_pos = y_start * (1.0 - w_out) + y_body * w_out
            pts.append((x_pos, y_pos, z))

        p_end = Vector(pts[-1])
        dir_vec = Vector((curl_dir_x, curl_dir_y, 0.0))
        if dir_vec.length < 1e-5:
            dir_vec = Vector((0.0, 1.0, 0.0))
        dir_vec.normalize()
        c_center = p_end + dir_vec * curl_r
        for j in range(1, n_curl + 1):
            t = j / float(n_curl)
            ang = t * math.radians(185.0)
            p_c = c_center - dir_vec * (curl_r * math.cos(ang)) - Vector((0.0, 0.0, curl_r * math.sin(ang)))
            p_c = c_center + (p_c - c_center) * (1.0 - 0.16 * t)
            pts.append((p_c.x, p_c.y, p_c.z))

        def _pulse_at(s):
            if s >= 0.86:
                return 1.0
            u = s / 0.86
            dist = (z_top - z_curl_start) * u
            sv_y, sv_x, _, _ = _wave_eval(u, dist)
            sv = (1.0 if x_shoulder >= 0 else -1.0) * sv_x if pulse_axis == "x" else sv_y
            env = _smoothstep(0.14, 0.30, u)
            return 1.0 * (1.0 - env) + (1.075 + 0.175 * sv) * env

        def _rx(s):
            cap_round = _smoothstep(0.0, 0.04, s) * 0.72 + 0.28
            grow = (0.52 + 0.48 * _smoothstep(0.0, 0.26, s)) * cap_round
            curl_taper = 1.0 - 0.38 * _smoothstep(0.74, 0.90, s) - 0.56 * _smoothstep(0.90, 1.0, s)
            return rx_base * grow * _pulse_at(s) * max(0.06, curl_taper)

        def _ry(s):
            cap_round = _smoothstep(0.0, 0.04, s) * 0.72 + 0.28
            grow = (0.56 + 0.44 * _smoothstep(0.0, 0.24, s)) * cap_round
            curl_taper = 1.0 - 0.38 * _smoothstep(0.74, 0.90, s) - 0.56 * _smoothstep(0.90, 1.0, s)
            return ry_base * grow * _pulse_at(s) * max(0.06, curl_taper)

        _add_loft_strand(bm, pts, _rx, _ry, steps=80, rings=14)

    _add_curly_strand(0.00, 0.01, 0.98, 0.072, 0.042, 0.012, 0.185, -0.35, 0.2, 0.074, 0.036, 0.040, 1.0, 0.12, "y", 0.3)
    _add_curly_strand(0.080, 0.090, 1.12, 0.052, 0.036, 0.016, 0.175, -0.10, 0.4, 0.056, 0.031, 0.036, 1.0, 0.25, "y", 1.7)
    _add_curly_strand(-0.080, -0.090, 1.16, 0.050, 0.037, 0.016, 0.205, -0.60, -0.3, 0.056, 0.031, 0.036, 1.0, -0.25, "y", 2.9)
    _add_curly_strand(0.158, 0.174, 1.04, 0.030, 0.028, 0.036, 0.190, -0.30, 0.2, 0.032, 0.029, 0.036, 0.40, 1.0, "x", 4.1)
    _add_curly_strand(-0.158, -0.174, 1.01, 0.032, 0.028, 0.036, 0.180, -0.45, 2.7, 0.032, 0.029, 0.036, 0.40, -1.0, "x", 5.4)


def _hair_B_halfup_straight(bm, info):
    """方案 B：半扎长直发 — 头顶后上方扎一个清晰饱满小圆髻，下方柔顺长直发直垂到腰 z≈0.98m，发尾明显向内扣。"""
    cx, cy, cz = info["center"]
    rx, ry, rz = info["radii"]
    (cap_cx, cap_cy, cap_cz), (cap_rx, cap_ry, cap_rz) = _add_female_crown_shell(
        bm, info, cap_scale=(1.15, 1.17, 1.11), shift_yz=(0.07, 0.03), lobe_k=0.25, top_rip_k=0.25, back_puff=0.07
    )

    # 1. 头顶后上方半扎小圆髻（带细束根颈 + 饱满圆润小丸子，剪影顶部后上方一眼辨识！）
    bun_root = Vector((cx, cap_cy + cap_ry * 0.78, cap_cz + cap_rz * 0.68))
    bun_center = Vector((cx, cap_cy + cap_ry * 1.18, cap_cz + cap_rz * 0.88))
    # 束根衔接短颈
    _add_loft_strand(
        bm,
        [bun_root - Vector((0.0, 0.03, 0.01)), 0.5 * (bun_root + bun_center), bun_center],
        lambda s: 0.042 * (1.0 - 0.35 * math.sin(s * math.pi)),
        lambda s: 0.036 * (1.0 - 0.35 * math.sin(s * math.pi)),
        steps=12, rings=12,
    )
    # 饱满小丸子髻（略椭圆倾斜，上方带一层微叠卷发纹理）
    _add_ellipsoid(bm, bun_center, (0.064, 0.068, 0.058), rot_euler=(-0.38, 0.0, 0.0), u_seg=32, v_seg=22)
    _add_ellipsoid(bm, bun_center + Vector((0.0, 0.014, 0.022)), (0.048, 0.050, 0.040), rot_euler=(-0.30, 0.0, 0.0), u_seg=24, v_seg=16)

    # 2. 柔顺垂坠长直发（几乎无波浪，从发冠顺滑直垂至腰线 z≈0.98m，末端优雅向内贴腰内扣！）
    z_top = cap_cz + cap_rz * 0.04
    strands = [
        # (x_sh, x_end, z_end, y_extra, rx_mid, ry_mid, inward_curl)
        ( 0.00,  0.00, 0.98, 0.062, 0.088, 0.036, 0.068),
        ( 0.085, 0.082, 1.03, 0.052, 0.066, 0.032, 0.058),
        (-0.085,-0.082, 1.03, 0.052, 0.066, 0.032, 0.058),
        ( 0.162, 0.150, 1.12, 0.032, 0.040, 0.028, 0.048),
        (-0.162,-0.150, 1.12, 0.032, 0.040, 0.028, 0.048),
    ]
    for x_sh, x_end, z_end, y_ext, rx_m, ry_m, in_curl in strands:
        n_ctrl = 20
        pts = []
        for i in range(n_ctrl):
            s = i / float(n_ctrl - 1)
            z = z_top + (z_end - z_top) * s
            by = body_surface_y(info["verts"], z, half_band=0.032, half_width=0.14)
            if by is None:
                by = cy + ry * 0.85
            w_exp = _smoothstep(0.10, 0.30, s)
            x_pos = (cx + x_sh * 0.25) * (1.0 - w_exp) + (cx + x_sh * (1.0 - s * 0.08) + (x_end - x_sh) * s) * w_exp

            # 直发外轮廓极其利落平顺（几乎垂直微斜下垂，与大波浪形成鲜明反差），
            # 末端 s∈[0.74, 1.0] 强烈向内（-Y 贴腰方向）弧形内扣！
            y_start = cap_cy + cap_ry * 0.78
            w_out = _smoothstep(0.06, 0.26, s)
            y_straight = max(by + 0.022, 0.112) + y_ext * _smoothstep(0.15, 0.72, s)
            # 内扣弧：末段先略微向外圆润转折，再清晰向内(-Y)扣回腰后
            t_in = _smoothstep(0.72, 1.0, s)
            y_hook_in = -in_curl * (t_in ** 1.6)
            y_pos = y_start * (1.0 - w_out) + (y_straight + y_hook_in) * w_out
            # 末端微向上收一小弧强化内扣感
            z_adj = z + 0.018 * (t_in ** 2.4)
            pts.append((x_pos, y_pos, z_adj))

        def _rx(s, r0=rx_m):
            cap_r = _smoothstep(0.0, 0.04, s) * 0.72 + 0.28
            grow = (0.55 + 0.45 * _smoothstep(0.0, 0.25, s)) * cap_r
            tip = 1.0 - 0.55 * _smoothstep(0.80, 0.96, s) - 0.35 * _smoothstep(0.96, 1.0, s)
            return r0 * grow * max(0.08, tip)

        def _ry(s, r0=ry_m):
            cap_r = _smoothstep(0.0, 0.04, s) * 0.72 + 0.28
            grow = (0.60 + 0.40 * _smoothstep(0.0, 0.22, s)) * cap_r
            tip = 1.0 - 0.58 * _smoothstep(0.80, 0.96, s) - 0.34 * _smoothstep(0.96, 1.0, s)
            return r0 * grow * max(0.08, tip)

        _add_loft_strand(bm, pts, _rx, _ry, steps=44, rings=14)


def _hair_C_braid(bm, info):
    """方案 C：单条粗麻花辫 — 从后脑垂到腰侧 z≈0.98m，8 颗相连交错椭球呈清晰串珠状，末端系一小段发绳 + 蓬松小辫梢。"""
    cx, cy, cz = info["center"]
    rx, ry, rz = info["radii"]
    (cap_cx, cap_cy, cap_cz), (cap_rx, cap_ry, cap_rz) = _add_female_crown_shell(
        bm, info, cap_scale=(1.14, 1.16, 1.10), shift_yz=(0.06, 0.03), lobe_k=0.22, top_rip_k=0.20, back_puff=0.06
    )

    # 1. 辫根（从后脑下缘柔顺聚拢收进麻花辫起点）
    z_start = cz - rz * 0.52   # ≈ 1.91m
    z_tie = 1.12               # 发绳位置
    z_tip = 0.96               # 辫梢最低点

    def _braid_spine(u):
        # 柔美 S 曲线从后脑顺背垂到腰后略外侧（确保侧面清晰完整露出整条粗辫不被背部吞掉）
        z = z_start + (z_tie - z_start) * u
        by = body_surface_y(info["verts"], z, half_band=0.035, half_width=0.14)
        if by is None:
            by = cy + ry * 0.85
        # 顺颈后略弧出，垂过肩胛与凹腰到腰侧
        y_base = max(by + 0.055, 0.135) + 0.048 * _smoothstep(0.10, 0.85, u) + 0.022 * math.sin(u * math.pi * 1.4)
        y_root = cap_cy + cap_ry * 0.72
        y = y_root * (1.0 - _smoothstep(0.0, 0.16, u)) + y_base * _smoothstep(0.0, 0.16, u)
        # 略微垂向一侧（微偏 +X 0.03m），正面/四分之三也隐约可见
        x = cx + 0.025 * _smoothstep(0.20, 1.0, u)
        return Vector((x, y, z))

    # 辫芯连接束（贯穿整条麻花辫内部，保证珠串紧密咬合浑然一体，绝不裂出断缝）
    core_pts = [_braid_spine(i / 18.0) for i in range(19)]
    _add_loft_strand(
        bm,
        [Vector((cx, cap_cy + cap_ry * 0.45, z_start + 0.05))] + core_pts,
        lambda s: 0.038 * (1.0 - 0.38 * s),
        lambda s: 0.036 * (1.0 - 0.38 * s),
        steps=40, rings=12,
    )

    # 2. 粗麻花辫串珠主体：11 颗紧密交叠咬合的饱满斜椭球（清晰串珠起伏轮廓且零断开白缝！）
    n_beads = 11
    for k in range(n_beads):
        u = (k + 0.35) / float(n_beads)
        pos = _braid_spine(u)
        r_scale = 1.0 - 0.30 * u
        rx_b = 0.058 * r_scale
        ry_b = 0.058 * r_scale
        rz_b = 0.056 * r_scale
        alt = 1.0 if (k % 2 == 0) else -1.0
        bead_pos = pos + Vector((alt * 0.010 * r_scale, alt * 0.014 * r_scale, 0.0))
        _add_ellipsoid(
            bm, bead_pos,
            (rx_b, ry_b, rz_b),
            rot_euler=(alt * 0.36, alt * 0.18, 0.0),
            u_seg=26, v_seg=18,
        )

    # 3. 末端发绳束口（明显收细的束腰 + 清晰发绳圆环 + 两条灵动短发带飘尾）
    p_tie = _braid_spine(1.0)
    # 细束腰
    _add_loft_strand(
        bm,
        [_braid_spine(0.94), p_tie, p_tie + Vector((0.0, 0.005, -0.022))],
        lambda s: 0.022 * (0.70 + 0.30 * abs(2.0 * s - 1.0)),
        lambda s: 0.020 * (0.70 + 0.30 * abs(2.0 * s - 1.0)),
        steps=10, rings=10,
    )
    # 发绳凸环
    _add_ellipsoid(bm, p_tie + Vector((0.0, 0.0, -0.006)), (0.026, 0.028, 0.012), u_seg=22, v_seg=12)
    # 两条短短向后飘的小发绳结带（剪影一眼认出系了发绳！）
    for sgn, dy, dz in ((1.0, 0.068, -0.048), (-1.0, 0.052, -0.072)):
        tie_pts = [
            p_tie + Vector((0.0, 0.012, -0.006)),
            p_tie + Vector((sgn * 0.014, dy * 0.55, dz * 0.45)),
            p_tie + Vector((sgn * 0.022, dy, dz)),
        ]
        _add_loft_strand(
            bm, tie_pts,
            lambda s: 0.009 * (1.0 - 0.55 * s),
            lambda s: 0.009 * (1.0 - 0.55 * s),
            steps=12, rings=8,
        )

    # 4. 发绳下方蓬松小辫梢（先微散鼓起再柔美弯尖垂到 z≈0.96m）
    tail_pts = [
        p_tie + Vector((0.0, 0.004, -0.012)),
        p_tie + Vector((0.004, 0.014, -0.058)),
        p_tie + Vector((0.008, 0.032, -0.115)),
        p_tie + Vector((0.012, 0.056, -0.155)),
    ]
    _add_loft_strand(
        bm, tail_pts,
        lambda s: 0.038 * (0.42 + 0.72 * math.sin(s * math.pi * 0.85)) * (1.0 - 0.85 * (s ** 2.2)),
        lambda s: 0.036 * (0.42 + 0.72 * math.sin(s * math.pi * 0.85)) * (1.0 - 0.85 * (s ** 2.2)),
        steps=20, rings=12,
    )


def _hair_D_bob(bm, info):
    """方案 D：蓬松波波头 — 及肩短发（停在肩上 z≈1.74m），后脑饱满圆蓬、发尾强烈 C 形内扣，两侧鬓发柔美贴脸内扣。"""
    cx, cy, cz = info["center"]
    rx, ry, rz = info["radii"]
    neck_z = info["neck_z"]

    # 1. 空气感蓬松圆润波波头发冠（整体比常规发冠更饱满圆润，头顶高 11%，后脑显著圆鼓！）
    (cap_cx, cap_cy, cap_cz), (cap_rx, cap_ry, cap_rz) = _add_female_crown_shell(
        bm, info, cap_scale=(1.22, 1.24, 1.14), shift_yz=(0.11, 0.04), lobe_k=0.35, top_rip_k=0.35, back_puff=0.18, bot_lift=-0.22
    )

    # 2. 饱满 C 形内扣波波头后发包（覆盖耳后到后脑下方，外弧圆鼓饱满，底端在肩上方 z≈1.74m 强烈向内扣进后颈！）
    z_top = cap_cz + cap_rz * 0.22
    z_end = 1.745  # 干净停在肩线上方，绝不垂到后背！
    bob_panels = [
        # (x_top, x_mid, x_end, y_bulge, rx_w, ry_t)
        ( 0.00,  0.00,  0.00, 0.072, 0.086, 0.042),
        ( 0.072, 0.095, 0.076, 0.062, 0.066, 0.038),
        (-0.072,-0.095,-0.076, 0.062, 0.066, 0.038),
        ( 0.116, 0.144, 0.112, 0.038, 0.044, 0.034),
        (-0.116,-0.144,-0.112, 0.038, 0.044, 0.034),
    ]
    for xt, xm, xe, yb, rx_w, ry_t in bob_panels:
        n_ctrl = 16
        pts = []
        for i in range(n_ctrl):
            s = i / float(n_ctrl - 1)
            # 经典的波波头大 C 弧：中段饱满向外鼓出（空气蓬松感），末段 35% 强烈向内（-Y）扣向颈窝/下颌！
            z = z_top + (z_end - z_top) * s + 0.018 * (_smoothstep(0.78, 1.0, s) ** 1.8)
            x_arc = xt * (1.0 - s) + xe * s + (xm - 0.5 * (xt + xe)) * math.sin(s * math.pi)
            y_start = cap_cy + cap_ry * (0.76 - 0.25 * abs(xt) / 0.12)
            # 中段 s=0.45 鼓到最外，末段 s=1.0 大幅内收 0.095m 形成清晰圆润内扣底缘！
            c_bulge = yb * math.sin(s * math.pi * 0.92)
            c_tuck = -0.092 * (_smoothstep(0.55, 1.0, s) ** 1.7)
            y_pos = y_start + c_bulge + c_tuck
            pts.append((cx + x_arc, y_pos, z))

        def _rx(s, r0=rx_w):
            cap_r = _smoothstep(0.0, 0.06, s) * 0.65 + 0.35
            bulge = 0.85 + 0.25 * math.sin(s * math.pi * 0.85)
            taper = 1.0 - 0.68 * (_smoothstep(0.72, 1.0, s) ** 1.4)
            return r0 * cap_r * bulge * max(0.10, taper)

        def _ry(s, r0=ry_t):
            cap_r = _smoothstep(0.0, 0.06, s) * 0.65 + 0.35
            bulge = 0.85 + 0.30 * math.sin(s * math.pi * 0.85)
            taper = 1.0 - 0.72 * (_smoothstep(0.72, 1.0, s) ** 1.4)
            return r0 * cap_r * bulge * max(0.10, taper)

        _add_loft_strand(bm, pts, _rx, _ry, steps=32, rings=14)

    # 3. 两侧贴脸内扣鬓发（沿下颌角紧贴颊侧与颈侧收尾，仰卧时不会在喉前翘出尖角）
    for sgn in (1.0, -1.0):
        cheek_pts = [
            (cx + sgn * rx * 0.96, cy - ry * 0.04, cz + rz * 0.28),
            (cx + sgn * rx * 1.12, cy - ry * 0.12, cz - rz * 0.14),
            (cx + sgn * rx * 1.06, cy - ry * 0.24, neck_z + 0.02),
            (cx + sgn * rx * 0.86, cy - ry * 0.32, 1.805),
            (cx + sgn * rx * 0.68, cy - ry * 0.36, 1.792),
        ]
        _add_loft_strand(
            bm, cheek_pts,
            lambda s: 0.022 * (0.65 + 0.40 * math.sin(s * math.pi * 0.8)) * (1.0 - 0.90 * (_smoothstep(0.58, 1.0, s) ** 1.2)),
            lambda s: 0.019 * (0.65 + 0.35 * math.sin(s * math.pi * 0.8)) * (1.0 - 0.90 * (_smoothstep(0.58, 1.0, s) ** 1.2)),
            steps=24, rings=10,
        )


def _hair_D2_long_bob(bm, info):
    """方案 D2（定稿默认）：加长版蓬松波波头 — 保留 D 的圆润发冠与贴颌内扣侧鬓，上段圆蓬衔接肩上，下段收为 3 缕干净的粗尖梢（起端半径 0.037–0.044m、均匀收尖、最细 >=0.0105m、长度依次错开 6–7cm、间距 0.045–0.05m，彻底消除毛刺细丝）。"""
    cx, cy, cz = info["center"]
    rx, ry, rz = info["radii"]
    neck_z = info["neck_z"]

    # 1. 保留 D 的空气感蓬松圆润波波头发冠
    (cap_cx, cap_cy, cap_cz), (cap_rx, cap_ry, cap_rz) = _add_female_crown_shell(
        bm, info, cap_scale=(1.22, 1.24, 1.14), shift_yz=(0.11, 0.04), lobe_k=0.35, top_rip_k=0.35, back_puff=0.18, bot_lift=-0.22
    )

    # 2. 上段饱满波波头主体（平滑覆盖后脑到肩线上方 z≈1.68m，与下段 3 缕粗尖梢无缝过渡，不留碎尖）
    z_top = cap_cz + cap_rz * 0.22
    z_body_end = 1.675
    bob_upper = [
        # (x_top, x_mid, x_end, y_bulge, rx_w, ry_t)
        ( 0.000,  0.000,  0.000, 0.068, 0.088, 0.044),
        ( 0.070,  0.094,  0.078, 0.058, 0.068, 0.040),
        (-0.070, -0.094, -0.078, 0.058, 0.068, 0.040),
        ( 0.114,  0.142,  0.114, 0.036, 0.046, 0.034),
        (-0.114, -0.142, -0.114, 0.036, 0.046, 0.034),
    ]
    for xt, xm, xe, yb, rx_w, ry_t in bob_upper:
        n_ctrl = 14
        pts = []
        for i in range(n_ctrl):
            s = i / float(n_ctrl - 1)
            z = z_top + (z_body_end - z_top) * s
            x_arc = xt * (1.0 - s) + xe * s + (xm - 0.5 * (xt + xe)) * math.sin(s * math.pi)
            y_start = cap_cy + cap_ry * (0.76 - 0.24 * abs(xt) / 0.12)
            c_bulge = yb * math.sin(s * math.pi * 0.90)
            c_tuck = -0.042 * (_smoothstep(0.62, 1.0, s) ** 1.6)
            pts.append((cx + x_arc, y_start + c_bulge + c_tuck, z))

        _add_loft_strand(
            bm, pts,
            lambda s, r0=rx_w: r0 * (_smoothstep(0.0, 0.06, s) * 0.65 + 0.35) * (0.88 + 0.20 * math.sin(s * math.pi * 0.85)) * (1.0 - 0.48 * (_smoothstep(0.75, 1.0, s) ** 1.4)),
            lambda s, r0=ry_t: r0 * (_smoothstep(0.0, 0.06, s) * 0.65 + 0.35) * (0.88 + 0.22 * math.sin(s * math.pi * 0.85)) * (1.0 - 0.52 * (_smoothstep(0.75, 1.0, s) ** 1.4)),
            steps=26, rings=14,
        )

    # 3. 3 缕收拢并合的粗尖梢（彻底消除躺姿横向爪刺）：
    #    - 3 缕在 Y 向紧密贴合（外扩角大幅收小，主/中/外 y_tip 仅 0.118 / 0.146 / 0.152），上中段连成一片丰润饱满的整片发块
    #    - 采用饱满凸弧收尖（1 - u^1.55），起端半径 0.042–0.048m，末端收至 r=0.014m 圆润粗尖
    #    - 躺姿顺着地面铺成连片柔顺发块，末端仅呈 1–2 个干净的粗尖；坐姿保留利落内扣层次
    taper_locks = [
        # (x_start, x_end, z_start, z_end, y_start, y_mid, y_tip, r_start)
        # 1) 中间最长主缕：垂至肩胛下 z=1.45，轻柔内收
        ( 0.000,  0.000, 1.74, 1.45, 0.125, 0.142, 0.118, 0.048),
        # 2) 并合副缕：短 5.5cm（z=1.505），上中段与主缕紧贴连片，仅在最末 4–5cm 分出柔和第 2 个粗尖
        ( 0.046,  0.052, 1.76, 1.505, 0.132, 0.156, 0.146, 0.045),
        # 3) 外侧顺弧包边缕：再短 6.5cm（z=1.57），末端微向内回抱副缕，填满外弧间隙、不翘出第 3 根刺
        (-0.046, -0.052, 1.78, 1.57, 0.136, 0.164, 0.152, 0.042),
    ]
    r_tip_min = 0.0140  # 饱满粗尖（>=0.014m），绝不出现细刺/针状毛刺
    for x0, x1, zs, ze, ys, ym, yt, r0 in taper_locks:
        ctrl = [
            (cx + x0 * 0.80, ys - 0.032, zs + 0.07),
            (cx + x0,        ys,         zs),
            (cx + 0.5 * (x0 + x1), ym,   zs + 0.52 * (ze - zs)),
            (cx + x1,        yt,         ze),
        ]

        def _r_lock(s, r_hi=r0, r_lo=r_tip_min):
            if s <= 0.18:
                return r_hi
            u = (s - 0.18) / 0.82
            # 凸弧收细：中段饱满连片，末段圆滑收尖
            return max(r_lo, r_lo + (r_hi - r_lo) * (1.0 - (u ** 1.55)))

        _add_loft_strand(
            bm, ctrl,
            lambda s, r_hi=r0: _r_lock(s, r_hi, r_tip_min),
            lambda s, r_hi=r0: _r_lock(s, r_hi * 0.92, r_tip_min),
            steps=32, rings=16,
        )
        p_end = Vector(ctrl[-1])
        tan_end = (Vector(ctrl[-1]) - Vector(ctrl[-2])).normalized()
        _add_ellipsoid(
            bm,
            p_end + tan_end * 0.008,
            (r_tip_min, r_tip_min, r_tip_min * 1.35),
            rot_euler=(math.atan2(tan_end.y, -tan_end.z), 0.0, 0.0),
            u_seg=16, v_seg=12,
        )

    # 4. 保留 D 的贴脸内扣侧鬓（沿下颌角紧贴颊侧与颈侧收尾，仰卧时不翘喉前尖角，最细处保持平滑圆润）
    for sgn in (1.0, -1.0):
        cheek_pts = [
            (cx + sgn * rx * 0.96, cy - ry * 0.04, cz + rz * 0.28),
            (cx + sgn * rx * 1.12, cy - ry * 0.12, cz - rz * 0.14),
            (cx + sgn * rx * 1.06, cy - ry * 0.24, neck_z + 0.02),
            (cx + sgn * rx * 0.86, cy - ry * 0.32, 1.805),
            (cx + sgn * rx * 0.68, cy - ry * 0.36, 1.792),
        ]
        _add_loft_strand(
            bm, cheek_pts,
            lambda s: max(0.010, 0.022 * (0.65 + 0.40 * math.sin(s * math.pi * 0.8)) * (1.0 - 0.55 * _smoothstep(0.58, 1.0, s))),
            lambda s: max(0.010, 0.019 * (0.65 + 0.35 * math.sin(s * math.pi * 0.8)) * (1.0 - 0.55 * _smoothstep(0.58, 1.0, s))),
            steps=24, rings=10,
        )


def _hair_E_updo(bm, info):
    """方案 E：古典高盘发 — 后颈干净盘起露修长脖颈，头顶高高堆起饱满大圆髻，耳后垂下两缕纤细飘逸长发到胸。"""
    cx, cy, cz = info["center"]
    rx, ry, rz = info["radii"]
    neck_z = info["neck_z"]

    # 1. 典雅盘发发冠（后脑收束干净、露出修长优美后颈，额顶微蓬饱满）
    (cap_cx, cap_cy, cap_cz), (cap_rx, cap_ry, cap_rz) = _add_female_crown_shell(
        bm, info, cap_scale=(1.15, 1.16, 1.11), shift_yz=(0.06, 0.04), lobe_k=0.22, top_rip_k=0.25, back_puff=0.06, bot_lift=0.18
    )

    # 2. 头顶高耸古典圆髻（饱满收腰髻座 + 硕大圆润高圆髻主体，明显高出头顶一截，侧面/正面皆极有辨识度！）
    base_c = Vector((cx, cap_cy + ry * 0.26, cap_cz + cap_rz * 0.94))
    bun_c = Vector((cx, cap_cy + ry * 0.34, cap_cz + cap_rz * 1.40))
    # 柔美收腰髻座（让高圆髻和头顶之间形成优雅内收弧线，绝不像光头长了个包！）
    _add_loft_strand(
        bm,
        [base_c - Vector((0.0, 0.0, 0.045)), base_c, bun_c],
        lambda s: 0.066 * (1.0 - 0.28 * math.sin(s * math.pi)),
        lambda s: 0.064 * (1.0 - 0.28 * math.sin(s * math.pi)),
        steps=14, rings=14,
    )
    # 主高圆髻（饱满大气的古典云髻轮廓，顶部达 z≈2.28m）
    _add_ellipsoid(bm, bun_c, (0.088, 0.092, 0.078), rot_euler=(-0.18, 0.0, 0.0), u_seg=36, v_seg=24)
    # 髻后下侧一圈低云卷衬垫，增加古典仕女发髻立体感
    _add_ellipsoid(bm, base_c + Vector((0.0, 0.052, -0.008)), (0.076, 0.056, 0.042), rot_euler=(0.35, 0.0, 0.0), u_seg=28, v_seg=18)

    # 3. 耳后垂下两缕纤细修长飘逸长发到胸（从耳后绕过颈侧，双缕一前一后带柔和 S 波垂到胸前外侧，侧面剪影清晰分缕！）
    for sgn, z_end, y_mid, y_tip, x_spread, phase in (
        ( 1.0, 1.46, -0.210, -0.285, 0.152, 0.2),
        (-1.0, 1.53, -0.178, -0.252, 0.138, 2.0),
    ):
        n_ctrl = 22
        z_start = cz - rz * 0.10
        pts = []
        for i in range(n_ctrl):
            s = i / float(n_ctrl - 1)
            z = z_start + (z_end - z_start) * s
            # 从耳后垂出后柔和向前弧摆，清晰越过锁骨与胸前轮廓，双缕间距拉开呈柔美发缕剪影
            w1 = _smoothstep(0.10, 0.52, s)
            w2 = _smoothstep(0.48, 1.00, s)
            y_curve = (cy + 0.008) * (1.0 - w1) + y_mid * (w1 * (1.0 - w2)) + y_tip * w2
            y_curve += 0.022 * math.sin(s * math.pi * 2.5 + phase) * _smoothstep(0.18, 0.92, s)
            x_curve = sgn * (rx * 0.96 * (1.0 - _smoothstep(0.0, 0.35, s)) + x_spread * _smoothstep(0.0, 0.35, s))
            x_curve += sgn * 0.014 * math.sin(s * math.pi * 1.9 + phase)
            pts.append((cx + x_curve, y_curve, z))

        _add_loft_strand(
            bm, pts,
            lambda s: 0.014 * (_smoothstep(0.0, 0.08, s) * 0.65 + 0.35) * (0.95 + 0.12 * math.sin(s * math.pi)) * (1.0 - 0.88 * (_smoothstep(0.66, 1.0, s) ** 1.2)),
            lambda s: 0.011 * (_smoothstep(0.0, 0.08, s) * 0.65 + 0.35) * (0.95 + 0.12 * math.sin(s * math.pi)) * (1.0 - 0.88 * (_smoothstep(0.66, 1.0, s) ** 1.2)),
            steps=38, rings=12,
        )


def build_female_hair(rig, mat, body, info, style="D2"):
    """按 --hair <A|B|C|D|D2|E>（默认 D2 加长版蓬松波波头）构建对应女方发型网格并绑定平滑脊柱骨骼权重。"""
    bm = bmesh.new()
    style_key = (style or "D2").strip().upper()
    builders = {
        "A": _hair_A_wavy,
        "B": _hair_B_halfup_straight,
        "C": _hair_C_braid,
        "D": _hair_D_bob,
        "D2": _hair_D2_long_bob,
        "E": _hair_E_updo,
    }
    if style_key not in builders:
        raise ValueError(f"Unknown --hair style '{style}'. Expected one of: {', '.join(builders.keys())}")
    builders[style_key](bm, info)

    # 统一平滑脊柱骨骼权重：头冠/发髻 100% head，颈背宽带平滑过渡至 spine_03 -> spine_02 -> spine_01
    neck_z = info["neck_z"]
    shoulder_z = info["shoulder_z"]
    rz = info["radii"][2]
    z_head = neck_z + rz * 0.65
    z_neck_lo = neck_z - rz * 0.60
    z_s3 = shoulder_z + 0.16
    z_s2 = shoulder_z - 0.12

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

    raw_hair = (ARGS[ARGS.index("--hair") + 1] if "--hair" in ARGS else "D2").strip().upper()
    is_male_hair = raw_hair.startswith("M")
    female_style = "D2" if is_male_hair else raw_hair
    male_style = raw_hair if is_male_hair else (ARGS[ARGS.index("--male-hair") + 1].strip().upper() if "--male-hair" in ARGS else "M1")

    f_info = measure_head(female, f_rig)
    m_info = measure_head(male, m_rig)
    f_hair = build_female_hair(f_rig, mat_f, female, f_info, style=female_style)
    m_hair = build_male_hair(m_rig, mat_m, male, m_info, style=male_style)

    cam = setup_camera(scene)
    setup_render(scene)

    for ob in (female, male, f_hair, m_hair):
        ob.location = (0.0, 0.0, 0.0)

    if "--save" in ARGS:
        path = ARGS[ARGS.index("--save") + 1]
        bpy.ops.wm.save_as_mainfile(filepath=path)
        print("SAVED", path)

    if "--head-preview" in ARGS:
        path = ARGS[ARGS.index("--head-preview") + 1]
        if is_male_hair:
            female.hide_render = True
            f_hair.hide_render = True
            m_rig.rotation_mode = "XYZ"
            m_rig.rotation_euler = Euler((0.0, 0.0, math.radians(90.0)), "XYZ")
            bpy.context.view_layer.update()
            scene.render.resolution_x = 512
            scene.render.resolution_y = 512
            cam.data.ortho_scale = 1.05
            cam.location = (0.0, -4.0, m_info["center"][2] - 0.14)
            cam.rotation_euler = (math.pi / 2.0, 0.0, 0.0)
        else:
            male.hide_render = True
            m_hair.hide_render = True
            f_rig.rotation_mode = "XYZ"
            f_rig.rotation_euler = Euler((0.0, 0.0, math.radians(90.0)), "XYZ")
            bpy.context.view_layer.update()
            scene.render.resolution_x = 512
            scene.render.resolution_y = 512
            cam.data.ortho_scale = 1.50
            cam.location = (0.0, -4.0, 1.62)
            cam.rotation_euler = (math.pi / 2.0, 0.0, 0.0)
        scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        print("HEAD_PREVIEW", raw_hair, path)

    if "--render" in ARGS:
        path = ARGS[ARGS.index("--render") + 1]
        scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        print("RENDERED", path)


main()
