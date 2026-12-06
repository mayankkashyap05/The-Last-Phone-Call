import React from "react";
import { Img, staticFile } from "remotion";

interface ManimOverlayProps {
  temporalOpacity: number;
  temporalFrame: number; // 1..90
  glitchOpacity: number;
  glitchFrame: number;   // 1..60
  loopOpacity: number;
  loopFrame: number;     // 1..45
}

const pad4 = (n: number): string => String(Math.max(1, n)).padStart(4, "0");

/**
 * Composites transparent RGBA image sequences rendered by Manim Community v0.22.1:
 * - temporal_distortion: concentric organic cyan/amber refraction ripples around phone
 * - phone_glitch: subtle chromatic scanline interference bars
 * - time_loop: backward-sweeping subtle clock-tick rewind filaments for seamless loop
 */
export const ManimOverlay: React.FC<ManimOverlayProps> = ({
  temporalOpacity,
  temporalFrame,
  glitchOpacity,
  glitchFrame,
  loopOpacity,
  loopFrame,
}) => {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        overflow: "hidden",
      }}
    >
      {temporalOpacity > 0.01 && (
        <Img
          src={staticFile(`effects/temporal_distortion/frame_${pad4(((temporalFrame - 1) % 90) + 1)}.png`)}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            opacity: temporalOpacity,
            mixBlendMode: "screen",
          }}
        />
      )}
      {glitchOpacity > 0.01 && (
        <Img
          src={staticFile(`effects/phone_glitch/frame_${pad4(((glitchFrame - 1) % 60) + 1)}.png`)}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            opacity: glitchOpacity,
            mixBlendMode: "screen",
          }}
        />
      )}
      {loopOpacity > 0.01 && (
        <Img
          src={staticFile(`effects/time_loop/frame_${pad4(((loopFrame - 1) % 45) + 1)}.png`)}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            opacity: loopOpacity,
            mixBlendMode: "screen",
          }}
        />
      )}
    </div>
  );
};
