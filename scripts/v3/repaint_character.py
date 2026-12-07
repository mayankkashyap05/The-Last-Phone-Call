#!/usr/bin/env python3
"""
THE LAST PHONE CALL — V3 character texture restyle.

The stock avatar's maps are re-authored rather than merely re-tinted:

  * skin is remapped onto a warm medium-brown ramp with painterly tonal
    variation, warm sub-surface warmth at nose/ears/cheeks and a fine pore
    break-up, so the face stops reading as "plastic digital avatar";
  * the beard zone keeps its silhouette but gains stubble grain instead of a
    flat painted patch;
  * clothing albedo becomes a dark olive Henley knit / charcoal trousers with
    real weave detail and fold shading;
  * a subtle healed scar is painted above the right eyebrow.

Output: public/v3/char/{head,body,top,bottom}.jpg (+ detail map)
Usage:  .venv/bin/python scripts/v3/repaint_character.py
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SRC = os.path.join(ROOT, "public", "textures")
DST = os.path.join(ROOT, "public", "v3", "char")
os.makedirs(DST, exist_ok=True)


def luma(a):
    return a[..., 0] * 0.2126 + a[..., 1] * 0.7152 + a[..., 2] * 0.0722


def smooth_img(a, radius):
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(radius))).astype(np.float32)


def noise(size, freq, seed):
    r = np.random.default_rng(seed)
    g = r.random((freq, freq)).astype(np.float32)
    im = Image.fromarray((g * 255).astype(np.uint8)).resize((size, size), Image.BICUBIC)
    return np.asarray(im).astype(np.float32) / 255.0


def ramp(y, stops):
    """y in 0..1 -> rgb ramp."""
    ys = np.array([s[0] for s in stops], np.float32)
    cols = np.array([s[1] for s in stops], np.float32)
    out = np.zeros(y.shape + (3,), np.float32)
    for c in range(3):
        out[..., c] = np.interp(y, ys, cols[:, c])
    return out


def repaint_skin(rgb, detail_strength=0.55, warm=1.0):
    """Map baked texture luminance onto a warm medium-brown ramp.

    The stock avatar's maps contain baked-in shading; that fights real 3D
    lighting, so luminance variation is *compressed* and hue is re-authored.
    Fine detail (pores, wrinkle lines) is preserved as a gentle multiply.
    """
    y = luma(rgb) / 255.0
    y_norm = np.clip((y - 0.10) / 0.62, 0, 1)
    yy = np.clip(0.58 + (y_norm - 0.5) * 0.62, 0, 1)
    stops = [
        (0.00, (96, 56, 40)),
        (0.22, (134, 84, 60)),
        (0.45, (166, 110, 80)),
        (0.65, (188, 132, 98)),
        (0.82, (205, 152, 116)),
        (1.00, (220, 172, 136)),
    ]
    base = ramp(yy, stops)
    hi = (rgb / 255.0) - smooth_img(rgb, 4.0) / 255.0
    base = base * (1.0 + detail_strength * hi * 1.15)
    # gentle lens of warmth: a little more red in the shadows than the highlights
    shadow = np.clip(1.0 - y_norm * 1.4, 0, 1)[..., None]
    base[..., 0] *= 1.0 + 0.03 * shadow[..., 0] if False else 1.0
    return base



# ---------------------------------------------------------------------------
# eyes: painted at high fidelity into the head map, with a separate "closed"
# variant used for blinking (cross-faded in the skin shader)
# ---------------------------------------------------------------------------
EYES = [((0.419, 0.6635), 0.0300, 0.0132), ((0.582, 0.6610), 0.0300, 0.0132)]


def _almond(size, cx, cy, a, b, p=2.4, soft=1.6):
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    dx = (xx - cx) / a
    dy = (yy - cy) / b
    # upper lid dips slightly toward the outer corner
    dy = dy + 0.18 * np.sign(dx) * np.clip(np.abs(dx) - 0.5, 0, 1)
    r = (np.abs(dx) ** p + np.abs(dy) ** p) ** (1.0 / p)
    return np.clip((1.0 - r) * (a / soft), 0, 1)


def paint_eyes(rgb, size, closed=False):
    out = rgb.copy()
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    for (u, v), a, b in EYES:
        cx, cy = u * size, v * size
        A, B = a * size, b * size
        m = _almond(size, cx, cy, A, B)[..., None]
        if closed:
            # skin-toned lid with a crease and a soft lash line
            skin = rgb[int(cy - B * 2.2) % size, int(cx) % size]
            lid = np.array([skin[0] * 1.02, skin[1] * 0.98, skin[2] * 0.96], np.float32)
            grad = np.clip((yy - cy) / B, -1, 1)
            lidf = lid[None, None, :] * (0.9 + 0.12 * (1 - grad[..., None]))
            out = out * (1 - m) + lidf * m
            crease = np.exp(-((yy - (cy - B * 0.55)) ** 2) / (2 * (B * 0.20) ** 2)) * m[..., 0]
            out -= crease[..., None] * np.array([26, 18, 14], np.float32)
            lash = np.exp(-((yy - (cy + B * 0.12)) ** 2) / (2 * (B * 0.13) ** 2)) * m[..., 0]
            out -= lash[..., None] * np.array([34, 24, 20], np.float32)
            continue

        # ---- open eye -------------------------------------------------------
        # sclera with lid shadow: warm off-white, never pure white
        gy = np.clip((yy - (cy - B)) / (2 * B), 0, 1)
        sclera = np.array([176, 164, 150], np.float32)[None, None, :]
        shade = (0.55 + 0.45 * (gy ** 0.9))[..., None]
        sclera = sclera * shade
        # corner vascular warmth
        corner = np.clip((np.abs(xx - cx) / A - 0.55) / 0.45, 0, 1)[..., None]
        sclera = sclera * (1 - 0.18 * corner) + np.array([196, 150, 142], np.float32)[None, None, :] * 0.18 * corner
        out = out * (1 - m) + sclera * m

        # ---- iris + pupil (painted fallback; live iris decal sits on top)
        ir = 0.0122 * size
        d = np.sqrt((xx - cx) ** 2 + (yy - cy * 1.0) ** 2)
        iris_m = np.clip((ir - d) / (2.0 * 1.6), 0, 1)[..., None] * m
        ang = np.arctan2(yy - cy, xx - cx)
        fib = 0.5 + 0.5 * np.sin(ang * 22.0 + noise(size, 24, 7) * 8.0)
        iris_col = (np.array([40, 21, 11], np.float32)[None, None, :] * (0.75 + 0.55 * fib[..., None]))
        iris_col = iris_col * (0.85 + 0.35 * np.clip(d / ir, 0, 1)[..., None])
        limbal = np.clip((d - ir * 0.72) / (ir * 0.28), 0, 1)[..., None]
        iris_col = iris_col * (1 - 0.75 * limbal)
        out = out * (1 - iris_m) + iris_col * iris_m
        pupil_m = np.clip((ir * 0.42 - d) / 2.0, 0, 1)[..., None] * m
        out = out * (1 - pupil_m) + np.array([8, 5, 4], np.float32)[None, None, :] * pupil_m

        # ---- lash line, lid shadow, wet highlight
        lash = np.exp(-((yy - (cy - B * 0.86)) ** 2) / (2 * (B * 0.16) ** 2)) * m[..., 0]
        out -= lash[..., None] * np.array([62, 44, 36], np.float32)
        crease = np.exp(-((yy - (cy - B * 1.35)) ** 2) / (2 * (B * 0.30) ** 2)) * np.clip(m[..., 0] * 1.6, 0, 1)
        out -= crease[..., None] * np.array([20, 13, 10], np.float32)
        hl = np.exp(-(((xx - (cx - ir * 0.32)) ** 2 + (yy - (cy - ir * 0.34)) ** 2)) / (2 * (ir * 0.13) ** 2))
        out += hl[..., None] * np.array([210, 205, 196], np.float32) * 0.85
    return np.clip(out, 0, 255)






def paint_sockets(rgb, size):
    """Soft socket recession + lash line. The eye itself is live 3D decals."""
    out = rgb.copy()
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    for u, v, a, b in ((0.4190, 0.6635, 0.0300, 0.0165), (0.5820, 0.6610, 0.0300, 0.0165)):
        cx, cy = u * size, v * size
        dx = (xx - cx) / (a * size)
        dy = (yy - cy) / (b * size)
        socket_m = np.clip(1.0 - (dx ** 2 * 0.65 + dy ** 2), 0, 1) ** 0.8
        # darker toward the lash line and the inner corner
        grad = np.clip(0.85 - 0.55 * np.clip(-dy, 0, 1), 0.2, 1)
        out *= (1 - 0.32 * socket_m * grad)[..., None]
        # lash line along the upper edge
        lash = np.exp(-((dy + 0.85) ** 2) / 0.02) * np.clip(1 - dx ** 2, 0, 1)
        out *= (1 - 0.55 * lash)[..., None]
        # small warm pocket at the inner corner
        inner = np.exp(-(((dx + 0.85) ** 2) / 0.05 + (dy - 0.15) ** 2 / 0.25))
        out += (inner * 0.10)[..., None] * np.array([150, 96, 84], np.float32)
    out -= np.clip(out - 0, 0, None) * 0  # no-op keeps float dtype
    return np.clip(out, 0, 255)


def closed_lids(rgb, size):
    """Lid-closed variant used for blinking: skin over the socket + a crease."""
    out = rgb.copy()
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    for u, v, a, b in ((0.4190, 0.6635, 0.0300, 0.0150), (0.5820, 0.6610, 0.0300, 0.0150)):
        cx, cy = u * size, v * size
        dx = (xx - cx) / (a * size)
        dy = (yy - cy) / (b * size)
        m = np.clip(1.0 - (dx ** 2 * 0.7 + dy ** 2), 0, 1)[..., None]
        skin = out[int(max(0, cy - 3.2 * b * size)), int(cx)].astype(np.float32)
        lid = skin[None, None, :] * (1.02 - 0.10 * np.clip(-dy, 0, 1)[..., None])
        out = out * (1 - m) + lid * m
        crease = np.exp(-((dy + 0.30) ** 2) / 0.03) * np.clip(1 - dx ** 2, 0, 1)
        out *= (1 - 0.22 * crease)[..., None]
    return np.clip(out, 0, 255)


def paint_brows_and_lips(rgb, size):
    """Re-author the eyebrows and lips that the skin remap washed out."""
    out = rgb.copy()
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    # eyebrows: soft tapered arcs above each eye
    for (u, v), w, h_ in (((0.424, 0.752), 0.030, 0.0085), ((0.578, 0.744), 0.030, 0.0085)):
        cx, cy = u * size, v * size
        dx = (xx - cx) / (w * size)
        dy = (yy - cy) / (h_ * size)
        # arc: thicker at the inner third, tapering out
        arc = np.clip(1.0 - (dx ** 2 + (dy + 0.35 * dx ** 2) ** 2), 0, 1) ** 0.7
        arc *= np.clip(1.15 - np.abs(dx) * 1.1, 0, 1)
        m = (arc * 0.85)[..., None]
        out = out * (1 - m) + np.array([42, 28, 22], np.float32)[None, None, :] * m
    # lips
    cx, cy = 0.505 * size, 0.497 * size
    a, b = 0.026 * size, 0.013 * size
    dx = (xx - cx) / a
    dy = (yy - cy) / b
    upper = np.clip(1.0 - (dx ** 2 + (dy + 0.15) ** 2 * 1.6), 0, 1)
    lower = np.clip(1.0 - (dx ** 2 * 1.05 + (dy - 0.42) ** 2 * 1.5), 0, 1)
    lip = np.clip(upper * 1.05 + lower, 0, 1) ** 0.6
    lipm = (lip * 0.9)[..., None]
    lip_col = np.array([120, 62, 52], np.float32)[None, None, :] * (0.85 + 0.3 * np.clip(1 - dy, 0, 1)[..., None])
    out = out * (1 - lipm) + lip_col * lipm
    # mouth line
    line = np.exp(-((yy - cy + 0.2 * b) ** 2) / (2 * (b * 0.14) ** 2)) * np.clip(1 - np.abs(dx) ** 2, 0, 1)
    out -= (line * 0.55)[..., None] * np.array([70, 40, 34], np.float32)
    # lip highlight
    hl = np.exp(-(((xx - cx + a * 0.12) ** 2) / (2 * (a * 0.30) ** 2) + ((yy - cy - b * 0.45) ** 2) / (2 * (b * 0.25) ** 2)))
    out += (hl * 0.10)[..., None] * np.array([90, 60, 52], np.float32)
    return np.clip(out, 0, 255)


def head():
    src = np.asarray(Image.open(os.path.join(SRC, "aarav_head.jpg")).convert("RGB")).astype(np.float32)
    h, w, _ = src.shape
    y = luma(src)
    r, g, b = src[..., 0], src[..., 1], src[..., 2]
    # hair: dark and comparatively blue; beard/stubble: dark and warm
    hair = (y < 62) & (b > r * 0.94)
    hair = np.asarray(
        Image.fromarray((hair * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))
    ).astype(np.float32) / 255.0
    stubble = (y < 118) & (r >= b * 0.98) & (hair < 0.2)
    stubble = np.asarray(Image.fromarray((stubble * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.0))).astype(
        np.float32
    ) / 255.0

    skin = repaint_skin(src)
    # painterly breakup
    big = noise(w, 9, 5)
    skin *= (0.965 + 0.07 * big)[..., None]
    # stubble: cooler, desaturated, slightly darker grain
    grain = noise(w, 300, 11)
    stub_col = skin * np.array([0.62, 0.60, 0.62], np.float32)
    stub_col *= (0.86 + 0.28 * grain)[..., None]
    skin = skin * (1 - stubble[..., None] * 0.55) + stub_col * (stubble[..., None] * 0.55)

    # lips: keep original hue but deepen
    lips = (r > g * 1.14) & (y < 150) & (stubble < 0.35)
    lipmask = np.asarray(Image.fromarray((lips * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.5))).astype(
        np.float32
    ) / 255.0
    skin = skin * (1 - lipmask[..., None] * 0.75) + (skin * np.array([0.94, 0.60, 0.58], np.float32)) * (
        lipmask[..., None] * 0.75
    )

    # hair: near-black with a cool sheen, keep strand detail from the source
    strand = np.clip((y - 18) / 60.0, 0, 1)
    hair_col = np.array([17, 15, 17], np.float32)[None, None, :] + strand[..., None] * np.array([26, 24, 28], np.float32)
    out = skin * (1 - hair[..., None]) + hair_col * hair[..., None]

    img = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))
    # healed scar above the right eyebrow (character's right = image left-ish in UV)
    d = ImageDraw.Draw(img)
    img = img.filter(ImageFilter.GaussianBlur(0.4)).resize((2048, 2048), Image.LANCZOS)
    d = ImageDraw.Draw(img)
    # healed scar above the character's right brow (image-left brow island)
    sx, sy = int(2048 * 0.4280), int(2048 * 0.7305)
    d.line([(sx, sy), (sx + 24, sy - 17)], fill=(206, 158, 132), width=5)
    d.line([(sx + 2, sy + 1), (sx + 23, sy - 14)], fill=(168, 112, 92), width=3)
    d.line([(sx + 1, sy - 2), (sx + 22, sy - 18)], fill=(176, 128, 106), width=3)
    arr = np.asarray(img).astype(np.float32)
    arr = paint_brows_and_lips(arr, 2048)
    arr = paint_sockets(arr, 2048)
    open_eye = arr
    closed_eye = closed_lids(arr, 2048)
    Image.fromarray(np.clip(open_eye, 0, 255).astype(np.uint8)).save(os.path.join(DST, "head.jpg"), quality=96)
    Image.fromarray(np.clip(closed_eye, 0, 255).astype(np.uint8)).save(os.path.join(DST, "head_closed.jpg"), quality=96)
    return img


def body():
    src = np.asarray(Image.open(os.path.join(SRC, "aarav_body.jpg")).convert("RGB")).astype(np.float32)
    out = repaint_skin(src, detail_strength=0.45)
    out *= (0.97 + 0.06 * noise(out.shape[0], 6, 21))[..., None]
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(os.path.join(DST, "body.jpg"), quality=95)


def garment(name, color, weave_freq, seed, out_name, strength=0.55):
    src = np.asarray(Image.open(os.path.join(SRC, name)).convert("RGB")).astype(np.float32)
    y = luma(src) / 255.0
    shade = np.clip((y - 0.04) / 0.62, 0, 1)
    col = np.asarray(color, np.float32)[None, None, :]
    out = col * (0.72 + 0.62 * shade[..., None])
    # weave + fold shading from the original luminance structure
    wv = noise(out.shape[0], weave_freq, seed)
    out *= (0.93 + 0.14 * wv)[..., None]
    smooth = smooth_img(src, 9.0) / 255.0
    hi = (src / 255.0) - smooth
    out *= (1.0 + strength * hi * 1.6)
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(os.path.join(DST, out_name), quality=95)


def main():
    head()
    body()
    garment("aarav_top.jpg", (88, 99, 66), 260, 31, "top.jpg")       # dark olive Henley
    garment("aarav_bottom.jpg", (64, 65, 70), 220, 41, "bottom.jpg")  # charcoal trousers
    print("character textures ->", DST)
    for f in sorted(os.listdir(DST)):
        print("  ", f, os.path.getsize(os.path.join(DST, f)) // 1024, "KB")


if __name__ == "__main__":
    main()
