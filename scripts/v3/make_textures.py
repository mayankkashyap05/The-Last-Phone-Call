#!/usr/bin/env python3
"""
THE LAST PHONE CALL — V3 texture foundry.

Generates every surface in the film procedurally (numpy) into
public/v3/tex/. Nothing is downloaded: the project is self-contained and the
generated maps are deterministic (fixed seeds), so renders are reproducible.

Output per material: albedo, roughness, normal (and where useful: ao/emissive
masks). Resolution is deliberately capped at 1024–2048: the film is a
soft-lit night interior, and 4K textures would cost memory on a 2-CPU box
without visible benefit at 1080×1920.

Usage:  .venv/bin/python scripts/v3/make_textures.py [--force]
"""
from __future__ import annotations

import argparse
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join(os.path.dirname(__file__), "..", "..", "public", "v3", "tex")
OUT = os.path.abspath(OUT)


# ---------------------------------------------------------------------------
# noise helpers (deterministic, tileable)
# ---------------------------------------------------------------------------
def _rng(seed):
    return np.random.default_rng(seed)


def value_noise_2d(size, freq, seed, tileable=True):
    r = _rng(seed)
    g = r.random((freq + 1, freq + 1)).astype(np.float32)
    if tileable:
        g[-1, :] = g[0, :]
        g[:, -1] = g[:, 0]
    ys = np.linspace(0, freq, size, endpoint=False, dtype=np.float32)
    xs = np.linspace(0, freq, size, endpoint=False, dtype=np.float32)
    y0 = ys.astype(np.int32)
    x0 = xs.astype(np.int32)
    fy = ys - y0
    fx = xs - x0
    fy = fy * fy * (3 - 2 * fy)
    fx = fx * fx * (3 - 2 * fx)
    y1 = (y0 + 1) % freq
    x1 = (x0 + 1) % freq
    a = g[np.ix_(y0, x0)]
    b = g[np.ix_(y0, x1)]
    c = g[np.ix_(y1, x0)]
    d = g[np.ix_(y1, x1)]
    top = a + (b - a) * fx[None, :]
    bot = c + (d - c) * fx[None, :]
    return top + (bot - top) * fy[:, None]


def fbm(size, octaves=5, base_freq=3, seed=0, gain=0.5, lacunarity=2.0):
    out = np.zeros((size, size), np.float32)
    amp = 1.0
    norm = 0.0
    f = base_freq
    for o in range(octaves):
        out += amp * value_noise_2d(size, max(2, int(f)), seed + o * 977, True)
        norm += amp
        amp *= gain
        f *= lacunarity
    return out / norm


def worley(size, cells, seed):
    """Cheap cellular pattern used for plaster trowel marks and stone speckle."""
    r = _rng(seed)
    pts = r.random((cells * cells, 2)).astype(np.float32)
    gy, gx = np.mgrid[0:cells, 0:cells]
    gy = (gy.astype(np.float32) + 0.5) / cells
    gx = (gx.astype(np.float32) + 0.5) / cells
    grid = np.stack([gx.ravel(), gy.ravel()], 1)
    tile = 1.0 / cells
    pts2 = np.concatenate([pts, pts + [1, 0], pts + [0, 1], pts + [1, 1], pts - [1, 0], pts - [0, 1]], 0)
    best = np.full(grid.shape[0], 9.0, np.float32)
    best2 = np.full(grid.shape[0], 9.0, np.float32)
    for p in pts2:
        d = np.linalg.norm(grid - p, axis=1)
        closer = d < best
        best2 = np.where(closer, best, np.minimum(best2, d))
        best = np.where(closer, d, best)
    f1 = best.reshape(cells, cells)
    f2 = best2.reshape(cells, cells)
    # upsample smoothly
    img = Image.fromarray(((f1 / tile) * 255).clip(0, 255).astype(np.uint8)).resize((size, size), Image.BICUBIC)
    img2 = Image.fromarray(((f2 / tile) * 255).clip(0, 255).astype(np.uint8)).resize((size, size), Image.BICUBIC)
    return np.asarray(img).astype(np.float32) / 255.0, np.asarray(img2).astype(np.float32) / 255.0


def height_to_normal(h, strength=2.0):
    dx = np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)
    dy = np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)
    n = np.stack([-dx * strength, -dy * strength, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return ((n * 0.5 + 0.5) * 255).clip(0, 255).astype(np.uint8)


def save(name, arr):
    a = np.clip(arr, 0, 255).astype(np.uint8)
    Image.fromarray(a).save(os.path.join(OUT, name), quality=94, subsampling=0)
    return name


def tint(mono, color):
    return mono[..., None] * np.asarray(color, np.float32)[None, None, :]


def over(base, layer):
    return np.clip(base + layer, 0, 255)


# ---------------------------------------------------------------------------
# materials
# ---------------------------------------------------------------------------
def plaster(size=1024, seed=11):
    """Pale beige lime plaster: trowel sweeps, pinholes, subtle grime drift."""
    base = np.array([196, 184, 163], np.float32)
    low = fbm(size, 4, 3, seed) - 0.5
    mid = fbm(size, 6, 9, seed + 5) - 0.5
    f1, f2 = worley(size, 26, seed + 31)
    trowel = (f2 - f1) * 0.55
    sweep = (np.sin((np.linspace(0, 1, size, dtype=np.float32)[:, None] * 7.3 + low * 5.0)) * 0.5 + 0.5) ** 2
    alb = base[None, None, :] * (0.90 + 0.16 * low[..., None]) * (0.96 + 0.07 * mid[..., None])
    alb += (trowel[..., None] * 7.0) + (sweep[..., None] - 0.5) * 3.0
    # warm grime creeping from the floor line (bottom of the texture = v 0)
    v = np.linspace(0, 1, size, dtype=np.float32)[:, None]
    grime = np.exp(-((v - 0.02) ** 2) / 0.004) * 0.10
    alb *= (1.0 - grime[..., None])
    # a few hairline cracks
    img = Image.fromarray(np.clip(alb, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(img)
    r = _rng(seed + 77)
    for i in range(5):
        x = r.integers(0, size)
        y = r.integers(0, size)
        pts = [(x, y)]
        for _ in range(r.integers(4, 9)):
            x += r.integers(-26, 27)
            y += r.integers(10, 44)
            pts.append((int(x), int(y)))
        d.line(pts, fill=(150, 140, 122), width=1)
    alb = np.asarray(img).astype(np.float32)
    h = 0.55 * mid + 0.45 * f1 + 0.06 * (r.random((size, size)).astype(np.float32) - 0.5)
    save("plaster_albedo.jpg", alb)
    save("plaster_normal.jpg", height_to_normal(h, 1.1))
    rough = (0.86 + 0.10 * (mid + 0.5) - 0.05 * f1) * 255
    save("plaster_rough.jpg", np.repeat(rough[..., None], 3, -1))


def teak(size=1024, seed=23):
    """Dark teak desktop: cathedral grain, pores, wear, a couple of knots."""
    r = _rng(seed)
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / size
    warp = fbm(size, 4, 2, seed + 3) - 0.5
    warp2 = fbm(size, 3, 5, seed + 19) - 0.5
    band = yy * 9.0 + warp * 3.4 + np.sin(xx * 3.1 + warp2 * 2.2) * 0.35
    rings = np.abs(np.sin(band * np.pi)) ** 0.42
    pores = fbm(size, 6, 70, seed + 9)
    fiber = value_noise_2d(size, 160, seed + 12)
    dark = np.array([34, 20, 12], np.float32)
    mid = np.array([76, 46, 27], np.float32)
    light = np.array([104, 64, 38], np.float32)
    t = np.clip(0.30 + 0.62 * rings + 0.22 * (pores - 0.5) + 0.10 * (fiber - 0.5), 0, 1)[..., None]
    alb = dark[None, None, :] * (1 - t) + light[None, None, :] * t
    alb = alb * 0.55 + mid[None, None, :] * 0.45
    alb *= 0.90 + 0.16 * fiber[..., None]
    # knots
    for kx, ky, kr in [(0.24, 0.61, 0.055), (0.78, 0.18, 0.04)]:
        d = np.sqrt((xx - kx) ** 2 + ((yy - ky) * 1.6) ** 2)
        knot = np.clip(1.0 - d / kr, 0, 1) ** 1.6
        sw = np.sin(np.sqrt((xx - kx) ** 2 + (yy - ky) ** 2) * 260) * dark[0] / light[0] * 0.4
        alb = alb * (1 - knot[..., None] * 0.55) + dark[None, None, :] * knot[..., None] * 0.55
        alb += (sw[..., None] * knot[..., None] * 10)
    h = 0.55 * rings + 0.3 * pores + 0.15 * fiber
    rough = 0.46 + 0.22 * (1 - rings) + 0.08 * pores
    save("teak_albedo.jpg", alb)
    save("teak_normal.jpg", height_to_normal(h, 0.85))
    save("teak_rough.jpg", np.repeat((rough * 255)[..., None], 3, -1))


def wood_floor(size=1024, seed=31):
    """Warm teak plank floor, 4 planks per tile with staggered end joints."""
    r = _rng(seed)
    alb = np.zeros((size, size, 3), np.float32)
    h = np.zeros((size, size), np.float32)
    planks = 4
    ph = size // planks
    for p in range(planks):
        tone = 0.80 + 0.30 * r.random()
        yy, xx = np.mgrid[0:ph, 0:size].astype(np.float32)
        warp = fbm(size, 3, 4, seed + p * 17)[p * ph:(p + 1) * ph]
        grain = np.abs(np.sin((yy / ph * 3.0 + warp * 3.2) * np.pi)) ** 0.6
        fine = value_noise_2d(size, 96, seed + p * 5 + 3)[p * ph:(p + 1) * ph]
        base = np.array([92, 58, 34], np.float32) * tone
        seg = base[None, None, :] * (0.78 + 0.34 * grain[..., None]) * (0.9 + 0.2 * fine[..., None])
        alb[p * ph:(p + 1) * ph] = seg
        h[p * ph:(p + 1) * ph] = 0.6 * grain + 0.4 * fine
        # plank seam
        alb[p * ph:p * ph + 2] *= 0.45
        h[p * ph:p * ph + 2] -= 0.35
    save("floor_albedo.jpg", alb)
    save("floor_normal.jpg", height_to_normal(h, 1.4))
    save("floor_rough.jpg", np.repeat(((0.42 + 0.22 * h) * 255)[..., None], 3, -1))


def bedding(size=1024, seed=41):
    """Worn cotton weave, slightly dirty grey-blue."""
    weave = value_noise_2d(size, 256, seed) * 0.5 + value_noise_2d(size, 128, seed + 3) * 0.5
    blotch = fbm(size, 5, 4, seed + 7)
    base = np.array([94, 100, 110], np.float32)
    alb = base[None, None, :] * (0.82 + 0.30 * blotch[..., None]) * (0.94 + 0.10 * weave[..., None])
    save("bedding_albedo.jpg", alb)
    save("bedding_normal.jpg", height_to_normal(weave, 0.6))
    save("bedding_rough.jpg", np.repeat(((0.88 + 0.06 * weave) * 255)[..., None], 3, -1))


def curtain(size=1024, seed=51):
    """Deep navy cotton with a fine vertical slub."""
    slub = value_noise_2d(size, 220, seed) * 0.6 + fbm(size, 4, 6, seed + 2) * 0.4
    base = np.array([34, 40, 62], np.float32)
    alb = base[None, None, :] * (0.8 + 0.45 * slub[..., None])
    save("curtain_albedo.jpg", alb)
    save("curtain_normal.jpg", height_to_normal(slub, 0.5))
    save("curtain_rough.jpg", np.repeat(((0.93 - 0.05 * slub) * 255)[..., None], 3, -1))


def henley(size=1024, seed=61):
    """Dark olive-green cotton henley knit."""
    knit = value_noise_2d(size, 300, seed) * 0.55 + value_noise_2d(size, 150, seed + 4) * 0.45
    base = np.array([58, 66, 44], np.float32)
    alb = base[None, None, :] * (0.78 + 0.36 * knit[..., None])
    save("henley_albedo.jpg", alb)
    save("henley_normal.jpg", height_to_normal(knit, 0.55))
    save("henley_rough.jpg", np.repeat(((0.92 - 0.04 * knit) * 255)[..., None], 3, -1))


def trousers(size=512, seed=71):
    twill = value_noise_2d(size, 180, seed)
    base = np.array([44, 44, 48], np.float32)
    alb = base[None, None, :] * (0.8 + 0.35 * twill[..., None])
    save("trouser_albedo.jpg", alb)
    save("trouser_normal.jpg", height_to_normal(twill, 0.4))


def paper(size=512, seed=81):
    fib = fbm(size, 5, 40, seed)
    alb = np.array([226, 220, 203], np.float32)[None, None, :] * (0.92 + 0.10 * fib[..., None])
    save("paper_albedo.jpg", alb)


def city_night(w=2048, h=1024, seed=91):
    """Painted night-city backdrop: layered towers, sodium haze, moon, lit windows."""
    r = _rng(seed)
    yy = np.linspace(0, 1, h, dtype=np.float32)[:, None]
    top = np.array([6, 10, 22], np.float32)
    hor = np.array([40, 40, 58], np.float32)
    sky = top[None, None, :] * (1 - yy[..., None] ** 1.2) + hor[None, None, :] * (yy[..., None] ** 1.2)
    sky = np.repeat(sky, w, axis=1)
    img = Image.fromarray(np.clip(sky, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(img)
    # three parallax layers
    for layer, (scale, alpha, prob) in enumerate([(1.0, 0.22, 0.34), (0.66, 0.0, 0.30), (0.4, 0.0, 0.22)]):
        x = -60
        while x < w + 60:
            bw = int(r.integers(int(60 * scale) + 20, int(170 * scale) + 40))
            bh = int(r.integers(int(h * 0.10), int(h * 0.44 * scale) + 40))
            bx = x
            by = h - bh - int(r.integers(-40, 90))
            shade = int(r.integers(10, 26) + layer * 8)
            d.rectangle([bx, by, bx + bw, h], fill=(shade, shade + 3, shade + 10))
            for wy in range(by + 10, h - 12, 17):
                for wx in range(bx + 7, bx + bw - 9, 14):
                    q = r.random()
                    if q < prob:
                        warm = int(r.integers(110, 245))
                        d.rectangle([wx, wy, wx + 6, wy + 7], fill=(warm, int(warm * 0.74), int(warm * 0.40)))
                    elif q < prob + 0.06:
                        d.rectangle([wx, wy, wx + 6, wy + 7], fill=(74, 108, 138))
            if r.random() < 0.25:
                ax = bx + bw // 2
                d.line([(ax, by), (ax, by - int(r.integers(15, 55)))], fill=(18, 18, 24), width=2)
            x += bw + int(r.integers(4, 20))
    # moon
    mx, my, mr = int(w * 0.79), int(h * 0.15), 26
    for i in range(mr, 0, -1):
        a = i / mr
        d.ellipse([mx - i, my - i, mx + i, my + i], fill=(int(210 * (1 - a) + 150 * a), int(212 * (1 - a) + 158 * a), int(200 * (1 - a) + 158 * a)))
    glow = Image.new("RGB", (w, h), (0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([mx - 150, my - 150, mx + 150, my + 150], fill=(46, 52, 66))
    gd.ellipse([mx - 60, my - 60, mx + 60, my + 60], fill=(80, 86, 96))
    glow = glow.filter(ImageFilter.GaussianBlur(46))
    img = Image.fromarray(np.clip(np.asarray(img).astype(np.float32) + np.asarray(glow).astype(np.float32), 0, 255).astype(np.uint8))
    arr = np.asarray(img).astype(np.float32)
    veil = 0.10 + 0.16 * np.exp(-((yy - 0.86) ** 2) / 0.02)
    arr = arr * (1 - veil[..., None]) + np.array([44, 42, 54])[None, None, :] * veil[..., None]
    save("city_night.jpg", arr)


def iris(size=512, seed=101):
    """Dark brown iris: dense radial fibres, collarette, limbal ring, large pupil."""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    cx = cy = size / 2 - 0.5
    rr = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2) / (size / 2)
    ang = np.arctan2(yy - cy, xx - cx)
    fib = np.zeros((size, size), np.float32)
    for k in range(1, 10):
        phase = fbm(size, 3, 3, seed + k * 13)
        fib += (np.sin(ang * (26 * k) + phase * 9.0) * 0.5 + 0.5) / (k ** 0.85)
    fib /= 2.1
    fib = 0.35 + 0.65 * fib
    fib *= 0.75 + 0.5 * fbm(size, 4, 6, seed + 71)
    dark = np.array([24, 12, 6], np.float32)
    midc = np.array([52, 29, 15], np.float32)
    light = np.array([112, 68, 35], np.float32)
    t = np.clip(fib, 0, 1)[..., None]
    col = dark[None, None, :] * (1 - t) + light[None, None, :] * t
    col = col * 0.6 + midc[None, None, :] * 0.4
    collar = np.exp(-((rr - 0.46) ** 2) / 0.006)
    col = col * (1 - 0.30 * collar[..., None])
    limbal = np.clip((rr - 0.72) / 0.26, 0, 1) ** 1.2
    col = col * (1 - 0.90 * limbal[..., None])
    pupil = np.clip((0.36 - rr) / 0.025, 0, 1)
    col = col * (1 - pupil[..., None]) + np.array([3, 2, 2], np.float32)[None, None, :] * pupil[..., None]
    scl = np.array([176, 164, 158], np.float32)
    edge = np.clip((rr - 0.96) / 0.08, 0, 1)
    col = col * (1 - edge[..., None]) + scl[None, None, :] * edge[..., None]
    save("iris.jpg", col)


def skin_detail(size=1024, seed=111):
    """Tileable pore/stubble detail used for the head normal + roughness break-up."""
    pores = fbm(size, 4, 180, seed)
    stubble = value_noise_2d(size, 420, seed + 5)
    h = 0.6 * pores + 0.4 * stubble
    save("skin_normal.jpg", height_to_normal(h, 0.9))
    save("skin_rough.jpg", np.repeat(((0.60 + 0.12 * pores) * 255)[..., None], 3, -1))


def enamel(size=256, seed=121):
    n = fbm(size, 4, 20, seed)
    save("enamel_albedo.jpg", np.repeat((120 + 22 * n)[..., None], 3, -1))



def metal_brushed(size=512, seed=131):
    n = value_noise_2d(size, 3, seed) * 0.5 + value_noise_2d(size, 200, seed + 4) * 0.5
    alb = np.array([128, 126, 120], np.float32)[None, None, :] * (0.88 + 0.18 * n[..., None])
    save("metal_albedo.jpg", alb)
    save("metal_rough.jpg", np.repeat(((0.34 + 0.22 * n) * 255)[..., None], 3, -1))


def plastic_dark(size=256, seed=141):
    n = fbm(size, 4, 30, seed)
    alb = np.array([26, 26, 29], np.float32)[None, None, :] * (0.9 + 0.2 * n[..., None])
    save("plastic_albedo.jpg", alb)


def cardboard(size=256, seed=151):
    n = fbm(size, 4, 24, seed)
    alb = np.array([142, 112, 74], np.float32)[None, None, :] * (0.86 + 0.24 * n[..., None])
    save("cardboard_albedo.jpg", alb)



def iris_decal(size=256, seed=303):
    """RGBA iris disc used as a live gaze decal over the painted eye."""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    cx = cy = size / 2 - 0.5
    rr = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2) / (size / 2)
    ang = np.arctan2(yy - cy, xx - cx)
    fib = np.zeros((size, size), np.float32)
    for k in range(1, 9):
        fib += (np.sin(ang * (24 * k) + fbm(size, 3, 3, seed + k * 11) * 7.0) * 0.5 + 0.5) / (k ** 0.8)
    fib /= 1.9
    fibres = 0.30 + 0.70 * (0.5 + 0.5 * fib)
    dark = np.array([22, 11, 6], np.float32)
    mid = np.array([54, 30, 15], np.float32)
    light = np.array([118, 72, 36], np.float32)
    t = np.clip(fibres * (0.55 + 0.6 * rr), 0, 1)[..., None]
    col = dark[None, None, :] * (1 - t) + light[None, None, :] * t
    col = col * 0.62 + mid[None, None, :] * 0.38
    collar = np.exp(-((rr - 0.46) ** 2) / 0.008)
    col *= (1 - 0.28 * collar[..., None])
    limbal = np.clip((rr - 0.80) / 0.20, 0, 1) ** 1.1
    col *= (1 - 0.95 * limbal[..., None])
    pupil = np.clip((0.34 - rr) / 0.02, 0, 1)
    col = col * (1 - pupil[..., None]) + np.array([2, 1, 1], np.float32)[None, None, :] * pupil[..., None]
    # alpha: hard inside, soft at the limbus
    alpha = np.clip((1.0 - rr) * 26.0, 0, 1)
    out = np.dstack([np.clip(col, 0, 255), (alpha * 255)])
    Image.fromarray(out.astype(np.uint8), mode="RGBA").save(os.path.join(OUT, "iris_decal.png"))



def hair_normal(size=512, seed=333):
    """Fine directional strand normal used on the hair shell."""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / size
    strand = np.sin((xx * 120.0 + fbm(size, 3, 5, seed) * 9.0) * np.pi)
    strand = strand * 0.5 + 0.5
    fine = value_noise_2d(size, 300, seed + 3)
    h = 0.7 * strand + 0.3 * fine
    save("hair_normal.jpg", height_to_normal(h, 1.6))



def sclera_decal(size=256, seed=404):
    """Full-bleed sclera surface; the eyelids carve the aperture in 3D."""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / size
    dy = (yy - 0.5) / 0.5
    base = np.array([176, 164, 150], np.float32)[None, None, :] * (0.62 + 0.38 * np.clip(dy + 0.5, 0, 1))[..., None]
    # subtle vascular warmth toward the corners/edges
    edge = np.clip(np.abs(dy) * 1.2 - 0.25, 0, 1)[..., None]
    base = base * (1 - 0.22 * edge) + np.array([176, 124, 116], np.float32)[None, None, :] * (0.22 * edge)
    alpha = np.full((size, size, 1), 255, np.float32)
    out = np.dstack([np.clip(base, 0, 255), alpha])
    Image.fromarray(out.astype(np.uint8), mode="RGBA").save(os.path.join(OUT, "sclera_decal.png"))


def build_all(force=False):
    os.makedirs(OUT, exist_ok=True)
    if force or not os.path.exists(os.path.join(OUT, "plaster_albedo.jpg")):
        plaster()
        teak()
        wood_floor()
        bedding()
        curtain()
        henley()
        trousers()
        paper()
        city_night()
        iris()
        skin_detail()
        enamel()
        iris_decal()
        sclera_decal()
        hair_normal()
        metal_brushed()
        plastic_dark()
        cardboard()
    print("textures ->", OUT)
    for f in sorted(os.listdir(OUT)):
        print("  ", f, os.path.getsize(os.path.join(OUT, f)) // 1024, "KB")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--force", action="store_true")
    a = ap.parse_args()
    build_all(a.force)
