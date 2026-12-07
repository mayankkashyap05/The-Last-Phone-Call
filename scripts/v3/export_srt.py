"""Export output/v3/subtitles.srt straight from the shot definitions.

The burned-in captions and the sidecar file are generated from the same cue
table, so they can never drift apart. Cue times are shot-local; the scene index
gives the 5 s offset into the 60 s master timeline.
"""
import re, os, glob

def fmt(t: float) -> str:
    ms = int(round(t * 1000))
    h, ms = divmod(ms, 3600_000)
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"

cues = []
for path in sorted(glob.glob('src/v3/film/shots/scene*.ts')):
    scene = int(re.search(r'scene(\d+)\.ts', path).group(1))
    base = (scene - 1) * 5.0
    src = open(path).read()
    block = src.split('subtitle:', 1)
    if len(block) < 2:
        continue
    body = block[1].split('},\n  ],', 1)[0] if '},\n  ],' in block[1] else block[1]
    for m in re.finditer(r"text:\s*'((?:[^'\\]|\\.)*)'.*?t0:\s*([\d.]+),\s*t1:\s*([\d.]+)", body, re.S):
        text = m.group(1).replace("\\'", "'")
        cues.append((base + float(m.group(2)), base + float(m.group(3)), text))

cues.sort()
os.makedirs('output/v3', exist_ok=True)
with open('output/v3/subtitles.srt', 'w', encoding='utf-8') as f:
    for i, (t0, t1, text) in enumerate(cues, 1):
        f.write(f"{i}\n{fmt(t0)} --> {fmt(t1)}\n{text}\n\n")
print(f"wrote {len(cues)} cues")
