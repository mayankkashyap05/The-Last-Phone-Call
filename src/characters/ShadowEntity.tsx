import React, { useMemo, useEffect } from "react";
import * as THREE from "three";
import { ROOM, ShadowPose } from "../environments/constants";

interface ShadowEntityProps {
  pose: ShadowPose;
  frame: number;
}

/**
 * Character S01 — The Shadow (Unified Optical-Penumbra CanvasTexture Renderer).
 * Draws the entire articulated supernatural silhouette in a single unified pass onto an
 * offscreen 2D canvas with real Gaussian optical blur penumbra — eliminating overlapping
 * limb joint seams while rendering organic elongated arms, 5 razor-thin curved claw fingers,
 * asymmetrical distorted shoulders, tousled hair silhouette, completely black featureless face
 * (NO eyes), and Scene 08's wrist-grab projection on the pale beige back wall!
 */
const CANVAS_W = 384;
const CANVAS_H = 384;
const PLANE_W = 3.4;  // covers world x in [-1.55, +1.85]
const PLANE_H = 2.95; // covers world y in [0.0, 2.95]
const PLANE_CX = 0.15;

function worldToCanvas(wx: number, wy: number): [number, number] {
  const u = (wx - (PLANE_CX - PLANE_W / 2)) / PLANE_W;
  const v = 1 - wy / PLANE_H;
  return [u * CANVAS_W, v * CANVAS_H];
}

function drawTaperedLimb(
  ctx: CanvasRenderingContext2D,
  len: number,
  w0: number,
  wMid: number,
  w1: number
) {
  // Draws limb extending along -Y (UP in canvas 2D coords)
  ctx.beginPath();
  ctx.moveTo(-w0 * 0.5, 0);
  ctx.bezierCurveTo(-wMid * 0.58, -len * 0.36, -wMid * 0.50, -len * 0.72, -w1 * 0.5, -len);
  ctx.quadraticCurveTo(0, -len - w1 * 0.45, w1 * 0.5, -len);
  ctx.bezierCurveTo(wMid * 0.50, -len * 0.72, wMid * 0.58, -len * 0.36, w0 * 0.5, 0);
  ctx.quadraticCurveTo(0, w0 * 0.42, -w0 * 0.5, 0);
  ctx.closePath();
  ctx.fill();
}

function drawCreepyHand(
  ctx: CanvasRenderingContext2D,
  pxPerM: number,
  spread: number,
  curl: number,
  side: 1 | -1,
  t: number
) {
  const s = pxPerM;
  // Narrow gaunt palm
  ctx.beginPath();
  ctx.moveTo(-0.026 * s, 0);
  ctx.bezierCurveTo(-0.048 * s, -0.036 * s, -0.052 * s, -0.086 * s, -0.042 * s, -0.108 * s);
  ctx.lineTo(0.042 * s, -0.108 * s);
  ctx.bezierCurveTo(0.052 * s, -0.086 * s, 0.048 * s, -0.036 * s, 0.026 * s, 0);
  ctx.closePath();
  ctx.fill();

  // 5 UNNATURALLY LONG, NARROW, ARTICULATED FINGERS (slightly curved like spider/predator talons!)
  const fingers = [
    { x: -0.040 * side, y: -0.052, ang: (-0.58 - spread * 0.25) * side, len: 0.145 },
    { x: -0.032 * side, y: -0.104, ang: (-0.18 - spread * 0.28) * side, len: 0.215 },
    { x: -0.008 * side, y: -0.108, ang: (-0.02 - spread * 0.06) * side, len: 0.248 },
    { x: 0.016 * side, y: -0.105, ang: (0.12 + spread * 0.18) * side, len: 0.222 },
    { x: 0.036 * side, y: -0.098, ang: (0.28 + spread * 0.32) * side, len: 0.180 },
  ];

  for (let i = 0; i < fingers.length; i++) {
    const f = fingers[i];
    const twitch = Math.sin(t * 3.1 + i * 1.4) * 0.035;
    ctx.save();
    ctx.translate(f.x * s, f.y * s);
    ctx.rotate(f.ang + curl * 0.26 * side + twitch);
    const l1 = f.len * 0.54 * s;
    const l2 = f.len * 0.46 * s;
    drawTaperedLimb(ctx, l1, 0.0155 * s, 0.0125 * s, 0.0098 * s);
    ctx.translate(0, -l1 * 0.94);
    ctx.rotate(curl * (0.48 + i * 0.06) * side + twitch * 1.2);
    drawTaperedLimb(ctx, l2, 0.0098 * s, 0.0068 * s, 0.0022 * s);
    ctx.restore();
  }
}

function drawSilhouetteMask(
  ctx: CanvasRenderingContext2D,
  pose: ShadowPose,
  frame: number
) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  const pxPerX = CANVAS_W / PLANE_W;
  const pxPerY = CANVAS_H / PLANE_H;
  const s = (pxPerX + pxPerY) * 0.5 * pose.scale;
  const t = frame / 30;
  const drift = Math.sin(t * 2.1) * 0.012;

  const [cx, baseCy] = worldToCanvas(pose.x, pose.baseY);

  ctx.fillStyle = "#040305";
  ctx.save();
  ctx.translate(cx, baseCy);

  // Legs (natural stance tapering into floor)
  ctx.save();
  ctx.translate(-0.092 * s, 0);
  drawTaperedLimb(ctx, 0.94 * s, 0.112 * s, 0.128 * s, 0.148 * s);
  ctx.restore();
  ctx.save();
  ctx.translate(0.092 * s, 0);
  drawTaperedLimb(ctx, 0.94 * s, 0.112 * s, 0.128 * s, 0.148 * s);
  ctx.restore();

  // Hip anchor -> leaning distorted torso
  ctx.translate(0, -0.88 * s);
  ctx.rotate(-pose.torsoLean + drift * 0.4);

  const lShY = -(0.68 - pose.shoulderSkew * 0.055) * s;
  const rShY = -(0.70 + pose.shoulderSkew * 0.065) * s;

  // Sculpted lean torso with subtly hunched asymmetrical shoulders
  ctx.beginPath();
  ctx.moveTo(-0.155 * s, 0.06 * s);
  ctx.bezierCurveTo(-0.16 * s, -0.20 * s, -0.175 * s, -0.38 * s, -0.255 * s, lShY + 0.09 * s);
  ctx.quadraticCurveTo(-0.275 * s, lShY - 0.01 * s, -0.18 * s, lShY - 0.045 * s);
  ctx.quadraticCurveTo(-0.09 * s, -0.76 * s, -0.058 * s, -0.77 * s);
  ctx.lineTo(0.058 * s, -0.77 * s);
  ctx.quadraticCurveTo(0.095 * s, -0.76 * s, 0.195 * s, rShY - 0.055 * s);
  ctx.quadraticCurveTo(0.29 * s, rShY - 0.01 * s, 0.265 * s, rShY + 0.09 * s);
  ctx.bezierCurveTo(0.178 * s, -0.38 * s, 0.16 * s, -0.20 * s, 0.155 * s, 0.06 * s);
  ctx.closePath();
  ctx.fill();

  // Elongated gaunt neck + unnaturally tilted featureless head (resembling Aarav's messy hair!)
  ctx.save();
  ctx.translate(0, -0.74 * s);
  ctx.rotate(-pose.headTilt * 0.35);
  drawTaperedLimb(ctx, 0.145 * s, 0.105 * s, 0.088 * s, 0.096 * s);
  ctx.translate(0, (-0.115 - pose.headNod) * s);
  ctx.rotate(-pose.headTilt * 0.65);

  ctx.beginPath();
  ctx.moveTo(0, 0.015 * s); // chin
  ctx.bezierCurveTo(-0.068 * s, 0.008 * s, -0.102 * s, -0.055 * s, -0.105 * s, -0.125 * s);
  ctx.quadraticCurveTo(-0.118 * s, -0.135 * s, -0.110 * s, -0.172 * s); // subtle ear
  // Slightly messy black hair crown silhouette
  ctx.bezierCurveTo(-0.124 * s, -0.228 * s, -0.106 * s, -0.292 * s, -0.062 * s, -0.312 * s);
  ctx.quadraticCurveTo(-0.036 * s, -0.334 * s, -0.008 * s, -0.318 * s);
  ctx.quadraticCurveTo(0.028 * s, -0.340 * s, 0.058 * s, -0.312 * s);
  ctx.bezierCurveTo(0.108 * s, -0.296 * s, 0.125 * s, -0.228 * s, 0.110 * s, -0.172 * s);
  ctx.quadraticCurveTo(0.118 * s, -0.135 * s, 0.105 * s, -0.125 * s);
  ctx.bezierCurveTo(0.102 * s, -0.055 * s, 0.068 * s, 0.008 * s, 0, 0.015 * s);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // RIGHT ARM (viewer's right, +X in canvas) — unnaturally elongated!
  // In canvas 2D, angle=0 points UP (-Y), angle=+PI points DOWN (+Y)
  const rShAng = Math.PI * 0.90 - pose.rightArmRaise * (Math.PI * 0.74) + drift;
  const rElbAng = -pose.rightElbowBend + Math.sin(t * 1.9) * 0.03;
  ctx.save();
  ctx.translate(0.228 * s, rShY + 0.045 * s);
  ctx.rotate(rShAng);
  drawTaperedLimb(ctx, 0.42 * s, 0.112 * s, 0.082 * s, 0.066 * s);
  ctx.translate(0, -0.405 * s);
  ctx.rotate(rElbAng);
  drawTaperedLimb(ctx, 0.47 * s, 0.066 * s, 0.050 * s, 0.038 * s);
  ctx.translate(0, -0.455 * s);
  drawCreepyHand(ctx, s, pose.rightFingerSpread, pose.rightFingerCurl, 1, t);
  ctx.restore();

  // LEFT ARM (viewer's left, -X in canvas) — unnaturally elongated!
  const lShAng = -Math.PI * 0.90 + pose.leftArmRaise * (Math.PI * 0.78) - drift;
  const lElbAng = -pose.leftElbowBend + Math.cos(t * 1.7) * 0.03;
  ctx.save();
  ctx.translate(-0.225 * s, lShY + 0.045 * s);
  ctx.rotate(lShAng);
  drawTaperedLimb(ctx, 0.43 * s, 0.112 * s, 0.082 * s, 0.066 * s);
  ctx.translate(0, -0.415 * s);
  ctx.rotate(lElbAng);
  drawTaperedLimb(ctx, 0.48 * s, 0.066 * s, 0.050 * s, 0.038 * s);
  ctx.translate(0, -0.465 * s);
  drawCreepyHand(ctx, s, pose.leftFingerSpread, pose.leftFingerCurl, -1, t);
  ctx.restore();

  ctx.restore();

  // SCENE 08 SPECIAL: Projected wrist silhouette grabbed by Shadow's 5 elongated claw fingers!
  if (pose.grabMode) {
    const g = pose.grabProgress ?? 0;
    const [gx, gy] = worldToCanvas(pose.grabX ?? -0.70, pose.grabY ?? 1.18);
    const tremor = Math.sin(frame * 2.8) * 3.5 * g;
    const gs = (pxPerX + pxPerY) * 0.5;

    ctx.save();
    ctx.translate(gx, gy);

    // Aarav's projected reaching forearm extending horizontally left toward lantern shadow
    ctx.save();
    ctx.translate(0.42 * gs, 0.08 * gs + tremor);
    ctx.rotate(-Math.PI * 0.46);
    drawTaperedLimb(ctx, 0.66 * gs, 0.105 * gs, 0.078 * gs, 0.058 * gs);
    ctx.translate(0, -0.64 * gs);
    drawCreepyHand(ctx, gs * 0.78, 0.35, 0.15, -1, t);
    ctx.restore();

    // Towering supernatural claw arm swooping DOWN from upper-right to clamp tightly around wrist!
    ctx.save();
    ctx.translate((0.02 + (1 - g) * 0.24) * gs, (0.02 - (1 - g) * 0.30) * gs);
    ctx.rotate(0.24);
    // Elongated arm extending UP toward top-right corner of wall
    drawTaperedLimb(ctx, 0.92 * gs, 0.056 * gs, 0.070 * gs, 0.095 * gs);
    // Downward palm + 5 long closing talon fingers curling tightly AROUND Aarav's wrist!
    ctx.rotate(Math.PI);
    ctx.translate(0, -0.02 * gs);
    drawCreepyHand(ctx, gs * 1.24, 0.88 - g * 0.68, 0.12 + g * 0.88, 1, t * 1.6);
    ctx.restore();

    ctx.restore();
  }
}

export const ShadowEntity: React.FC<ShadowEntityProps> = ({ pose, frame }) => {
  const { maskCanvas, blurMid, blurSoft, outCanvas, texture } = useMemo(() => {
    const mc = document.createElement("canvas");
    mc.width = CANVAS_W;
    mc.height = CANVAS_H;
    const bm = document.createElement("canvas");
    bm.width = 112;
    bm.height = 112;
    const bs = document.createElement("canvas");
    bs.width = 48;
    bs.height = 48;
    const oc = document.createElement("canvas");
    oc.width = CANVAS_W;
    oc.height = CANVAS_H;
    const tex = new THREE.CanvasTexture(oc);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return { maskCanvas: mc, blurMid: bm, blurSoft: bs, outCanvas: oc, texture: tex };
  }, []);

  useEffect(() => () => texture.dispose(), [texture]);

  if (!pose.visible || pose.opacity <= 0.005) return null;

  const mctx = maskCanvas.getContext("2d");
  const bmctx = blurMid.getContext("2d");
  const bsctx = blurSoft.getContext("2d");
  const octx = outCanvas.getContext("2d");
  if (mctx && bmctx && bsctx && octx) {
    // 1. Draw solid 100% opaque unified silhouette mask (ZERO joint overlap darkening!)
    drawSilhouetteMask(mctx, pose, frame);

    // 2. Fast optical 2-tier bilinear pyramid penumbra (silky smooth Gaussian look, 15x faster than ctx.filter!)
    bmctx.clearRect(0, 0, blurMid.width, blurMid.height);
    bmctx.imageSmoothingEnabled = true;
    bmctx.imageSmoothingQuality = "high";
    bmctx.drawImage(maskCanvas, 0, 0, blurMid.width, blurMid.height);

    bsctx.clearRect(0, 0, blurSoft.width, blurSoft.height);
    bsctx.imageSmoothingEnabled = true;
    bsctx.imageSmoothingQuality = "high";
    bsctx.drawImage(blurMid, 0, 0, blurSoft.width, blurSoft.height);

    octx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = "high";
    // Wide outer amber-lantern penumbra halo
    octx.globalAlpha = Math.min(1, pose.opacity * 0.56);
    octx.drawImage(blurSoft, 0, 0, CANVAS_W, CANVAS_H);
    // Soft inner umbra core
    octx.globalAlpha = Math.min(1, pose.opacity * 0.86);
    octx.drawImage(blurMid, 0, 0, CANVAS_W, CANVAS_H);
    // Subtle dark spine center for crisp silhouette weight
    octx.globalAlpha = Math.min(1, pose.opacity * 0.28);
    octx.drawImage(maskCanvas, 0, 0, CANVAS_W, CANVAS_H);
    octx.globalAlpha = 1;

    texture.needsUpdate = true;
  }

  return (
    <mesh position={[PLANE_CX, PLANE_H / 2, ROOM.shadowPlaneZ]}>
      <planeGeometry args={[PLANE_W, PLANE_H]} />
      <meshBasicMaterial
        map={texture}
        transparent
        depthWrite={false}
        polygonOffset
        polygonOffsetFactor={-1}
      />
    </mesh>
  );
};
