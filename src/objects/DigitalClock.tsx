import React, { useMemo, useEffect } from "react";
import * as THREE from "three";
import { ClockText } from "../environments/constants";

interface DigitalClockProps {
  position: [number, number, number];
  rotationY?: number;
  timeText: ClockText;
  frame: number;
  glitch?: number;
}

// 7-segment digit map: [a(top), b(tr), c(br), d(bot), e(bl), f(tl), g(mid)]
const SEG_MAP: Record<string, number[]> = {
  "0": [1, 1, 1, 1, 1, 1, 0],
  "1": [0, 1, 1, 0, 0, 0, 0],
  "4": [0, 1, 1, 0, 0, 1, 1],
  "6": [1, 0, 1, 1, 1, 1, 1],
  "7": [1, 1, 1, 0, 0, 0, 0],
  "8": [1, 1, 1, 1, 1, 1, 1],
};

function drawSevenSegDigit(
  ctx: CanvasRenderingContext2D,
  digit: string,
  x: number,
  y: number,
  w: number,
  h: number,
  thick: number,
  onColor: string,
  offColor: string
) {
  const segs = SEG_MAP[digit] || SEG_MAP["8"];
  const hh = h / 2;
  const g = thick * 0.28;

  const drawH = (sx: number, sy: number, sw: number, on: boolean) => {
    ctx.fillStyle = on ? onColor : offColor;
    ctx.beginPath();
    ctx.moveTo(sx + g, sy);
    ctx.lineTo(sx + sw - g, sy);
    ctx.lineTo(sx + sw - g - thick * 0.42, sy + thick / 2);
    ctx.lineTo(sx + g + thick * 0.42, sy + thick / 2);
    ctx.lineTo(sx + g, sy);
    ctx.moveTo(sx + g, sy);
    ctx.lineTo(sx + g + thick * 0.42, sy - thick / 2);
    ctx.lineTo(sx + sw - g - thick * 0.42, sy - thick / 2);
    ctx.lineTo(sx + sw - g, sy);
    ctx.fill();
  };

  const drawV = (sx: number, sy: number, sh: number, on: boolean) => {
    ctx.fillStyle = on ? onColor : offColor;
    ctx.beginPath();
    ctx.moveTo(sx, sy + g);
    ctx.lineTo(sx + thick / 2, sy + g + thick * 0.42);
    ctx.lineTo(sx + thick / 2, sy + sh - g - thick * 0.42);
    ctx.lineTo(sx, sy + sh - g);
    ctx.lineTo(sx - thick / 2, sy + sh - g - thick * 0.42);
    ctx.lineTo(sx - thick / 2, sy + g + thick * 0.42);
    ctx.closePath();
    ctx.fill();
  };

  drawH(x, y, w, !!segs[0]);
  drawV(x + w, y, hh, !!segs[1]);
  drawV(x + w, y + hh, hh, !!segs[2]);
  drawH(x, y + h, w, !!segs[3]);
  drawV(x, y + hh, hh, !!segs[4]);
  drawV(x, y, hh, !!segs[5]);
  drawH(x, y + hh, w, !!segs[6]);
}

export const DigitalClock: React.FC<DigitalClockProps> = ({
  position,
  rotationY = 0,
  timeText,
  frame,
  glitch = 0,
}) => {
  const { canvas, texture } = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 224;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return { canvas: c, texture: t };
  }, []);

  useEffect(() => () => texture.dispose(), [texture]);

  const ctx = canvas.getContext("2d");
  if (ctx) {
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = "#08090c";
    ctx.fillRect(0, 0, w, h);

    // Subtle matte acrylic gloss sheen
    const sh = ctx.createLinearGradient(0, 0, w, h);
    sh.addColorStop(0, "rgba(255,255,255,0.04)");
    sh.addColorStop(0.5, "rgba(0,0,0,0)");
    sh.addColorStop(1, "rgba(255,255,255,0.02)");
    ctx.fillStyle = sh;
    ctx.fillRect(0, 0, w, h);

    const onCol = glitch > 0.2 ? "#ff6854" : "#ff4d3d";
    const offCol = "rgba(65, 22, 18, 0.24)";
    const gx = glitch > 0.1 ? Math.sin(frame * 41) * 10 * glitch : 0;

    ctx.save();
    ctx.shadowColor = "rgba(255, 72, 52, 0.85)";
    ctx.shadowBlur = 16;

    const d = timeText.replace(":", "");
    const dw = 68;
    const dh = 128;
    const thick = 16;
    const topY = 48;

    drawSevenSegDigit(ctx, d[0], 32 + gx, topY, dw, dh, thick, onCol, offCol);
    drawSevenSegDigit(ctx, d[1], 122 + gx, topY, dw, dh, thick, onCol, offCol);

    // Blinking colon every 0.5s
    const colonOn = Math.floor(frame / 15) % 2 === 0 || glitch > 0.1;
    ctx.fillStyle = colonOn ? onCol : offCol;
    ctx.beginPath();
    ctx.arc(218 + gx, topY + dh * 0.30, 8, 0, Math.PI * 2);
    ctx.arc(218 + gx, topY + dh * 0.70, 8, 0, Math.PI * 2);
    ctx.fill();

    drawSevenSegDigit(ctx, d[2], 246 + gx, topY, dw, dh, thick, onCol, offCol);
    drawSevenSegDigit(ctx, d[3], 338 + gx, topY, dw, dh, thick, onCol, offCol);

    // PM indicator
    ctx.font = "800 32px monospace";
    ctx.fillStyle = onCol;
    ctx.fillText("PM", 432 + gx, topY + 42);
    ctx.font = "600 18px monospace";
    ctx.fillStyle = "rgba(255,140,120,0.45)";
    ctx.fillText("ALM", 432 + gx, topY + 118);

    ctx.restore();
    texture.needsUpdate = true;
  }

  // Small sleek white digital bedside clock: 14.5cm wide x 6.8cm tall x 5.2cm deep
  const W = 0.148;
  const H = 0.068;
  const D = 0.052;

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Small rubber feet */}
      {[-W * 0.36, W * 0.36].map((fx, i) => (
        <mesh key={i} position={[fx, 0.002, 0]}>
          <boxGeometry args={[0.018, 0.004, D * 0.72]} />
          <meshStandardMaterial color="#2b2c30" roughness={0.9} />
        </mesh>
      ))}
      {/* Small white matte plastic body */}
      <mesh position={[0, H / 2 + 0.003, 0]} castShadow receiveShadow>
        <boxGeometry args={[W, H, D]} />
        <meshStandardMaterial color="#e6e4de" roughness={0.42} metalness={0.04} />
      </mesh>
      {/* Top snooze/set button */}
      <mesh position={[0, H + 0.0048, 0]}>
        <boxGeometry args={[0.046, 0.004, 0.018]} />
        <meshStandardMaterial color="#d2cfc8" roughness={0.5} />
      </mesh>
      {/* Recessed dark acrylic LED bezel & screen (faces +Z) */}
      <mesh position={[0, H / 2 + 0.003, D / 2 + 0.0007]}>
        <planeGeometry args={[W - 0.012, H - 0.012]} />
        <meshStandardMaterial
          map={texture}
          emissive="#ff4d3d"
          emissiveMap={texture}
          emissiveIntensity={1.65}
          roughness={0.14}
          metalness={0.1}
        />
      </mesh>
    </group>
  );
};
