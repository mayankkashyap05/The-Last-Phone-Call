import * as THREE from 'three';
import type { Shot } from './types';

/**
 * Burned-in subtitles. Rendered to a 2D canvas once per frame *only when the
 * displayed cue changes*, then composited over the graded image. The same cue
 * data is exported to output/v3/subtitles.srt, so Burned-in and sidecar text
 * can never drift apart.
 */
export class SubtitleLayer {
  canvas = document.createElement('canvas');
  texture: THREE.CanvasTexture;
  private ctx: CanvasRenderingContext2D;
  private lastKey = '';
  private w: number;
  private h: number;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.canvas.width = w;
    this.canvas.height = h;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.premultiplyAlpha = false;
    this.texture.generateMipmaps = false;
    this.texture.minFilter = THREE.LinearFilter;
  }

  render(shot: Shot, lt: number) {
    const cue = (shot.subtitle ?? []).find((c) => lt >= c.t0 && lt < c.t1);
    const key = cue ? `${shot.id}|${cue.text}` : `${shot.id}|-`;
    if (key === this.lastKey) return;
    this.lastKey = key;
    const c = this.ctx;
    c.clearRect(0, 0, this.w, this.h);
    if (!cue) {
      this.texture.needsUpdate = true;
      return;
    }
    // wrap the line to a comfortable measure for a 9:16 mobile frame
    const scale = this.w / 1080;
    const fontSize = 44 * scale;
    const maxWidth = this.w * 0.82;
    c.font = `600 ${fontSize}px "DejaVu Sans", system-ui, sans-serif`;
    const words = cue.text.split(' ');
    const lines: string[] = [];
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (c.measureText(test).width > maxWidth) {
        if (line) lines.push(line);
        line = word;
      } else line = test;
    }
    if (line) lines.push(line);

    const lineH = fontSize * 1.32;
    const boxH = lines.length * lineH + 26 * scale;
    const baseY = this.h * 0.795;
    // subtle scrim so text stays legible over bright lantern light
    const grad = c.createLinearGradient(0, baseY - boxH, 0, baseY + 20 * scale);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.42)');
    c.fillStyle = grad;
    c.fillRect(0, baseY - boxH, this.w, boxH + 20 * scale);

    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const highlights = cue.highlight ?? [];
    lines.forEach((text, i) => {
      const y = baseY - (lines.length - 1 - i) * lineH;
      c.save();
      c.shadowColor = 'rgba(0,0,0,0.85)';
      c.shadowBlur = 12 * scale;
      c.lineWidth = 7 * scale;
      c.strokeStyle = 'rgba(0,0,0,0.55)';
      c.strokeText(text, this.w / 2, y);
      // word-level highlight tint
      if (highlights.length) {
        const parts = text.split(' ');
        const widths = parts.map((p) => c.measureText(p + ' ').width);
        const total = widths.reduce((a, b) => a + b, 0) - c.measureText(' ').width;
        let x = this.w / 2 - total / 2;
        parts.forEach((p, idx) => {
          const isHi = highlights.some((hl) => p.toLowerCase().includes(hl.toLowerCase()));
          c.fillStyle = isHi ? '#ffd24a' : '#f5f0e6';
          c.fillText(p, x + widths[idx] / 2 - c.measureText(' ').width / 2 + c.measureText(' ').width / 2, y);
          x += widths[idx];
        });
      } else {
        c.fillStyle = '#f5f0e6';
        c.fillText(text, this.w / 2, y);
      }
      c.restore();
    });
    this.texture.needsUpdate = true;
  }
}
