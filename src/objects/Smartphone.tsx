import React, { useMemo, useEffect } from "react";
import * as THREE from "three";
import { PhoneScreenMode } from "../environments/constants";

interface SmartphoneProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  mode: PhoneScreenMode;
  frame: number;
  vibration?: number;
  glitchAmount?: number;
  scale?: number;
}

function drawPhoneScreen(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  mode: PhoneScreenMode,
  frame: number,
  glitchAmount: number
) {
  ctx.clearRect(0, 0, w, h);

  if (mode === "off") {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, "#0c1016");
    g.addColorStop(0.5, "#06080c");
    g.addColorStop(1, "#0d1219");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    return;
  }

  const t = frame / 30;

  if (mode === "incoming") {
    // Moody deep teal-slate lockscreen call UI — high contrast for mobile readability!
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.36, 10, w * 0.5, h * 0.45, h * 0.72);
    bg.addColorStop(0, "#123447");
    bg.addColorStop(0.55, "#081926");
    bg.addColorStop(1, "#030a10");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Status bar
    ctx.fillStyle = "rgba(215, 236, 248, 0.78)";
    ctx.font = "600 22px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("11:47", 30, 44);
    ctx.textAlign = "right";
    ctx.fillText("5G  41%", w - 30, 44);

    // Pulsing concentric caller halo rings
    const pulse = (t * 1.45) % 1;
    for (let i = 0; i < 3; i++) {
      const p = (pulse + i * 0.33) % 1;
      ctx.beginPath();
      ctx.arc(w / 2, h * 0.44, 66 + p * 98, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(96, 212, 247, ${(1 - p) * 0.50})`;
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }

    // Eerie dark silhouette avatar disc
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.44, 68, 0, Math.PI * 2);
    ctx.fillStyle = "#0a1c28";
    ctx.fill();
    ctx.strokeStyle = "rgba(130, 224, 255, 0.72)";
    ctx.lineWidth = 3;
    ctx.stroke();
    // Minimal head & shoulders icon inside circle
    ctx.fillStyle = "#5cb7d6";
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.44 - 16, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(w / 2, h * 0.44 + 34, 38, 26, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    // Primary readable text: INCOMING CALL / MY NUMBER
    ctx.textAlign = "center";
    ctx.fillStyle = "#7dd9f5";
    ctx.font = "700 30px system-ui, -apple-system, sans-serif";
    ctx.fillText("INCOMING CALL", w / 2, h * 0.16);

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 58px system-ui, -apple-system, sans-serif";
    ctx.shadowColor = "rgba(92, 208, 255, 0.45)";
    ctx.shadowBlur = 14;
    ctx.fillText("MY NUMBER", w / 2, h * 0.255);
    ctx.shadowBlur = 0;

    ctx.fillStyle = "rgba(195, 224, 238, 0.72)";
    ctx.font = "500 24px monospace";
    ctx.fillText("+91 ••••• ••847", w / 2, h * 0.305);

    // Decline (red) & Accept (green) buttons
    const btnY = h * 0.81;
    // Red decline
    ctx.beginPath();
    ctx.arc(w * 0.27, btnY, 48, 0, Math.PI * 2);
    ctx.fillStyle = "#d9383a";
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(w * 0.27, btnY + 14, 22, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();

    // Green accept (subtly pulsing)
    const gp = 1 + 0.06 * Math.sin(t * 9.0);
    ctx.beginPath();
    ctx.arc(w * 0.73, btnY, 48 * gp, 0, Math.PI * 2);
    ctx.fillStyle = "#22b85c";
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(w * 0.73, btnY - 2, 18, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();

    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.font = "600 20px system-ui, sans-serif";
    ctx.fillText("Decline", w * 0.27, btnY + 76);
    ctx.fillText("Accept", w * 0.73, btnY + 76);
  } else if (mode === "active_call") {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#0b2230");
    bg.addColorStop(1, "#040a0f");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.textAlign = "center";
    ctx.fillStyle = "#62d48f";
    ctx.font = "700 26px system-ui, sans-serif";
    ctx.fillText("CONNECTED", w / 2, h * 0.18);

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 54px system-ui, sans-serif";
    ctx.fillText("MY NUMBER", w / 2, h * 0.27);

    const sec = Math.max(1, Math.floor((frame % 300) / 30));
    ctx.fillStyle = "rgba(210, 232, 242, 0.8)";
    ctx.font = "600 30px monospace";
    ctx.fillText(`00:0${sec}`, w / 2, h * 0.34);

    // Subtle live voice waveform
    for (let i = -8; i <= 8; i++) {
      const barH = 18 + Math.abs(Math.sin(t * 14 + i * 0.85)) * 68 * (1 - Math.abs(i) / 10);
      ctx.fillStyle = "rgba(122, 215, 240, 0.78)";
      ctx.fillRect(w / 2 + i * 18 - 5, h * 0.52 - barH / 2, 10, barH);
    }

    ctx.beginPath();
    ctx.arc(w / 2, h * 0.81, 48, 0, Math.PI * 2);
    ctx.fillStyle = "#d9383a";
    ctx.fill();
  } else if (mode === "disconnected") {
    ctx.fillStyle = "#080608";
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = "center";
    ctx.fillStyle = "#e05252";
    ctx.font = "700 40px system-ui, sans-serif";
    ctx.fillText("CALL ENDED", w / 2, h * 0.46);
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.font = "600 28px system-ui, sans-serif";
    ctx.fillText("MY NUMBER", w / 2, h * 0.54);
  } else if (mode === "outgoing_yesterday") {
    // Scene 09 eerie amber-crimson-teal supernatural outgoing call interface!
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.42, 12, w * 0.5, h * 0.48, h * 0.74);
    bg.addColorStop(0, "#381c14");
    bg.addColorStop(0.5, "#170c10");
    bg.addColorStop(1, "#050408");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Status bar
    ctx.fillStyle = "rgba(255, 224, 178, 0.85)";
    ctx.font = "600 22px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("11:47", 30, 44);
    ctx.textAlign = "right";
    ctx.fillText("NO SIM  ERR", w - 30, 44);

    // Outgoing header badge
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(255, 178, 86, 0.16)";
    ctx.fillRect(w * 0.14, h * 0.11, w * 0.72, 46);
    ctx.strokeStyle = "rgba(255, 186, 98, 0.65)";
    ctx.lineWidth = 2;
    ctx.strokeRect(w * 0.14, h * 0.11, w * 0.72, 46);
    const dots = ".".repeat((Math.floor(t * 3) % 3) + 1);
    ctx.fillStyle = "#ffc470";
    ctx.font = "700 25px monospace";
    ctx.fillText(`OUTGOING CALL${dots}`, w / 2, h * 0.148);

    // Big crisp MY NUMBER
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 58px system-ui, sans-serif";
    ctx.shadowColor = "rgba(255, 150, 72, 0.55)";
    ctx.shadowBlur = 16;
    ctx.fillText("MY NUMBER", w / 2, h * 0.27);
    ctx.shadowBlur = 0;

    // Eerie pulsing reverse-ripple ring in center
    const pulse = 1 - ((t * 1.2) % 1);
    for (let i = 0; i < 3; i++) {
      const p = (pulse + i * 0.33) % 1;
      ctx.beginPath();
      ctx.arc(w / 2, h * 0.445, 36 + p * 82, 0, Math.PI * 2);
      ctx.strokeStyle = i % 2 === 0
        ? `rgba(255, 176, 84, ${(1 - p) * 0.62})`
        : `rgba(110, 224, 255, ${(1 - p) * 0.48})`;
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // CRITICAL READABLE TEXT: DESTINATION: YESTERDAY / 11:47 PM
    ctx.fillStyle = "rgba(18, 8, 12, 0.85)";
    ctx.fillRect(28, h * 0.545, w - 56, 168);
    ctx.strokeStyle = "#ff9d4d";
    ctx.lineWidth = 3;
    ctx.strokeRect(28, h * 0.545, w - 56, 168);

    ctx.fillStyle = "#ffd166";
    ctx.font = "700 24px monospace";
    ctx.fillText("DESTINATION:", w / 2, h * 0.598);

    ctx.fillStyle = "#ff6b57";
    ctx.font = "900 46px system-ui, sans-serif";
    ctx.shadowColor = "rgba(255, 80, 60, 0.6)";
    ctx.shadowBlur = 12;
    ctx.fillText("YESTERDAY", w / 2, h * 0.662);
    ctx.shadowBlur = 0;

    ctx.fillStyle = "#9ef0ff";
    ctx.font = "800 36px monospace";
    ctx.fillText("11:47 PM", w / 2, h * 0.722);

    // End call button (locked/dimmed ominous crimson)
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.855, 44, 0, Math.PI * 2);
    ctx.fillStyle = "#9e2424";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.65)";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.855 + 12, 18, Math.PI * 1.2, Math.PI * 1.8);
    ctx.stroke();
  }

  // Subtle horizontal glitch scanlines when glitchAmount > 0
  if (glitchAmount > 0.01) {
    const count = Math.floor(4 + glitchAmount * 14);
    for (let i = 0; i < count; i++) {
      const sy = ((Math.sin(frame * 37.3 + i * 19.1) * 0.5 + 0.5) * h) | 0;
      const sh = 4 + ((i * 7) % 16);
      const col = i % 2 === 0
        ? `rgba(110, 238, 255, ${glitchAmount * 0.35})`
        : `rgba(255, 92, 92, ${glitchAmount * 0.32})`;
      ctx.fillStyle = col;
      ctx.fillRect(0, sy, w, sh);
    }
  }
}

export const Smartphone: React.FC<SmartphoneProps> = ({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  mode,
  frame,
  vibration = 0,
  glitchAmount = 0,
  scale = 1,
}) => {
  const { canvas, texture } = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 480;
    c.height = 960;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return { canvas: c, texture: tex };
  }, []);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  // Synchronously paint screen for exact deterministic frame rendering
  const ctx = canvas.getContext("2d");
  if (ctx) {
    drawPhoneScreen(ctx, canvas.width, canvas.height, mode, frame, glitchAmount);
    texture.needsUpdate = true;
  }

  // Realistic high-frequency vibration rattle offset
  const vibX = vibration * Math.sin(frame * 2.85) * 0.0028;
  const vibZ = vibration * Math.cos(frame * 3.45) * 0.0022;
  const vibRotY = vibration * Math.sin(frame * 4.1) * 0.018;

  // Dimensions: 7.4cm wide x 15.6cm tall x 0.85cm thick (resting flat, screen faces +Y)
  const W = 0.074;
  const H = 0.156;
  const T = 0.0088;

  const isLit = mode !== "off";
  const emissiveTint =
    mode === "outgoing_yesterday" ? "#ffbfa0" : mode === "disconnected" ? "#ff8888" : "#d8f2ff";
  const emissiveStrength =
    mode === "off"
      ? 0
      : mode === "disconnected"
      ? 0.45
      : 1.15 + 0.08 * Math.sin((frame / 30) * 6.0);

  // Rounded chassis shape
  const bodyGeom = useMemo(() => {
    const s = new THREE.Shape();
    const r = 0.010;
    const hw = W / 2;
    const hh = H / 2;
    s.moveTo(-hw + r, -hh);
    s.lineTo(hw - r, -hh);
    s.quadraticCurveTo(hw, -hh, hw, -hh + r);
    s.lineTo(hw, hh - r);
    s.quadraticCurveTo(hw, hh, hw - r, hh);
    s.lineTo(-hw + r, hh);
    s.quadraticCurveTo(-hw, hh, -hw, hh - r);
    s.lineTo(-hw, -hh + r);
    s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
    const g = new THREE.ExtrudeGeometry(s, {
      depth: T,
      bevelEnabled: true,
      bevelThickness: 0.0012,
      bevelSize: 0.001,
      bevelSegments: 2,
    });
    g.rotateX(-Math.PI / 2);
    g.translate(0, -T / 2, 0);
    return g;
  }, []);

  useEffect(() => {
    return () => bodyGeom.dispose();
  }, [bodyGeom]);

  return (
    <group
      position={[position[0] + vibX, position[1], position[2] + vibZ]}
      rotation={[rotation[0], rotation[1] + vibRotY, rotation[2]]}
      scale={[scale, scale, scale]}
    >
      {/* Sleek matte-black anodized aluminum frame & chassis */}
      <mesh geometry={bodyGeom} castShadow receiveShadow>
        <meshStandardMaterial color="#121418" roughness={0.28} metalness={0.78} />
      </mesh>

      {/* Glossy dark front glass bezel */}
      <mesh position={[0, T / 2 + 0.0011, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[W - 0.004, H - 0.004]} />
        <meshStandardMaterial color="#050608" roughness={0.08} metalness={0.25} />
      </mesh>

      {/* Active OLED display surface */}
      <mesh position={[0, T / 2 + 0.0015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[W - 0.0075, H - 0.011]} />
        <meshStandardMaterial
          map={texture}
          emissive={isLit ? emissiveTint : "#000000"}
          emissiveMap={isLit ? texture : null}
          emissiveIntensity={emissiveStrength}
          roughness={0.14}
          metalness={0.05}
        />
      </mesh>

      {/* Dynamic front earpiece slit & pinhole camera */}
      <mesh position={[0, T / 2 + 0.0017, -H / 2 + 0.009]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.014, 0.0022]} />
        <meshBasicMaterial color="#040507" />
      </mesh>

      {/* Rear triple camera bump (visible when held to ear in Scenes 02, 10, 11, 12!) */}
      <mesh position={[-W * 0.22, -T / 2 - 0.0022, -H * 0.30]} castShadow>
        <boxGeometry args={[0.028, 0.0032, 0.036]} />
        <meshStandardMaterial color="#0d0f13" roughness={0.2} metalness={0.85} />
      </mesh>
      {[
        [-W * 0.28, -H * 0.35],
        [-W * 0.28, -H * 0.25],
        [-W * 0.15, -H * 0.30],
      ].map(([lx, lz], i) => (
        <mesh key={i} position={[lx, -T / 2 - 0.004, lz]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.0048, 0.0048, 0.0012, 14]} />
          <meshStandardMaterial color="#1a2432" roughness={0.08} metalness={0.95} />
        </mesh>
      ))}

      {/* Subtle side power & volume buttons */}
      <mesh position={[W / 2 + 0.0012, 0, -0.018]}>
        <boxGeometry args={[0.0015, 0.0028, 0.018]} />
        <meshStandardMaterial color="#2a2f38" roughness={0.3} metalness={0.85} />
      </mesh>
      <mesh position={[-W / 2 - 0.0012, 0, -0.024]}>
        <boxGeometry args={[0.0015, 0.0028, 0.026]} />
        <meshStandardMaterial color="#2a2f38" roughness={0.3} metalness={0.85} />
      </mesh>
    </group>
  );
};
