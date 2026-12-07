#!/usr/bin/env python3
"""Assemble the V3 deliverables from rendered frames.

Everything here is derived from files that already exist on disk: the 300
preview PNGs, the preserved audio mix and the lab stills. Nothing is invented,
upscaled or frame-dropped — the slice file lists exactly the 300 preview frames
in sample order (preview index * 6 = master frame).
"""
import json
import os
import subprocess
import sys

import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'output', 'v3')
FRAMES = os.path.join(OUT, 'frames', 'preview')
FF = imageio_ffmpeg.get_ffmpeg_exe()
SRC_W, SRC_H = 1080, 1920
FPS = 5
SCENES = 12
PER_SCENE = 25

AUDIO = os.path.join(ROOT, 'output', 'master_mix.wav')


def frame_path(scene: int, idx: int) -> str:
    """idx is the shot-local index; files carry the global preview index."""
    return os.path.join(FRAMES, f'scene{scene:02d}', f'f_{(scene - 1) * PER_SCENE + idx:04d}.png')


def all_frames():
    """All 300 preview frames in timeline order, verified present."""
    out = []
    for scene in range(1, SCENES + 1):
        for i in range(PER_SCENE):
            p = frame_path(scene, i)
            if not os.path.exists(p):
                raise SystemExit(f'missing frame {p}')
            out.append(p)
    return out


def encode(paths, out_path, audio=None, fps=FPS):
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open('/tmp/v3_slice.txt', 'w') as fh:
        for p in paths:
            fh.write(f"file '{p}'\nduration {1/fps:.6f}\n")
    cmd = [FF, '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', '/tmp/v3_slice.txt']
    if audio and os.path.exists(audio):
        cmd += ['-i', audio]
    cmd += [
        '-vf', f'fps={fps},format=yuv420p',
        '-c:v', 'libx264', '-preset', 'slow', '-crf', '17',
        '-threads', '2', '-pix_fmt', 'yuv420p',
        '-movflags', '+faststart',
    ]
    if audio and os.path.exists(audio):
        cmd += ['-c:a', 'aac', '-b:a', '192k', '-shortest']
    cmd.append(out_path)
    subprocess.run(cmd, check=True)
    return out_path


def sheet(paths, out_path, cols, tile_w, label=None, labels=None):
    tile_h = int(tile_w * SRC_H / SRC_W)
    rows = (len(paths) + cols - 1) // cols
    title_h = 46 if label else 0
    canvas = Image.new('RGB', (cols * tile_w, rows * tile_h + title_h), (10, 10, 12))
    for i, p in enumerate(paths):
        im = Image.open(p).convert('RGB').resize((tile_w, tile_h), Image.LANCZOS)
        canvas.paste(im, ((i % cols) * tile_w, title_h + (i // cols) * tile_h))
    d = ImageDraw.Draw(canvas)
    if label:
        d.text((12, 12), label, fill=(235, 230, 220))
    if labels:
        for i, text in enumerate(labels):
            x = (i % cols) * tile_w + 6
            y = title_h + (i // cols) * tile_h + 6
            d.text((x, y), text, fill=(255, 240, 200))
    canvas.save(out_path)
    return out_path


def main():
    frames = all_frames()
    print(f'{len(frames)} preview frames found')

    # 1. the delivered preview
    encode(frames, os.path.join(OUT, 'The_Last_Phone_Call_V3_PREVIEW_5FPS.mp4'), audio=AUDIO)

    # 2. shadow test: scenes 07 and 08 (the wall projection beats)
    shadow = [frame_path(s, i) for s in (7, 8) for i in range(PER_SCENE)]
    encode(shadow, os.path.join(OUT, 'shadow_test_5fps.mp4'))

    # 3. acting test: the performance beats
    acting = [frame_path(s, i) for s in (2, 3, 10, 11) for i in range(PER_SCENE)]
    encode(acting, os.path.join(OUT, 'acting_test_5fps.mp4'))

    # 4. proof of concept: one sample per second across the whole film
    poc = [frames[i * 5] for i in range(60)]
    encode(poc, os.path.join(OUT, 'proof_of_concept_5fps.mp4'), audio=AUDIO)

    # 5. contact sheet of the whole film, one frame per scene
    mids = [frame_path(s, 12) for s in range(1, SCENES + 1)]
    sheet(mids, os.path.join(OUT, 'preview_contact_sheet.png'), 4, 270,
          label='THE LAST PHONE CALL — V3 PREVIEW (5 FPS, 1080x1920, one frame per scene)')
    # comparison: original still above, V3 frame below, per scene
    cmp_cols, pad = 4, 8
    tw = 260
    th = int(tw * SRC_H / SRC_W)
    rows = (SCENES + cmp_cols - 1) // cmp_cols
    canvas = Image.new('RGB', (cmp_cols * (tw + pad) + pad, 60 + rows * (th * 2 + 26 + pad)),
                       (10, 10, 12))
    d = ImageDraw.Draw(canvas)
    d.text((14, 16), 'ORIGINAL (top) vs V3 PREVIEW (bottom) — same beat, same second', fill=(240, 232, 216))
    for i in range(SCENES):
        scene = i + 1
        orig = os.path.join(OUT, 'audit', 'orig_frames', f'f_{min(60, 5 * i + 3):03d}.png')
        v3 = frame_path(scene, 12)
        cx = pad + (i % cmp_cols) * (tw + pad)
        cy = 52 + (i // cmp_cols) * (th * 2 + 26 + pad)
        if os.path.exists(orig):
            canvas.paste(Image.open(orig).convert('RGB').resize((tw, th), Image.LANCZOS), (cx, cy))
        canvas.paste(Image.open(v3).convert('RGB').resize((tw, th), Image.LANCZOS), (cx, cy + th + 20))
        d.text((cx + 4, cy + th + 4), f'SCENE {scene:02d}', fill=(255, 236, 190))
    canvas.save(os.path.join(OUT, 'comparison_contact_sheet.png'))

    # 6. thumbnail: the strongest single frame of the film
    thumb_src = frame_path(7, 18)
    Image.open(thumb_src).convert('RGB').resize((1080, 1920), Image.LANCZOS).save(
        os.path.join(OUT, 'thumbnail.png'))

    print('assembled')


if __name__ == '__main__':
    main()
