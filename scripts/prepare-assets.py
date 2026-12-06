#!/usr/bin/env python3
"""
Phase 2: Asset preparation script for THE LAST PHONE CALL.
1. Customizes the rigged male 3D GLB (73 skeletal joints, 66 ARKit+Oculus blendshapes)
   to match Character A01 — Aarav:
   - Warm medium-brown Indian skin (head & body matched seamlessly)
   - Slightly messy textured black hair (darkened scalp/hair + 3D hair tufts added in Three.js)
   - Dark brown expressive eyes
   - Light dark facial stubble (refined from source beard)
   - Small healed scar over right eyebrow
   - Dark olive-green long-sleeve Henley shirt (logo removed, 3-button placket painted)
   - Charcoal grey trousers
   - Repacks into public/models/aarav.glb with optimized embedded textures.
2. Generates procedural tileable/UV PBR textures (albedo + bump) for the Indian
   bachelor apartment (walls, floor tiles, dark teak desk, navy curtains, grey bedding,
   ceiling, distant misty night city skyline, wall frame art, notebook).
"""

import io
import json
import os
import struct
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance

ROOT = "/home/user/the-last-phone-call"
SRC_GLB = "/tmp/avatarsdk.glb"
OUT_GLB = os.path.join(ROOT, "public/models/aarav.glb")
TEX_DIR = os.path.join(ROOT, "public/textures")
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(TEX_DIR, exist_ok=True)


def shift_to_indian_skin(rgb_u8: np.ndarray) -> np.ndarray:
    """Shift pale pinkish Caucasian skin RGB smoothly to natural warm medium-brown Indian skin."""
    arr = rgb_u8.astype(np.float32) / 255.0
    # Natural golden-olive medium-brown Indian skin (avoid over-saturated orange)
    r = np.power(np.clip(arr[..., 0], 0, 1), 1.32) * 0.72
    g = np.power(np.clip(arr[..., 1], 0, 1), 1.46) * 0.58
    b = np.power(np.clip(arr[..., 2], 0, 1), 1.64) * 0.45
    out = np.stack([r, g, b], axis=-1)
    # Subtle desaturation (~12%) so skin reads photographic under teal/amber film lights
    lum = (0.299 * out[..., 0] + 0.587 * out[..., 1] + 0.114 * out[..., 2])[..., None]
    out = out * 0.88 + lum * 0.12
    return np.clip(out * 255.0, 0, 255).astype(np.uint8)


def customize_head_texture(im: Image.Image) -> Image.Image:
    """Transform AvatarHead 1024x1024 UV to Aarav's Indian skin, black hair, light stubble, eyebrow scar."""
    w, h = im.size
    rgb = np.array(im.convert("RGB"))
    arr = rgb.astype(np.float32) / 255.0

    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    nx = xx / w
    ny = yy / h

    # 1. Start with warm medium-brown Indian skin across entire map
    skin_rgb = shift_to_indian_skin(rgb).astype(np.float32)

    lum = 0.299 * arr[..., 0] + 0.587 * arr[..., 1] + 0.114 * arr[..., 2]
    # Redness ratio distinguishes dark brown hair from pinkish inner-eye/lips/ears/corners
    redness = arr[..., 0] - 0.5 * (arr[..., 1] + arr[..., 2])

    # 2. Smooth organic hair mask (NO rectangular cutouts!)
    # Exclude ONLY inner face oval (forehead center, brows, eyes, nose, mouth, lower jaw/beard)
    inner_face = (((nx - 0.50) / 0.185) ** 2 + ((ny - 0.39) / 0.215) ** 2) < 1.0
    lower_beard_oval = (((nx - 0.50) / 0.235) ** 2 + ((ny - 0.56) / 0.15) ** 2) < 1.0
    # Exclude top-left & top-right maroon mouth-cap islands via rounded corner triangles
    top_corners = ((nx + ny) < 0.175) | (((1.0 - nx) + ny) < 0.175)
    # Also exclude ears
    ears = (
        (((nx - 0.228) / 0.048) ** 2 + ((ny - 0.435) / 0.092) ** 2 < 1.0)
        | (((nx - 0.768) / 0.048) ** 2 + ((ny - 0.435) / 0.092) ** 2 < 1.0)
    )
    allow_hair = (ny < 0.635) & (~inner_face) & (~lower_beard_oval) & (~top_corners) & (~ears)
    allow_hair_soft = cv2.GaussianBlur(allow_hair.astype(np.float32), (21, 21), 0)

    # Detect brownish hair pixels everywhere outside inner face (includes temples!)
    hair_prob = np.clip((0.63 - lum) / 0.22, 0.0, 1.0) * allow_hair_soft
    # Also darken the very top back-of-head crown patch cleanly
    crown = np.clip((0.115 - ny) / 0.04, 0.0, 1.0) * (~top_corners).astype(np.float32)
    hair_prob = np.clip(np.maximum(hair_prob, crown * np.clip((0.55 - lum) / 0.20, 0.0, 1.0)), 0, 1)
    hair_prob = cv2.GaussianBlur(hair_prob, (5, 5), 0)

    # Rich textured black hair with subtle natural sheen along hair strands
    strand_detail = np.clip((lum - 0.14) / 0.40, 0.0, 1.0)
    hair_black = np.stack([
        14.0 + strand_detail * 28.0,
        14.0 + strand_detail * 27.0,
        16.5 + strand_detail * 30.0,
    ], axis=-1)

    out = skin_rgb * (1.0 - hair_prob[..., None]) + hair_black * hair_prob[..., None]

    # 3. Convert ginger-brown full beard cleanly into natural dark-charcoal light facial stubble!
    beard_oval = (((nx - 0.50) / 0.255) ** 2 + ((ny - 0.565) / 0.165) ** 2 < 1.0).astype(np.float32)
    beard_oval *= (ny > 0.405).astype(np.float32)
    beard_zone = cv2.GaussianBlur(beard_oval, (31, 31), 0)
    lip_ell = (((nx - 0.50) / 0.070) ** 2 + ((ny - 0.515) / 0.026) ** 2) < 1.0
    nostril_ell = (((nx - 0.50) / 0.055) ** 2 + ((ny - 0.442) / 0.032) ** 2) < 1.0
    lip_mask = cv2.GaussianBlur((lip_ell | nostril_ell).astype(np.float32), (13, 13), 0)
    # Mustache & beard hair detector
    beard_raw = np.clip((0.69 - lum) / 0.26, 0.0, 1.0) * beard_zone * (1.0 - lip_mask)
    beard_raw = cv2.GaussianBlur(beard_raw, (5, 5), 0)

    cheek_sample = skin_rgb[int(0.36 * h):int(0.41 * h), int(0.32 * w):int(0.38 * w)]
    cheek_col = np.median(cheek_sample.reshape(-1, 3), axis=0)

    rng = np.random.default_rng(42)
    stubble_dots = rng.normal(0.0, 1.0, (h, w)).astype(np.float32)
    stubble_dots = cv2.GaussianBlur(stubble_dots, (3, 3), 0.6)
    stubble_dots = np.clip(0.5 + stubble_dots * 1.5, 0.0, 1.0)
    # Cool neutral dark-blackish stubble over warm brown skin (NOT ginger!)
    stubble_dark = np.array([28.0, 24.0, 22.0], dtype=np.float32)
    # Heavier stubble along jawline/chin edge, lighter near upper cheek
    density = np.clip(0.28 + 0.34 * beard_raw, 0.0, 0.58)
    stubble_textured = (
        cheek_col * (1.0 - density[..., None] * (0.45 + 0.55 * stubble_dots[..., None]))
        + stubble_dark * (density[..., None] * (0.45 + 0.55 * stubble_dots[..., None]))
    )
    # Soft vertical jaw AO under chin
    jaw_ao = np.clip(1.0 - 0.22 * np.clip((ny - 0.55) / 0.14, 0, 1), 0.74, 1.0)[..., None]
    out = out * (1.0 - beard_raw[..., None] * 0.94) + (stubble_textured * jaw_ao) * (beard_raw[..., None] * 0.94)

    # 4. Darken eyebrows cleanly to deep natural black-brown Indian brows
    brow_zone = (
        (((nx - 0.405) / 0.068) ** 2 + ((ny - 0.284) / 0.030) ** 2 < 1.0)
        | (((nx - 0.585) / 0.068) ** 2 + ((ny - 0.284) / 0.030) ** 2 < 1.0)
    ).astype(np.float32)
    brow_zone = cv2.GaussianBlur(brow_zone, (9, 9), 0)
    brow_prob = np.clip((0.68 - lum) / 0.22, 0.0, 1.0) * brow_zone
    brow_col = np.array([20.0, 17.0, 16.0], dtype=np.float32)
    out = out * (1.0 - brow_prob[..., None] * 0.85) + brow_col * (brow_prob[..., None] * 0.85)

    # 5. Soften pale freckles subtly across nose/cheeks
    nose_cheek = (((nx - 0.50) / 0.145) ** 2 + ((ny - 0.385) / 0.095) ** 2 < 1.0).astype(np.float32)
    nose_cheek = cv2.GaussianBlur(nose_cheek, (19, 19), 0)
    eyes_nostrils = (
        (((nx - 0.405) / 0.048) ** 2 + ((ny - 0.335) / 0.028) ** 2 < 1.0)
        | (((nx - 0.588) / 0.048) ** 2 + ((ny - 0.335) / 0.028) ** 2 < 1.0)
        | (((nx - 0.50) / 0.045) ** 2 + ((ny - 0.445) / 0.028) ** 2 < 1.0)
    ).astype(np.float32)
    eyes_nostrils = cv2.GaussianBlur(eyes_nostrils, (7, 7), 0)
    smooth_skin = cv2.bilateralFilter(np.clip(out, 0, 255).astype(np.uint8), 11, 34, 15).astype(np.float32)
    blend_m = nose_cheek * (1.0 - eyes_nostrils) * 0.65
    out = out * (1.0 - blend_m[..., None]) + smooth_skin * blend_m[..., None]

    # 6. Subtle natural tired under-eye shadows
    undereye = (
        (((nx - 0.408) / 0.044) ** 2 + ((ny - 0.365) / 0.016) ** 2 < 1.0)
        | (((nx - 0.585) / 0.044) ** 2 + ((ny - 0.365) / 0.016) ** 2 < 1.0)
    ).astype(np.float32)
    undereye = cv2.GaussianBlur(undereye, (15, 15), 0) * 0.16
    out *= (1.0 - undereye[..., None])

    # 7. Natural muted brownish-rose lips
    lip_dark = lip_mask * np.clip((0.68 - lum) / 0.30, 0.25, 1.0) * 0.48
    lip_target = np.array([112.0, 68.0, 62.0], dtype=np.float32)
    out = out * (1.0 - lip_dark[..., None]) + lip_target * lip_dark[..., None]

    # 8. Small natural healed scar over Aarav's RIGHT eyebrow (tapered, warm pale skin tone)
    out_f = np.clip(out, 0, 255).astype(np.float32)
    # Tapered line from (0.391, 0.258) down through brow to (0.402, 0.290)
    x0, y0 = 0.391 * w, 0.257 * h
    x1, y1 = 0.402 * w, 0.290 * h
    dx, dy = x1 - x0, y1 - y0
    seg_len2 = dx * dx + dy * dy
    t_proj = np.clip(((xx - x0) * dx + (yy - y0) * dy) / seg_len2, 0.0, 1.0)
    dist = np.sqrt((xx - (x0 + t_proj * dx)) ** 2 + (yy - (y0 + t_proj * dy)) ** 2)
    taper = np.maximum(np.sin(t_proj * np.pi), 0.0) ** 0.7
    scar_w = 2.6 * (w / 1024.0) * taper
    scar_core = np.exp(-((dist / np.maximum(scar_w, 0.4)) ** 2)) * taper
    scar_rim = np.exp(-((dist / np.maximum(scar_w * 2.1, 0.8)) ** 2)) * taper * (1.0 - scar_core)
    out_f = out_f * (1.0 - scar_rim[..., None] * 0.28) + (cheek_col * 0.62) * (scar_rim[..., None] * 0.28)
    out_f = out_f * (1.0 - scar_core[..., None] * 0.62) + (cheek_col * 1.24 + np.array([10, 6, 4])) * (scar_core[..., None] * 0.62)

    # 9. Very fine photographic skin pore grain
    pores = rng.normal(0.0, 1.9, (h, w, 1)).astype(np.float32)
    face_grain_mask = np.clip(1.0 - hair_prob, 0, 1)[..., None]
    out_f = np.clip(out_f + pores * face_grain_mask, 0, 255)

    return Image.fromarray(out_f.astype(np.uint8), "RGB")


def customize_body_texture(im: Image.Image) -> Image.Image:
    """Match AvatarBody skin tone identically to AvatarHead."""
    rgb = np.array(im.convert("RGB"))
    out = shift_to_indian_skin(rgb).astype(np.float32)
    # Slightly tone bright white fingernails so hands look natural in macro close-up
    arr = rgb.astype(np.float32) / 255.0
    lum = 0.299 * arr[..., 0] + 0.587 * arr[..., 1] + 0.114 * arr[..., 2]
    bright_nails = np.clip((lum - 0.85) / 0.12, 0.0, 1.0)
    nail_col = np.array([188.0, 152.0, 134.0], dtype=np.float32)
    out = out * (1.0 - bright_nails[..., None] * 0.6) + nail_col * (bright_nails[..., None] * 0.6)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "RGB")


def customize_eye_texture(im: Image.Image) -> Image.Image:
    """Create rich expressive dark brown Indian iris with natural clean sclera & crisp limbal ring."""
    w, h = im.size
    rgb = np.array(im.convert("RGB")).astype(np.float32)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    nx = xx / w
    ny = yy / h

    # Top strip (ny < 0.22): iris radial band (in case UVs use top strip)
    top_strip = (ny < 0.22).astype(np.float32)
    lum = (0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]) / 255.0
    brown_strip = np.stack([
        18.0 + lum * 78.0,
        10.0 + lum * 46.0,
        6.0 + lum * 26.0,
    ], axis=-1)
    rgb = rgb * (1.0 - top_strip[..., None]) + brown_strip * top_strip[..., None]

    # Central eyeball disk centered at (~0.50, ~0.605)
    cx, cy = 0.50, 0.606
    r = np.sqrt((nx - cx) ** 2 + (ny - cy) ** 2)
    ang = np.arctan2(ny - cy, nx - cx)

    # Clean up sclera slightly (keep subtle realistic tiny veins, brighter natural white-cream)
    sclera_zone = (r > 0.112) & (r < 0.39) & (ny >= 0.22)
    sclera_mask = cv2.GaussianBlur(sclera_zone.astype(np.float32), (7, 7), 0)
    clean_sclera = rgb * 0.55 + np.array([224.0, 218.0, 214.0]) * 0.45
    rgb = rgb * (1.0 - sclera_mask[..., None] * 0.65) + clean_sclera * (sclera_mask[..., None] * 0.65)

    # Rich dark brown iris in ring [0.042, 0.106] with radial fibers & dark limbal ring
    iris_zone = (r <= 0.112) & (ny >= 0.22)
    iris_fibers = (
        0.5
        + 0.25 * np.sin(ang * 42.0 + r * 35.0)
        + 0.15 * np.cos(ang * 73.0 - r * 50.0)
        + 0.10 * np.sin(ang * 117.0)
    )
    # Radial gradient: dark pupil center -> rich warm espresso-amber mid-iris -> deep limbal ring
    t_iris = np.clip((r - 0.042) / 0.062, 0.0, 1.0)
    amber_glow = np.sin(t_iris * np.pi) * (0.45 + 0.55 * iris_fibers)
    limbal = np.clip((r - 0.088) / 0.020, 0.0, 1.0)
    iris_col = np.stack([
        32.0 + amber_glow * 58.0,
        17.0 + amber_glow * 31.0,
        9.0 + amber_glow * 15.0,
    ], axis=-1) * (1.0 - limbal[..., None] * 0.68)

    # Slightly dilated pupil for fear/low-light suspense! (radius 0.046)
    pupil_m = np.clip((0.048 - r) / 0.008, 0.0, 1.0)
    iris_col = iris_col * (1.0 - pupil_m[..., None]) + np.array([4.0, 3.0, 3.0]) * pupil_m[..., None]

    # Soft outer limbal transition into sclera
    iris_alpha = np.clip((0.110 - r) / 0.009, 0.0, 1.0) * (ny >= 0.22).astype(np.float32)
    rgb = rgb * (1.0 - iris_alpha[..., None]) + iris_col * iris_alpha[..., None]

    return Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), "RGB")


def customize_top_texture(im: Image.Image) -> Image.Image:
    """Remove METAPERSON logo & tag, convert shirt to dark olive-green long-sleeve Henley with placket."""
    w, h = im.size
    rgb = np.array(im.convert("RGB"))

    # 1. Cleanly inpaint the entire 'METAPERSON AVATARS' chest logo & icon box
    mask = np.zeros((h, w), dtype=np.uint8)
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
    x1, x2 = int(0.49 * w), int(0.735 * w)
    y1, y2 = int(0.58 * h), int(0.655 * h)
    # Entire rectangle where blue icon + dark text sit
    mask[y1:y2, x1:x2] = 255

    # White bottom-right neck tag
    tx1, tx2 = int(0.81 * w), w
    ty1, ty2 = int(0.79 * h), int(0.94 * h)
    tag_px = (hsv[ty1:ty2, tx1:tx2, 1] < 90).astype(np.uint8) * 255
    tag_px = cv2.dilate(tag_px, np.ones((11, 11), np.uint8), iterations=1)
    mask[ty1:ty2, tx1:tx2] = np.maximum(mask[ty1:ty2, tx1:tx2], tag_px)

    cleaned = cv2.inpaint(rgb, mask, 12, cv2.INPAINT_TELEA)

    # 2. Extract luminance/fold detail from cleaned teal shirt and remap to dark olive-green Henley
    arr = cleaned.astype(np.float32) / 255.0
    lum = 0.25 * arr[..., 0] + 0.50 * arr[..., 1] + 0.25 * arr[..., 2]
    # Normalize fold shading around ~0.39 (typical mid value of teal shirt)
    shade = np.clip(lum / 0.42, 0.35, 1.50)

    # Subtle waffle-knit cotton fabric texture
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    weave = 1.0 + 0.035 * np.sin(xx * 1.6) * np.sin(yy * 1.6) + 0.02 * np.sin(yy * 3.1)
    shade = shade * weave

    # Dark olive-green base color (#36422b -> RGB 54, 66, 43)
    olive = np.stack([
        58.0 * shade,
        69.0 * shade,
        45.0 * shade,
    ], axis=-1)
    olive_img = Image.fromarray(np.clip(olive, 0, 255).astype(np.uint8), "RGB")

    # 3. Paint realistic Henley 3-button vertical placket centered under the front neckline!
    # On outfit_top.jpg, front panel spans x ~ 0.42..0.80, neckline center is x ~ 0.605, y ~ 0.525
    draw = ImageDraw.Draw(olive_img)
    px = int(0.605 * w)
    py_top = int(0.534 * h)
    py_bot = int(0.660 * h)
    pw = int(0.017 * w)
    # Subtle drop shadow around placket
    draw.rectangle([px - pw - 2, py_top, px + pw + 2, py_bot + 2], fill=(28, 34, 22))
    # Placket fabric strip (slightly darker matte olive)
    draw.rectangle([px - pw, py_top, px + pw, py_bot], fill=(45, 55, 35))
    # Subtle center split seam
    draw.line([(px, py_top), (px, py_bot - 4)], fill=(25, 30, 19), width=2)
    # Fine edge topstitching
    for sy in range(py_top + 4, py_bot, 7):
        draw.line([(px - pw + 3, sy), (px - pw + 3, sy + 3)], fill=(72, 84, 57), width=1)
        draw.line([(px + pw - 3, sy), (px + pw - 3, sy + 3)], fill=(72, 84, 57), width=1)
    # Bottom reinforcement box-stitch
    draw.rectangle([px - pw + 2, py_bot - 5, px + pw - 2, py_bot - 1], outline=(72, 84, 57), width=1)
    # 3 dark matte wooden/tortoiseshell Henley buttons
    for bi, frac in enumerate([0.22, 0.54, 0.84]):
        by = int(py_top + (py_bot - py_top) * frac)
        br = max(4, int(0.0075 * w))
        draw.ellipse([px - br - 1, by - br - 1, px + br + 1, by + br + 1], fill=(18, 20, 14))
        draw.ellipse([px - br, by - br, px + br, by + br], fill=(38, 34, 28), outline=(74, 68, 56))
        # tiny button holes
        draw.point([(px - 2, by - 1), (px + 2, by - 1), (px - 2, by + 1), (px + 2, by + 1)], fill=(14, 12, 10))

    # Subtle collar rib trim darkening around neckline curve
    draw.arc(
        [int(0.512 * w), int(0.415 * h), int(0.698 * w), int(0.542 * h)],
        start=15, end=165, fill=(36, 44, 28), width=max(5, int(0.009 * w))
    )

    return olive_img


def customize_bottom_texture(im: Image.Image) -> Image.Image:
    """Convert blue denim trousers to dark charcoal grey trousers preserving realistic folds."""
    rgb = np.array(im.convert("RGB")).astype(np.float32) / 255.0
    lum = 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]
    # Keep fold contrast but push to sleek dark charcoal grey (#2c3036)
    shade = np.clip(lum * 1.45 + 0.08, 0.10, 0.92)
    out = np.stack([
        shade * 86.0,
        shade * 90.0,
        shade * 98.0,
    ], axis=-1)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "RGB")


def repack_aarav_glb():
    """Load source GLB, replace albedo image bytes with Aarav's customized textures, save cleanly."""
    with open(SRC_GLB, "rb") as f:
        magic, ver, length = struct.unpack("<4sII", f.read(12))
        assert magic == b"glTF"
        clen, ctype = struct.unpack("<I4s", f.read(8))
        gltf = json.loads(f.read(clen).decode("utf-8"))
        blen, btype = struct.unpack("<I4s", f.read(8))
        bin_data = bytearray(f.read(blen))

    texs = gltf["textures"]
    imgs = gltf["images"]
    bvs = gltf["bufferViews"]

    # Map material baseColorTexture -> image index
    replacements = {}
    processors = {
        "AvatarHead": (customize_head_texture, "aarav_head.jpg", 92),
        "AvatarBody": (customize_body_texture, "aarav_body.jpg", 90),
        "AvatarLeftEyeball": (customize_eye_texture, "aarav_eye.jpg", 94),
        "outfit_top": (customize_top_texture, "aarav_top.jpg", 92),
        "outfit_bottom": (customize_bottom_texture, "aarav_bottom.jpg", 90),
    }

    for mat in gltf["materials"]:
        name = mat["name"]
        if name in processors:
            fn, fname, qual = processors[name]
            bct = mat["pbrMetallicRoughness"]["baseColorTexture"]
            img_idx = texs[bct["index"]]["source"]
            if img_idx in replacements:
                continue
            bv = bvs[imgs[img_idx]["bufferView"]]
            off = bv.get("byteOffset", 0)
            raw = bytes(bin_data[off:off + bv["byteLength"]])
            src_im = Image.open(io.BytesIO(raw))
            new_im = fn(src_im)
            # Save inspection copy to public/textures/
            new_im.save(os.path.join(TEX_DIR, fname), "JPEG", quality=qual)
            buf = io.BytesIO()
            new_im.save(buf, "JPEG", quality=qual)
            replacements[img_idx] = buf.getvalue()
            print(f"  Customized {name} (img {img_idx}): {src_im.size} -> {len(replacements[img_idx])//1024} KB")

    # Also tune material roughness factors for realistic film look (less plastic shine!)
    for mat in gltf["materials"]:
        pbr = mat.setdefault("pbrMetallicRoughness", {})
        name = mat["name"]
        if name in ("AvatarHead", "AvatarBody"):
            pbr["roughnessFactor"] = 0.56
            pbr["metallicFactor"] = 0.0
        elif "Eyeball" in name:
            pbr["roughnessFactor"] = 0.08  # glossy wet cornea catchlight!
            pbr["metallicFactor"] = 0.0
        elif name in ("outfit_top", "outfit_bottom"):
            pbr["roughnessFactor"] = 0.88  # soft matte cotton fabric
            pbr["metallicFactor"] = 0.0
        elif name == "AvatarEyelashes":
            pbr["baseColorFactor"] = [0.04, 0.035, 0.035, 1.0]
            pbr["roughnessFactor"] = 0.7

    # Rebuild binary buffer appending replaced image views cleanly (4-byte aligned)
    # Better: pack into a clean fresh bytearray keeping every referenced bufferView valid
    new_bin = bytearray(bin_data)
    for img_idx, new_bytes in replacements.items():
        while len(new_bin) % 4 != 0:
            new_bin.append(0)
        new_off = len(new_bin)
        new_bin.extend(new_bytes)
        bv_idx = imgs[img_idx]["bufferView"]
        bvs[bv_idx]["byteOffset"] = new_off
        bvs[bv_idx]["byteLength"] = len(new_bytes)
        imgs[img_idx]["mimeType"] = "image/jpeg"

    # Wait — reclaim old replaced byte ranges by repackaging all bufferViews so GLB stays compact!
    compact_bin = bytearray()
    for bv in bvs:
        while len(compact_bin) % 4 != 0:
            compact_bin.append(0)
        old_off = bv.get("byteOffset", 0)
        old_len = bv["byteLength"]
        new_off = len(compact_bin)
        compact_bin.extend(new_bin[old_off:old_off + old_len])
        bv["byteOffset"] = new_off

    while len(compact_bin) % 4 != 0:
        compact_bin.append(0)
    gltf["buffers"][0]["byteLength"] = len(compact_bin)

    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(json_bytes) % 4 != 0:
        json_bytes += b" "

    total_len = 12 + 8 + len(json_bytes) + 8 + len(compact_bin)
    with open(OUT_GLB, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, total_len))
        f.write(struct.pack("<I4s", len(json_bytes), b"JSON"))
        f.write(json_bytes)
        f.write(struct.pack("<I4s", len(compact_bin), b"BIN\x00"))
        f.write(compact_bin)

    print(f"Saved {OUT_GLB}: {os.path.getsize(OUT_GLB)/1e6:.2f} MB")


def fbm_noise(h, w, octaves=(4, 8, 16, 32, 64), weights=(0.38, 0.26, 0.18, 0.11, 0.07), seed=1):
    rng = np.random.default_rng(seed)
    acc = np.zeros((h, w), dtype=np.float32)
    for o, wt in zip(octaves, weights):
        small = rng.random((o, o)).astype(np.float32)
        up = cv2.resize(small, (w, h), interpolation=cv2.INTER_CUBIC)
        acc += up * wt
    acc = (acc - acc.min()) / (acc.max() - acc.min() + 1e-6)
    return acc


def generate_environment_textures():
    print("Generating PBR apartment textures...")

    # 1. Pale beige textured Indian plaster wall (1024x1024)
    S = 1024
    n_macro = fbm_noise(S, S, (3, 6, 12, 24), (0.45, 0.28, 0.17, 0.10), seed=101)
    n_fine = fbm_noise(S, S, (48, 96, 192), (0.45, 0.35, 0.20), seed=102)
    rng = np.random.default_rng(103)
    grit = rng.normal(0, 0.018, (S, S)).astype(np.float32)
    # Vertical subtle aging/damp gradient near floor & ceiling
    ny = np.linspace(0, 1, S, dtype=np.float32)[:, None]
    edge_ao = 1.0 - 0.14 * np.exp(-((1.0 - ny) / 0.16) ** 2) - 0.08 * np.exp(-(ny / 0.14) ** 2)
    val = (0.86 + (n_macro - 0.5) * 0.14 + (n_fine - 0.5) * 0.07 + grit) * edge_ao
    # Pale warm beige plaster (#d4c7b4)
    wall = np.stack([val * 218.0, val * 203.0, val * 182.0], axis=-1)
    # Add two ultra-subtle hairline plaster cracks for lived-in realism
    wall_u8 = np.clip(wall, 0, 255).astype(np.uint8)
    for pts in [
        [(210, 120), (225, 195), (218, 280), (236, 360)],
        [(790, 560), (772, 640), (780, 710)],
    ]:
        for a, b in zip(pts, pts[1:]):
            cv2.line(wall_u8, a, b, (162, 148, 130), 1, cv2.LINE_AA)
    Image.fromarray(wall_u8).save(os.path.join(TEX_DIR, "wall_beige_albedo.jpg"), quality=88)
    bump = np.clip((n_fine * 0.65 + n_macro * 0.25 + grit * 2.5 + 0.05) * 255, 0, 255).astype(np.uint8)
    Image.fromarray(bump).save(os.path.join(TEX_DIR, "wall_beige_bump.jpg"), quality=82)

    # 2. Dark Indian teak/sheesham wooden study desk (1024x1024)
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    w_noise = fbm_noise(S, S, (4, 12, 32), (0.5, 0.3, 0.2), seed=201)
    rings = np.sin((yy / S * 26.0 + w_noise * 5.2 + 0.15 * np.sin(xx / S * 6.28)) * np.pi)
    grain_fine = fbm_noise(S, S, (8, 64, 256), (0.3, 0.35, 0.35), seed=202)
    grain_streak = cv2.resize(
        rng.random((256, 32)).astype(np.float32), (S, S), interpolation=cv2.INTER_CUBIC
    )
    wood_t = np.clip(0.50 + 0.24 * rings + 0.16 * (grain_fine - 0.5) + 0.16 * (grain_streak - 0.5), 0, 1)
    # Plank seams every 256px
    seam = np.ones((S, S), dtype=np.float32)
    for py in (256, 512, 768):
        seam[py - 2:py + 2, :] = 0.52
    wood_t *= seam
    # Rich dark walnut/teak (#3b2518 .. #633e27)
    wood = np.stack([
        38.0 + wood_t * 68.0,
        24.0 + wood_t * 42.0,
        15.0 + wood_t * 25.0,
    ], axis=-1)
    # Subtle micro desk scratches
    wood_u8 = np.clip(wood, 0, 255).astype(np.uint8)
    for _ in range(18):
        sx = int(rng.integers(50, S - 50))
        sy = int(rng.integers(50, S - 50))
        dx = int(rng.integers(-60, 60))
        dy = int(rng.integers(-12, 12))
        cv2.line(wood_u8, (sx, sy), (sx + dx, sy + dy), (78, 52, 36), 1, cv2.LINE_AA)
    Image.fromarray(wood_u8).save(os.path.join(TEX_DIR, "wood_desk_albedo.jpg"), quality=90)
    wood_bump = np.clip(wood_t * 255, 0, 255).astype(np.uint8)
    Image.fromarray(wood_bump).save(os.path.join(TEX_DIR, "wood_desk_bump.jpg"), quality=82)

    # 3. Indian apartment matte vitrified terrazzo/stone floor tiles (1024x1024, 4x4 tiles)
    fl_n = fbm_noise(S, S, (6, 16, 48, 128), (0.35, 0.25, 0.22, 0.18), seed=301)
    tile_base = 0.44 + fl_n * 0.16
    # Subtle per-tile tonal variation
    for ty in range(4):
        for tx in range(4):
            delta = float(rng.uniform(-0.025, 0.025))
            tile_base[ty * 256:(ty + 1) * 256, tx * 256:(tx + 1) * 256] += delta
    # Grout lines
    grout = np.ones((S, S), dtype=np.float32)
    for gpos in (0, 256, 512, 768):
        grout[max(0, gpos - 3):gpos + 3, :] = 0.45
        grout[:, max(0, gpos - 3):gpos + 3] = 0.45
    fl_val = np.clip(tile_base * grout, 0, 1)
    fl_rgb = np.stack([fl_val * 165.0, fl_val * 159.0, fl_val * 150.0], axis=-1)
    Image.fromarray(np.clip(fl_rgb, 0, 255).astype(np.uint8)).save(
        os.path.join(TEX_DIR, "floor_tile_albedo.jpg"), quality=86
    )
    Image.fromarray(np.clip(grout * 210 + fl_n * 45, 0, 255).astype(np.uint8)).save(
        os.path.join(TEX_DIR, "floor_tile_bump.jpg"), quality=80
    )

    # 4. Navy blue heavy cotton curtain (512x512)
    C = 512
    cy, cx = np.mgrid[0:C, 0:C].astype(np.float32)
    cn = fbm_noise(C, C, (4, 12, 48), (0.4, 0.3, 0.3), seed=401)
    weave_c = 0.92 + 0.08 * (0.5 * np.sin(cx * 2.4) + 0.5 * np.sin(cy * 2.4))
    folds = 0.85 + 0.15 * np.sin(cx / C * 6.0 * np.pi)
    cv_val = (0.75 + 0.25 * cn) * weave_c * folds
    curt = np.stack([cv_val * 22.0, cv_val * 34.0, cv_val * 66.0], axis=-1)
    Image.fromarray(np.clip(curt, 0, 255).astype(np.uint8)).save(
        os.path.join(TEX_DIR, "curtain_navy_albedo.jpg"), quality=86
    )

    # 5. Dark grey cotton bedding (512x512)
    bn = fbm_noise(C, C, (4, 10, 32, 96), (0.35, 0.28, 0.22, 0.15), seed=501)
    b_val = 0.38 + bn * 0.24
    bed = np.stack([b_val * 116.0, b_val * 120.0, b_val * 128.0], axis=-1)
    Image.fromarray(np.clip(bed, 0, 255).astype(np.uint8)).save(
        os.path.join(TEX_DIR, "bedding_grey_albedo.jpg"), quality=86
    )

    # 6. Night Indian city skyline outside window (1024x1024)
    sky = np.zeros((S, S, 3), dtype=np.float32)
    for y in range(S):
        t = y / S
        # Deep indigo midnight sky -> hazy teal-blue horizon
        r = 5.0 + 18.0 * (t ** 1.4)
        g = 11.0 + 30.0 * (t ** 1.2)
        b = 26.0 + 48.0 * (t ** 1.1)
        sky[y, :] = [r, g, b]
    # Soft moon + atmospheric moon halo in upper right
    mx, my = int(0.72 * S), int(0.24 * S)
    md = np.sqrt((xx - mx) ** 2 + (yy - my) ** 2)
    halo = np.exp(-md / 150.0) * 0.55 + np.exp(-md / 42.0) * 0.75
    moon_disc = np.clip((26.0 - md) / 4.0, 0.0, 1.0)
    sky += halo[..., None] * np.array([110.0, 148.0, 200.0])
    sky += moon_disc[..., None] * np.array([215.0, 228.0, 245.0])
    # Drifting night clouds
    cloud = fbm_noise(S, S, (3, 7, 15, 32), (0.45, 0.3, 0.15, 0.1), seed=601)
    cloud_m = np.clip((cloud - 0.48) * 2.2, 0, 1) * (1.0 - np.clip(yy / (S * 0.7), 0, 1))
    sky += cloud_m[..., None] * np.array([24.0, 36.0, 58.0])
    # Distant apartment silhouettes + sparse tiny warm lit windows
    sky_im = Image.fromarray(np.clip(sky, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(sky_im)
    bx = 0
    while bx < S:
        bw = int(rng.integers(48, 125))
        bh = int(rng.integers(140, 390))
        top_y = S - bh
        col_v = int(rng.integers(8, 18))
        d.rectangle([bx, top_y, bx + bw, S], fill=(col_v, col_v + 4, col_v + 12))
        # Sparse lit apartment windows (mostly off at 11:47 PM!)
        for wy in range(top_y + 18, S - 20, 22):
            for wx in range(bx + 10, bx + bw - 12, 18):
                if rng.random() < 0.09:
                    warm = rng.choice([(215, 165, 95), (170, 205, 225), (235, 188, 110)])
                    d.rectangle([wx, wy, wx + 6, wy + 8], fill=tuple(int(c * rng.uniform(0.5, 1.0)) for c in warm))
        bx += bw - int(rng.integers(0, 12))
    # Soft out-of-focus bokeh blur for cinematic window depth!
    sky_im = sky_im.filter(ImageFilter.GaussianBlur(radius=3.0))
    sky_im.save(os.path.join(TEX_DIR, "city_night_backdrop.jpg"), quality=88)

    # 7. Subtle framed moody misty-hills art print for bachelor apartment wall
    art = np.zeros((512, 384, 3), dtype=np.float32)
    ay, ax = np.mgrid[0:512, 0:384].astype(np.float32)
    for y in range(512):
        t = y / 512.0
        art[y, :] = [48 + 75 * (1 - t), 58 + 70 * (1 - t), 68 + 65 * (1 - t)]
    # Layered misty hills
    for k, (base_y, amp, freq, col) in enumerate([
        (270, 32, 0.014, (58, 66, 72)),
        (335, 28, 0.019, (40, 48, 54)),
        (400, 24, 0.025, (24, 30, 34)),
    ]):
        ridge = base_y + amp * np.sin(ax * freq + k * 2.1) + 12 * np.cos(ax * freq * 2.3)
        m = ay > ridge
        art[m] = col
    Image.fromarray(np.clip(art, 0, 255).astype(np.uint8)).save(
        os.path.join(TEX_DIR, "wall_frame_art.jpg"), quality=86
    )

    print("All PBR textures generated in", TEX_DIR)


if __name__ == "__main__":
    repack_aarav_glb()
    generate_environment_textures()
    print("PHASE 2 COMPLETE!")
