import React, { useMemo, useEffect } from "react";
import * as THREE from "three";
import { hash1 } from "../utils/math";

interface DustParticlesProps {
  frame: number;
  warmMix: number; // 0 = cool moonlight blue, 1 = warm amber lantern
  opacity?: number;
}

/** Deterministic softly drifting atmospheric circular bokeh dust motes. */
export const DustParticles: React.FC<DustParticlesProps> = ({
  frame,
  warmMix,
  opacity = 0.36,
}) => {
  const COUNT = 85;
  const { geom, seeds, spriteTex } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(COUNT * 3);
    const s = new Float32Array(COUNT * 4);
    for (let i = 0; i < COUNT; i++) {
      const x = -1.8 + hash1(i * 3.1 + 1) * 3.2;
      const y = 0.62 + hash1(i * 5.7 + 2) * 1.85;
      const z = -1.35 + hash1(i * 7.3 + 3) * 2.0;
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
      s[i * 4] = x;
      s[i * 4 + 1] = y;
      s[i * 4 + 2] = z;
      s[i * 4 + 3] = hash1(i * 11.9 + 4) * Math.PI * 2;
    }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));

    // Soft radial bokeh sprite so motes are glowing organic spheres, NEVER hard squares!
    const c = document.createElement("canvas");
    c.width = 32;
    c.height = 32;
    const ctx = c.getContext("2d")!;
    const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 15);
    grad.addColorStop(0, "rgba(255,255,255,1.0)");
    grad.addColorStop(0.38, "rgba(255,255,255,0.55)");
    grad.addColorStop(0.75, "rgba(255,255,255,0.12)");
    grad.addColorStop(1, "rgba(255,255,255,0.0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 32, 32);
    const tex = new THREE.CanvasTexture(c);
    return { geom: g, seeds: s, spriteTex: tex };
  }, []);

  useEffect(() => {
    return () => {
      geom.dispose();
      spriteTex.dispose();
    };
  }, [geom, spriteTex]);

  // Smooth periodic drift over 1800 frames (loops cleanly back to frame 0!)
  const t = (frame / 1800) * Math.PI * 2;
  const posAttr = geom.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < COUNT; i++) {
    const bx = seeds[i * 4];
    const by = seeds[i * 4 + 1];
    const bz = seeds[i * 4 + 2];
    const ph = seeds[i * 4 + 3];
    posAttr.setXYZ(
      i,
      bx + Math.sin(t * 2 + ph) * 0.085,
      by + Math.cos(t * 3 + ph * 1.3) * 0.065,
      bz + Math.sin(t * 2 + ph * 0.7 + 1.2) * 0.055
    );
  }
  posAttr.needsUpdate = true;

  const col = useMemo(() => {
    const cool = new THREE.Color("#9bc8f0");
    const warm = new THREE.Color("#ffd08a");
    return cool.lerp(warm, warmMix);
  }, [warmMix]);

  return (
    <points geometry={geom}>
      <pointsMaterial
        map={spriteTex}
        color={col}
        size={0.022}
        transparent
        opacity={opacity}
        sizeAttenuation
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
};
