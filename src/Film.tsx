import React, { Suspense, useEffect, useState } from "react";
import * as THREE from "three";
import {
  AbsoluteFill,
  continueRender,
  delayRender,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { PROPS, SceneFrameState } from "./environments/constants";
import { getFilmStateAtFrame } from "./scenes/sceneDirector";
import { Apartment } from "./environments/Apartment";
import { Furniture } from "./environments/Furniture";
import { Lighting } from "./environments/Lighting";
import { Smartphone } from "./objects/Smartphone";
import { DigitalClock } from "./objects/DigitalClock";
import { EmergencyLantern } from "./objects/EmergencyLantern";
import { Aarav } from "./characters/Aarav";
import { ShadowEntity } from "./characters/ShadowEntity";
import { DustParticles } from "./effects/DustParticles";
import { VolumetricBeam } from "./effects/VolumetricBeam";
import { CameraRig } from "./cameras/CameraRig";
import { ManimOverlay } from "./effects/ManimOverlay";
import { SubtitleOverlay } from "./subtitles/SubtitleOverlay";

interface WorldProps {
  state: SceneFrameState;
  frame: number;
  onReady: () => void;
}

const ReadySignal: React.FC<{ onReady: () => void }> = ({ onReady }) => {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    gl.render(scene, camera);
    const id = requestAnimationFrame(() => {
      onReady();
    });
    return () => cancelAnimationFrame(id);
    // Run ONCE when Suspense assets mount (prevents triple rendering on every frame!)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
};

const ThreeWorld: React.FC<WorldProps> = ({ state, frame, onReady }) => {
  const phoneWorldPos: [number, number, number] = state.aarav.phoneInHand
    ? [state.aarav.pos[0] - 0.14, 1.62, state.aarav.pos[2] + 0.08]
    : PROPS.phoneDeskPos;

  const warmMix = Math.min(1, state.lighting.lanternIntensity * 1.15);

  return (
    <>
      <color attach="background" args={["#05080f"]} />
      <CameraRig cameraPose={state.camera} exposure={state.lighting.exposure} />

      <Lighting
        lighting={state.lighting}
        phoneWorldPos={phoneWorldPos}
        phoneMode={state.phoneScreen}
      />

      <Suspense fallback={null}>
        {/* Consistent Indian bachelor apartment & furniture across all 12 scenes */}
        <Apartment frame={frame} overheadIntensity={state.lighting.overheadIntensity} />
        <Furniture />

        {/* Desk Props — Digital Clock, Emergency LED Lantern, and Desk Smartphone */}
        <DigitalClock
          position={PROPS.clockPos}
          rotationY={PROPS.clockRotY}
          timeText={state.clockText}
          frame={frame}
          glitch={state.clockGlitch}
        />

        <EmergencyLantern
          position={PROPS.lanternPos}
          intensity={state.lighting.lanternIntensity}
          switchPressed={state.sceneNumber === 6 && frame % 150 >= 22 && frame % 150 <= 32}
        />

        {!state.aarav.phoneInHand && (
          <Smartphone
            position={PROPS.phoneDeskPos}
            rotation={[0, PROPS.phoneDeskRotY, 0]}
            mode={state.phoneScreen}
            frame={frame}
            vibration={state.phoneVibration}
            glitchAmount={state.phoneGlitchAmount}
          />
        )}

        {/* Character S01 — Independent Supernatural Wall Shadow */}
        <ShadowEntity pose={state.shadow} frame={frame} />

        {/* Character A01 — Rigged 3D Human Character Aarav (mounted ONCE for full film!) */}
        <Aarav
          pose={state.aarav}
          face={state.face}
          frame={frame}
          phoneMode={state.phoneScreen}
          phoneGlitch={state.phoneGlitchAmount}
        />

        {/* Atmospheric volumetric moonlight beam, amber lantern bloom & floating dust */}
        <VolumetricBeam
          moonIntensity={state.lighting.moonIntensity}
          lanternIntensity={state.lighting.lanternIntensity}
        />
        <DustParticles
          frame={frame}
          warmMix={warmMix}
          opacity={state.sceneNumber === 5 ? 0.25 : 0.44}
        />
        <ReadySignal onReady={onReady} />
      </Suspense>
    </>
  );
};

const COLOR_GRADE_STYLES: Record<SceneFrameState["colorGrade"], string> = {
  moonlight_neutral:
    "linear-gradient(180deg, rgba(14,34,58,0.16) 0%, rgba(10,18,28,0.04) 52%, rgba(28,18,12,0.12) 100%)",
  dark_moon:
    "linear-gradient(180deg, rgba(8,22,46,0.28) 0%, rgba(4,12,24,0.12) 55%, rgba(2,6,14,0.32) 100%)",
  amber_thriller:
    "linear-gradient(180deg, rgba(12,28,44,0.14) 0%, rgba(56,28,6,0.08) 48%, rgba(40,18,4,0.18) 100%)",
  twist_cold_amber:
    "linear-gradient(135deg, rgba(10,34,56,0.20) 0%, rgba(12,10,14,0.05) 50%, rgba(64,28,8,0.20) 100%)",
};

export interface FilmProps {
  overrideFrame?: number;
  hideSubtitles?: boolean;
  posterOverlay?: boolean;
}

export const Film: React.FC<FilmProps> = ({
  overrideFrame,
  hideSubtitles = false,
  posterOverlay = false,
}) => {
  const currentFrame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const frame = overrideFrame !== undefined ? overrideFrame : currentFrame;
  const state = getFilmStateAtFrame(frame);

  // Hold Remotion frame capture until aarav.glb + all PBR textures load & first WebGL pass completes
  const [readyHandle] = useState(() => delayRender("Loading 3D apartment & Aarav rig", { timeoutInMilliseconds: 90000 }));
  const readyCalledRef = React.useRef(false);
  const handleWorldReady = React.useCallback(() => {
    if (!readyCalledRef.current) {
      readyCalledRef.current = true;
      continueRender(readyHandle);
    }
  }, [readyHandle]);

  const vig = state.camera.vignette ?? 0.6;
  const scaleFactor = width / 1080;

  return (
    <AbsoluteFill style={{ backgroundColor: "#04060b", overflow: "hidden" }}>
      {/* Primary 3D Three.js / React Three Fiber Film Canvas */}
      <ThreeCanvas
        width={width}
        height={height}
        shadows
        dpr={1}
        gl={{
          antialias: false,
          preserveDrawingBuffer: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: state.lighting.exposure,
        }}
        camera={{
          fov: state.camera.fov,
          near: 0.04,
          far: 20,
          position: state.camera.pos,
        }}
      >
        <ThreeWorld state={state} frame={frame} onReady={handleWorldReady} />
      </ThreeCanvas>

      {/* Supplementary Manim-generated transparent supernatural VFX layers */}
      <ManimOverlay
        temporalOpacity={state.manimTemporalOpacity}
        temporalFrame={state.manimTemporalFrame}
        glitchOpacity={state.manimGlitchOpacity}
        glitchFrame={state.manimGlitchFrame}
        loopOpacity={state.manimLoopOpacity}
        loopFrame={state.manimLoopFrame}
      />

      {/* Subtle teal-and-amber filmic glaze (normal alpha blend; heavy grade + bloom applied in FFmpeg) */}
      <AbsoluteFill
        style={{
          background: COLOR_GRADE_STYLES[state.colorGrade],
          opacity: 0.45,
          pointerEvents: "none",
        }}
      />

      {/* Controlled optical lens vignette */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 68% 66% at 50% 48%, rgba(0,0,0,0) 38%, rgba(2,4,8,${(
            vig * 0.65
          ).toFixed(2)}) 78%, rgba(1,2,5,${Math.min(0.92, vig * 1.12).toFixed(2)}) 100%)`,
          pointerEvents: "none",
        }}
      />

      {/* Unobtrusive "NEXT NIGHT" time indicator in Scene 04 */}
      {state.timeCardOpacity > 0.01 && (
        <div
          style={{
            position: "absolute",
            top: `${Math.round(180 * scaleFactor)}px`,
            left: 0,
            right: 0,
            textAlign: "center",
            opacity: state.timeCardOpacity,
            pointerEvents: "none",
          }}
        >
          <span
            style={{
              fontFamily: "'Noto Sans', system-ui, sans-serif",
              fontSize: `${Math.round(28 * scaleFactor)}px`,
              fontWeight: 600,
              letterSpacing: `${10 * scaleFactor}px`,
              color: "rgba(226, 236, 248, 0.90)",
              textShadow: `0 ${2 * scaleFactor}px ${16 * scaleFactor}px rgba(0,0,0,0.95)`,
              borderBottom: `${1.5 * scaleFactor}px solid rgba(160, 198, 232, 0.45)`,
              paddingBottom: `${10 * scaleFactor}px`,
              paddingLeft: `${10 * scaleFactor}px`,
            }}
          >
            NEXT NIGHT
          </span>
        </div>
      )}

      {/* Synchronized Hindi/Hinglish Subtitles */}
      {!hideSubtitles && <SubtitleOverlay frame={frame} width={width} />}

      {/* Optional vertical cinematic movie poster typography (for output/thumbnail.png ONLY) */}
      {posterOverlay && (
        <AbsoluteFill
          style={{
            background:
              "linear-gradient(180deg, rgba(2,5,12,0.82) 0%, rgba(2,5,12,0.08) 32%, rgba(2,5,12,0.05) 66%, rgba(2,4,8,0.90) 100%)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            alignItems: "center",
            padding: `${Math.round(48 * scaleFactor)}px ${Math.round(64 * scaleFactor)}px ${Math.round(108 * scaleFactor)}px`,
            pointerEvents: "none",
          }}
        >
          <div style={{ textAlign: "center" }}>
            <div
              style={{
                fontFamily: "monospace",
                fontSize: `${Math.round(25 * scaleFactor)}px`,
                letterSpacing: `${8 * scaleFactor}px`,
                color: "#ff5c4a",
                fontWeight: 700,
                textShadow: "0 0 22px rgba(255,78,56,0.8)",
                marginBottom: `${Math.round(14 * scaleFactor)}px`,
              }}
            >
              11:47 PM · INCOMING CALL
            </div>
            <div
              style={{
                fontFamily: "'Noto Sans', system-ui, sans-serif",
                fontSize: `${Math.round(27 * scaleFactor)}px`,
                letterSpacing: `${13 * scaleFactor}px`,
                color: "#c8d9e8",
                fontWeight: 500,
                marginBottom: `${Math.round(4 * scaleFactor)}px`,
              }}
            >
              THE LAST
            </div>
            <div
              style={{
                fontFamily: "'Noto Sans', system-ui, sans-serif",
                fontSize: `${Math.round(92 * scaleFactor)}px`,
                lineHeight: 0.90,
                letterSpacing: `${5 * scaleFactor}px`,
                fontWeight: 900,
                color: "#f8fafc",
                textShadow:
                  "0 8px 36px rgba(0,0,0,0.95), 0 0 42px rgba(255,164,68,0.32)",
              }}
            >
              PHONE
              <br />
              <span style={{ color: "#ffbf66" }}>CALL</span>
            </div>
          </div>

          <div style={{ textAlign: "center" }}>
            <div
              style={{
                fontFamily: "'Noto Sans', system-ui, sans-serif",
                fontSize: `${Math.round(30 * scaleFactor)}px`,
                fontStyle: "italic",
                fontWeight: 600,
                letterSpacing: `${1.5 * scaleFactor}px`,
                color: "#e6eff8",
                textShadow: "0 3px 16px rgba(0,0,0,0.98)",
                marginBottom: `${Math.round(18 * scaleFactor)}px`,
              }}
            >
              &ldquo;Kal isi waqt light band mat karna.&rdquo;
            </div>
            <div
              style={{
                fontFamily: "monospace",
                fontSize: `${Math.round(22 * scaleFactor)}px`,
                letterSpacing: `${6 * scaleFactor}px`,
                color: "rgba(180,210,232,0.72)",
              }}
            >
              A 3D ANIMATED SUSPENSE SHORT
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* Scene transition blackout veil (end of Scene 03 & micro-flash at loop cut) */}
      {state.fadeBlack > 0.005 && (
        <AbsoluteFill
          style={{
            backgroundColor: "#000000",
            opacity: state.fadeBlack,
            pointerEvents: "none",
          }}
        />
      )}
    </AbsoluteFill>
  );
};
