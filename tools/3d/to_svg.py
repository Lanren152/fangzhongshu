"""将 Blender 渲染的 2048x1536 红女蓝男纯色剪影 PNG 通过 potrace 转为带渐变的 1024x768 SVG（及可选 PNG 预览）。

规则：
  1. 2048x1536 黑白掩膜直接喂给 potrace，不降采样。
  2. 男方（后层）掩膜只在红蓝交界处向红方内部膨胀 2 像素（欧氏半径 2px），外轮廓 1 像素不动。
  3. 合成 SVG viewBox="0 0 1024 768"（路径坐标直接烘焙到 1024x768 用户空间，避免嵌套 transform 影响 gradientUnits）。
  4. 女方渐变 #fff5a4 -> #f4c887，男方渐变 #2b224c -> #6e4c53 -> #9a7164；
     gradientUnits="userSpaceOnUse"，渐变方向按各自包围盒长轴。

用法（用 Blender 内置 Python 即可，仅依赖 numpy + 标准库）：
  D:/rain/tools/blender/blender-4.5.10-windows-x64/4.5/python/bin/python.exe to_svg.py \
    --in out/yuanbo.png --out out/yuanbo.svg --preview out/yuanbo_preview.png
"""
import argparse
import os
import re
import shutil
import struct
import subprocess
import tempfile
import xml.etree.ElementTree as ET
import zlib
import numpy as np

DEFAULT_POTRACE = "D:/rain/tools/potrace/potrace-1.16.win64/potrace.exe"
DEFAULT_EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"

OUT_W = 1024.0
OUT_H = 768.0


# ---------- 纯 Python + numpy PNG 读取（支持 8-bit RGB/RGBA，零外部依赖） ----------

def _paeth(a, b, c):
    p = a + b - c
    pa = np.abs(p - a)
    pb = np.abs(p - b)
    pc = np.abs(p - c)
    return np.where((pa <= pb) & (pa <= pc), a, np.where(pb <= pc, b, c))


def read_png_rgb(path):
    """读取 8-bit RGB 或 RGBA PNG，返回 uint8 数组 (H, W, 3)。"""
    with open(path, "rb") as f:
        data = f.read()
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError(f"Not a PNG file: {path}")
    pos = 8
    idat = []
    width = height = bit_depth = color_type = None
    while pos < len(data):
        length, ctype = struct.unpack(">I4s", data[pos:pos + 8])
        chunk = data[pos + 8:pos + 8 + length]
        pos += 12 + length
        if ctype == b"IHDR":
            width, height, bit_depth, color_type, comp, filt, interlace = struct.unpack(">IIBBBBB", chunk)
            if bit_depth != 8 or color_type not in (2, 6) or interlace != 0:
                raise ValueError(f"Unsupported PNG format: depth={bit_depth}, type={color_type}, interlace={interlace}")
        elif ctype == b"IDAT":
            idat.append(chunk)
        elif ctype == b"IEND":
            break
    bpp = 3 if color_type == 2 else 4
    raw = zlib.decompress(b"".join(idat))
    stride = width * bpp
    buf = np.frombuffer(raw, dtype=np.uint8).reshape(height, stride + 1)
    filters = buf[:, 0]
    rows = buf[:, 1:].astype(np.int32)
    out = np.zeros((height, stride), dtype=np.int32)

    for y in range(height):
        ftype = int(filters[y])
        row = rows[y]
        prev = out[y - 1] if y > 0 else np.zeros(stride, dtype=np.int32)
        if ftype == 0:
            recon = row
        elif ftype == 1:  # Sub
            recon = row.copy()
            for i in range(bpp, stride):
                recon[i] = (recon[i] + recon[i - bpp]) & 0xFF
        elif ftype == 2:  # Up
            recon = (row + prev) & 0xFF
        elif ftype == 3:  # Average
            recon = row.copy()
            for i in range(stride):
                a = recon[i - bpp] if i >= bpp else 0
                recon[i] = (recon[i] + ((a + prev[i]) >> 1)) & 0xFF
        elif ftype == 4:  # Paeth
            recon = row.copy()
            for i in range(stride):
                a = recon[i - bpp] if i >= bpp else 0
                b = prev[i]
                c = prev[i - bpp] if i >= bpp else 0
                p = a + b - c
                pa = abs(p - a)
                pb = abs(p - b)
                pc = abs(p - c)
                pr = a if (pa <= pb and pa <= pc) else (b if pb <= pc else c)
                recon[i] = (recon[i] + pr) & 0xFF
        else:
            raise ValueError(f"Unknown PNG filter type {ftype}")
        out[y] = recon

    img = out.astype(np.uint8).reshape(height, width, bpp)
    return img[:, :, :3]


# ---------- 掩膜分离与 2px 交界膨胀 ----------

def binary_dilate_disk(mask, radius=2):
    """欧氏圆盘膨胀（dx^2 + dy^2 <= radius^2），纯 numpy 向量化实现。"""
    h, w = mask.shape
    padded = np.pad(mask, radius, mode="constant", constant_values=False)
    acc = np.zeros_like(mask, dtype=bool)
    r2 = radius * radius
    for dy in range(-radius, radius + 1):
        for dx in range(-radius, radius + 1):
            if dx * dx + dy * dy <= r2:
                y0 = radius + dy
                x0 = radius + dx
                acc |= padded[y0:y0 + h, x0:x0 + w]
    return acc


def fill_enclosed_holes(mask, allowed_bg, max_hole_area=600):
    """从掩膜外围边界出发做 4-连通扫描线洪水填充，仅将面积 <= max_hole_area 的封闭背景孔洞补入该颜色掩膜。
    这样可以自动消除穿模/接缝产生的闭合小白洞，同时保留大块合理的肢体负空间（如双腿缝、撑臂窗、头发与后背缝）。"""
    ys, xs = np.where(mask)
    if len(xs) == 0 or max_hole_area <= 0:
        return mask, 0
    h_full, w_full = mask.shape
    y0 = max(0, int(ys.min()) - 1)
    y1 = min(h_full, int(ys.max()) + 2)
    x0 = max(0, int(xs.min()) - 1)
    x1 = min(w_full, int(xs.max()) + 2)

    sub_pass = np.ones((y1 - y0 + 2, x1 - x0 + 2), dtype=bool)
    sub_pass[1:-1, 1:-1] = ~mask[y0:y1, x0:x1]
    sh, sw = sub_pass.shape

    padded = np.zeros((sh, sw + 2), dtype=np.uint8)
    padded[:, 1:-1] = sub_pass.view(np.uint8)
    diff = padded[:, 1:].astype(np.int8) - padded[:, :-1].astype(np.int8)
    ys_s, xs_s = np.where(diff == 1)
    _, xs_e = np.where(diff == -1)

    n_runs = len(ys_s)
    if n_runs == 0:
        return mask, 0

    row_starts = np.searchsorted(ys_s, np.arange(sh), side="left").tolist()
    row_ends = np.searchsorted(ys_s, np.arange(sh), side="right").tolist()
    ys_l = ys_s.tolist()
    xs_l = xs_s.tolist()
    xe_l = xs_e.tolist()

    # 1) 标记从外框出发的外部连通分量
    vis = [False] * n_runs
    stack = []
    for r in range(row_starts[0], row_ends[0]):
        vis[r] = True
        stack.append(r)

    def _expand(seed_list):
        comp = []
        st = list(seed_list)
        while st:
            r = st.pop()
            comp.append(r)
            y = ys_l[r]
            s0 = xs_l[r]
            e0 = xe_l[r]
            if y > 0:
                for nr in range(row_starts[y - 1], row_ends[y - 1]):
                    if xe_l[nr] <= s0:
                        continue
                    if xs_l[nr] >= e0:
                        break
                    if not vis[nr]:
                        vis[nr] = True
                        st.append(nr)
            if y + 1 < sh:
                for nr in range(row_starts[y + 1], row_ends[y + 1]):
                    if xe_l[nr] <= s0:
                        continue
                    if xs_l[nr] >= e0:
                        break
                    if not vis[nr]:
                        vis[nr] = True
                        st.append(nr)
        return comp

    _expand(stack)

    # 2) 遍历所有未访问的封闭孔洞连通分量，仅填充 bg 像素面积 <= max_hole_area 的孔洞
    allowed_sub = allowed_bg[y0:y1, x0:x1]
    fill_sub = np.zeros((y1 - y0, x1 - x0), dtype=bool)
    filled_px = 0
    for r in range(n_runs):
        if vis[r]:
            continue
        vis[r] = True
        comp = _expand([r])
        # 计算该封闭区域内属于白色背景的像素数
        comp_bg = 0
        for cr in comp:
            ry = ys_l[cr] - 1
            rs = xs_l[cr] - 1
            re_ = xe_l[cr] - 1
            if 0 <= ry < (y1 - y0):
                comp_bg += int(allowed_sub[ry, rs:re_].sum())
        if 0 < comp_bg <= max_hole_area:
            for cr in comp:
                ry = ys_l[cr] - 1
                rs = xs_l[cr] - 1
                re_ = xe_l[cr] - 1
                if 0 <= ry < (y1 - y0):
                    fill_sub[ry, rs:re_] |= allowed_sub[ry, rs:re_]
            filled_px += comp_bg

    if filled_px == 0:
        return mask, 0
    out = mask.copy()
    out[y0:y1, x0:x1] |= fill_sub
    return out, filled_px


def extract_masks(rgb, trap_radius=2, max_hole_area=600):
    """分离女方（红）与男方（蓝）掩膜，填充各自小面积封闭白洞，并对男方仅在红蓝交界处膨胀 trap_radius 像素。"""
    r = rgb[:, :, 0].astype(np.int16)
    g = rgb[:, :, 1].astype(np.int16)
    b = rgb[:, :, 2].astype(np.int16)

    # 非白前景：纯白背景 g≈255，红/蓝主体 g≈0
    fg = g < 128
    female_raw = fg & (r >= b)
    male_raw = fg & (b > r)
    bg_raw = ~(female_raw | male_raw)

    # 矢量化前对每种颜色掩膜做边缘洪水填充，仅补小面积闭合白洞（不误伤大块肢体负空间，绝不覆盖另一人物）
    female, f_hole_px = fill_enclosed_holes(female_raw, bg_raw, max_hole_area=max_hole_area)
    male_orig, m_hole_px = fill_enclosed_holes(male_raw, bg_raw & (~female), max_hole_area=max_hole_area)

    # 男方仅在红蓝交界向女方区域内部膨胀 2px，接触白底的外轮廓完全不变
    male_dilated = binary_dilate_disk(male_orig, radius=trap_radius)
    trap_band = male_dilated & female
    male_trapped = male_orig | trap_band

    return female, male_orig, male_trapped, int(trap_band.sum()), (f_hole_px, m_hole_px)


# ---------- potrace 调用与路径坐标烘焙 ----------

def write_pbm(mask, path):
    """将 bool 掩膜（True=黑/前景）写为二进制 P4 PBM（不降采样）。"""
    h, w = mask.shape
    packed = np.packbits(mask.astype(np.uint8), axis=1)
    with open(path, "wb") as f:
        f.write(f"P4\n{w} {h}\n".encode("ascii"))
        f.write(packed.tobytes())


def bake_svg_path(d, tx, ty, sx, sy):
    """把 potrace 输出的 SVG path d（含 M/L/C/m/l/c/z）通过仿射 (x*sx+tx, y*sy+ty) 烘焙到目标坐标系。"""
    tokens = re.findall(r"[A-Za-z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?", d)
    out = []
    i = 0
    cmd = None
    n = len(tokens)

    def fmt(v):
        s = f"{v:.2f}"
        if "." in s:
            s = s.rstrip("0").rstrip(".")
        return "0" if s == "-0" else s

    while i < n:
        tok = tokens[i]
        if tok.isalpha():
            cmd = tok
            i += 1
            if cmd in ("z", "Z"):
                out.append(cmd)
                continue
            out.append(cmd)
        else:
            # 重复同命令的后续坐标对
            if cmd == "M":
                cmd = "L"
            elif cmd == "m":
                cmd = "l"

        if cmd in ("M", "L", "T"):
            x, y = float(tokens[i]), float(tokens[i + 1])
            i += 2
            out.append(f"{fmt(x * sx + tx)},{fmt(y * sy + ty)}")
        elif cmd in ("m", "l", "t"):
            dx, dy = float(tokens[i]), float(tokens[i + 1])
            i += 2
            out.append(f"{fmt(dx * sx)},{fmt(dy * sy)}")
        elif cmd == "C":
            pts = []
            for _ in range(3):
                x, y = float(tokens[i]), float(tokens[i + 1])
                i += 2
                pts.append(f"{fmt(x * sx + tx)},{fmt(y * sy + ty)}")
            out.append(" ".join(pts))
        elif cmd == "c":
            pts = []
            for _ in range(3):
                dx, dy = float(tokens[i]), float(tokens[i + 1])
                i += 2
                pts.append(f"{fmt(dx * sx)},{fmt(dy * sy)}")
            out.append(" ".join(pts))
        elif cmd == "H":
            x = float(tokens[i]); i += 1
            out.append(fmt(x * sx + tx))
        elif cmd == "h":
            dx = float(tokens[i]); i += 1
            out.append(fmt(dx * sx))
        elif cmd == "V":
            y = float(tokens[i]); i += 1
            out.append(fmt(y * sy + ty))
        elif cmd == "v":
            dy = float(tokens[i]); i += 1
            out.append(fmt(dy * sy))
        else:
            raise ValueError(f"Unsupported SVG path command from potrace: {cmd}")
    return " ".join(out)


def trace_mask_to_paths(mask, potrace_exe, out_w=OUT_W, out_h=OUT_H, turdsize=8, alphamax=1.0, opttolerance=0.2):
    """将全分辨率掩膜喂给 potrace，并把路径烘焙到 out_w x out_h 坐标系下返回 path d 列表。"""
    h, w = mask.shape
    scale_x = out_w / float(w)
    scale_y = out_h / float(h)

    with tempfile.TemporaryDirectory() as tmp:
        pbm_path = os.path.join(tmp, "mask.pbm")
        svg_path = os.path.join(tmp, "mask.svg")
        write_pbm(mask, pbm_path)
        cmd = [
            potrace_exe,
            pbm_path,
            "-s",
            "-o", svg_path,
            "-t", str(turdsize),
            "-a", str(alphamax),
            "-O", str(opttolerance),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        if res.returncode != 0:
            raise RuntimeError(f"potrace failed ({res.returncode}): {res.stderr}")

        tree = ET.parse(svg_path)
        root = tree.getroot()
        ns = {"svg": "http://www.w3.org/2000/svg"}
        g = root.find("svg:g", ns)
        if g is None:
            return []

        # 解析 potrace 的 translate(tx, ty) scale(sx, sy)
        tf = g.attrib.get("transform", "")
        m_tr = re.search(r"translate\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\)", tf)
        m_sc = re.search(r"scale\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\)", tf)
        pt_tx = float(m_tr.group(1)) if m_tr else 0.0
        pt_ty = float(m_tr.group(2)) if m_tr else float(h)
        pt_sx = float(m_sc.group(1)) if m_sc else 0.1
        pt_sy = float(m_sc.group(2)) if m_sc else -0.1

        # 合并 potrace transform 与 (w,h) -> (out_w, out_h) 缩放
        tx = pt_tx * scale_x
        ty = pt_ty * scale_y
        sx = pt_sx * scale_x
        sy = pt_sy * scale_y

        paths = []
        for p in g.findall("svg:path", ns):
            d = p.attrib.get("d", "").strip()
            if d:
                paths.append(bake_svg_path(d, tx, ty, sx, sy))
        return paths


# ---------- 包围盒长轴渐变与 SVG 合成 ----------

def mask_long_axis_gradient(mask, out_w=OUT_W, out_h=OUT_H):
    """按掩膜在 out_w x out_h 下的包围盒长轴计算 linearGradient 端点 (x1, y1, x2, y2)。"""
    h, w = mask.shape
    ys, xs = np.where(mask)
    if len(xs) == 0:
        return (0.0, 0.0, out_w, 0.0), (0.0, 0.0, 0.0, 0.0)
    sx = out_w / float(w)
    sy = out_h / float(h)
    x0 = float(xs.min()) * sx
    x1 = float(xs.max() + 1) * sx
    y0 = float(ys.min()) * sy
    y1 = float(ys.max() + 1) * sy
    bw = x1 - x0
    bh = y1 - y0
    cx = 0.5 * (x0 + x1)
    cy = 0.5 * (y0 + y1)
    if bw >= bh:
        return (x0, cy, x1, cy), (x0, y0, x1, y1)
    else:
        return (cx, y0, cx, y1), (x0, y0, x1, y1)


def build_svg(male_paths, female_paths, male_grad_pts, female_grad_pts, out_w=OUT_W, out_h=OUT_H):
    mx1, my1, mx2, my2 = male_grad_pts
    fx1, fy1, fx2, fy2 = female_grad_pts

    lines = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {int(out_w)} {int(out_h)}" width="{int(out_w)}" height="{int(out_h)}">',
        "  <defs>",
        f'    <linearGradient id="grad-male" gradientUnits="userSpaceOnUse" x1="{mx1:.2f}" y1="{my1:.2f}" x2="{mx2:.2f}" y2="{my2:.2f}">',
        '      <stop offset="0%" stop-color="#2b224c"/>',
        '      <stop offset="50%" stop-color="#6e4c53"/>',
        '      <stop offset="100%" stop-color="#9a7164"/>',
        "    </linearGradient>",
        f'    <linearGradient id="grad-female" gradientUnits="userSpaceOnUse" x1="{fx1:.2f}" y1="{fy1:.2f}" x2="{fx2:.2f}" y2="{fy2:.2f}">',
        '      <stop offset="0%" stop-color="#fff5a4"/>',
        '      <stop offset="100%" stop-color="#f4c887"/>',
        "    </linearGradient>",
        "  </defs>",
        f'  <rect width="{int(out_w)}" height="{int(out_h)}" fill="#ffffff"/>',
        '  <g id="male" fill="url(#grad-male)" fill-rule="evenodd" stroke="none">',
    ]
    for d in male_paths:
        lines.append(f'    <path d="{d}"/>')
    lines.append("  </g>")
    lines.append('  <g id="female" fill="url(#grad-female)" fill-rule="evenodd" stroke="none">')
    for d in female_paths:
        lines.append(f'    <path d="{d}"/>')
    lines.append("  </g>")
    lines.append("</svg>")
    return "\n".join(lines) + "\n"


def write_png_rgb(rgb, path):
    """将 uint8 (H, W, 3) 数组写为标准 8-bit RGB PNG（零外部依赖）。"""
    h, w, _ = rgb.shape
    raw_rows = b"".join(b"\x00" + rgb[y].tobytes() for y in range(h))

    def chunk(ctype, data):
        crc = zlib.crc32(ctype + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + ctype + data + struct.pack(">I", crc)

    ihdr = struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)
    idat = zlib.compress(raw_rows, level=6)
    with open(path, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", idat) + chunk(b"IEND", b""))


def render_svg_preview(svg_path, png_path, edge_exe=DEFAULT_EDGE, width=1024, height=768):
    """使用无头 Edge 将 SVG 渲染为精确 1024x768 PNG 预览（规避 Windows Edge 标题栏 93px 裁切），结束后清理临时目录。"""
    if not os.path.exists(edge_exe):
        raise FileNotFoundError(f"Edge executable not found: {edge_exe}")
    abs_svg = os.path.abspath(svg_path)
    abs_png = os.path.abspath(png_path)
    os.makedirs(os.path.dirname(abs_png) or ".", exist_ok=True)
    tmp_dir = tempfile.mkdtemp(prefix="edge_svg_preview_")
    try:
        html_path = os.path.join(tmp_dir, "view.html")
        raw_shot = os.path.join(tmp_dir, "raw.png")
        svg_text = open(abs_svg, encoding="utf-8").read()
        with open(html_path, "w", encoding="utf-8") as f:
            f.write(
                "<!doctype html><html><head><meta charset='utf-8'>"
                f"<style>html,body{{margin:0;padding:0;background:#fff;}}"
                f"svg{{display:block;width:{width}px;height:{height}px;}}</style></head><body>"
                + svg_text
                + "</body></html>"
            )
        url = "file:///" + html_path.replace("\\", "/")
        # Windows Edge --headless=new 会扣掉 ~93px 窗口非客户区高度，窗口加高 160px 后精确裁取顶部 width x height
        cmd = [
            edge_exe,
            "--headless=new",
            "--disable-gpu",
            "--no-first-run",
            "--no-default-browser-check",
            "--hide-scrollbars",
            "--force-device-scale-factor=1",
            f"--user-data-dir={tmp_dir}",
            f"--window-size={width},{height + 160}",
            f"--screenshot={raw_shot}",
            url,
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
        if res.returncode != 0 or not os.path.exists(raw_shot):
            raise RuntimeError(f"Edge screenshot failed ({res.returncode}): {res.stderr}")
        shot = read_png_rgb(raw_shot)
        cropped = shot[:height, :width, :]
        write_png_rgb(cropped, abs_png)
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


def convert_one(in_png, out_svg, preview_png=None, potrace_exe=DEFAULT_POTRACE, edge_exe=DEFAULT_EDGE, trap_radius=2, max_hole_area=600):
    rgb = read_png_rgb(in_png)
    h, w, _ = rgb.shape
    female, male_orig, male_trapped, trap_px, (f_hole_px, m_hole_px) = extract_masks(rgb, trap_radius=trap_radius, max_hole_area=max_hole_area)

    # 校验：男方对白底的外轮廓 0 像素变化
    bg = ~(female | male_orig)
    outer_leak = int((male_trapped & bg).sum())
    assert outer_leak == 0, f"Male trap leaked into background by {outer_leak} px!"

    male_paths = trace_mask_to_paths(male_trapped, potrace_exe)
    female_paths = trace_mask_to_paths(female, potrace_exe)

    # 渐变包围盒按原始可见掩膜计算长轴
    male_grad, male_bb = mask_long_axis_gradient(male_orig)
    female_grad, female_bb = mask_long_axis_gradient(female)

    svg_text = build_svg(male_paths, female_paths, male_grad, female_grad)
    os.makedirs(os.path.dirname(os.path.abspath(out_svg)), exist_ok=True)
    with open(out_svg, "w", encoding="utf-8") as f:
        f.write(svg_text)

    if preview_png:
        render_svg_preview(out_svg, preview_png, edge_exe=edge_exe)

    print(f"INPUT:   {in_png} ({w}x{h}, no downsampling)")
    print(f"MASKS:   female={int(female.sum())}px  male={int(male_orig.sum())}px  holes_filled=({f_hole_px},{m_hole_px})px  trap(+{trap_radius}px seam)={trap_px}px  outer_leak={outer_leak}px")
    print(f"PATHS:   male={len(male_paths)}  female={len(female_paths)}")
    print(f"GRAD M:  bbox=({male_bb[0]:.1f},{male_bb[1]:.1f})->({male_bb[2]:.1f},{male_bb[3]:.1f})  axis=({male_grad[0]:.1f},{male_grad[1]:.1f})->({male_grad[2]:.1f},{male_grad[3]:.1f})")
    print(f"GRAD F:  bbox=({female_bb[0]:.1f},{female_bb[1]:.1f})->({female_bb[2]:.1f},{female_bb[3]:.1f})  axis=({female_grad[0]:.1f},{female_grad[1]:.1f})->({female_grad[2]:.1f},{female_grad[3]:.1f})")
    print(f"SVG:     {out_svg} ({os.path.getsize(out_svg)} bytes)")
    if preview_png:
        print(f"PREVIEW: {preview_png} ({os.path.getsize(preview_png)} bytes)")


def main():
    ap = argparse.ArgumentParser(description="Convert 2048x1536 red/blue silhouette PNG to gradient 1024x768 SVG via potrace.")
    ap.add_argument("--in", dest="in_png", required=True, help="Input 2048x1536 PNG path")
    ap.add_argument("--out", dest="out_svg", required=True, help="Output 1024x768 SVG path")
    ap.add_argument("--preview", dest="preview_png", default=None, help="Optional PNG preview output path")
    ap.add_argument("--potrace", default=DEFAULT_POTRACE, help="Path to potrace.exe")
    ap.add_argument("--edge", default=DEFAULT_EDGE, help="Path to msedge.exe for preview rendering")
    ap.add_argument("--trap", type=int, default=2, help="Male seam dilation radius in px (default 2)")
    ap.add_argument("--max-hole-area", type=int, default=600, help="Max enclosed white-hole area in px to auto-fill per color (default 600)")
    args = ap.parse_args()
    convert_one(args.in_png, args.out_svg, args.preview_png, args.potrace, args.edge, args.trap, args.max_hole_area)


if __name__ == "__main__":
    main()
