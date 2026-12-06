import React from "react";
import { LightingState, PROPS, PhoneScreenMode } from "./constants";

interface LightingProps {
  lighting: LightingState;
  phoneWorldPos: [number, number, number];
  phoneMode: PhoneScreenMode;
}

/**
 * Lean 4-light cinematic PBR film rig:
 * Combines dramatic warm-amber / cool-moonlight contrast, soft facial eye catchlights,
 * grounded floor shadows, and optimal SwiftShader CPU fragment performance.
 */
export const Lighting: React.FC<LightingProps> = ({
  lighting,
  phoneWorldPos,
  phoneMode,
}) => {
  const phoneColor =
    phoneMode === "outgoing_yesterday"
      ? "#ff8f48"
      : phoneMode === "disconnected"
      ? "#ff5544"
      : "#68cfff";

  const isAmberDominant = lighting.lanternIntensity > 0.15;

  return (
    <group>
      <fog attach="fog" args={["#070c14", 3.0, 9.2]} />

      {/* 1. Hemisphere ambient bounce */}
      <hemisphereLight
        args={[
          isAmberDominant ? "#9e8166" : "#678eb8",
          isAmberDominant ? "#2b1d13" : "#1c1816",
          lighting.ambientIntensity * 1.55,
        ]}
      />

      {/* Hide directional shadow map updates when not needed, use fast 384x384 map */}
      <directionalLight
        position={[-4.0, 2.35, 1.15]}
        intensity={isAmberDominant ? lighting.moonIntensity * 1.05 : lighting.moonIntensity * 1.38}
        color="#74aceb"
        castShadow
        shadow-mapSize-width={384}
        shadow-mapSize-height={384}
        shadow-camera-near={0.6}
        shadow-camera-far={9.0}
        shadow-camera-left={-2.4}
        shadow-camera-right={2.4}
        shadow-camera-top={2.4}
        shadow-camera-bottom={-1.4}
        shadow-bias={-0.0012}
        shadow-normalBias={0.025}
      />

      {/* 3. Subtle front-side eye catchlight directional fill (super cheap vs pointLight!) */}
      <directionalLight
        position={[1.4, 2.1, 2.8]}
        intensity={isAmberDominant ? 0.34 * lighting.lanternIntensity + 0.14 : 0.24 + lighting.overheadIntensity * 0.22}
        color={isAmberDominant ? "#e6bd94" : "#9dc0e3"}
      />

      {/* 4A. STATE A: White overhead ceiling light */}
      {lighting.overheadIntensity > 0.005 && (
        <pointLight
          position={[PROPS.ceilingLightPos[0], PROPS.ceilingLightPos[1] - 0.18, PROPS.ceilingLightPos[2] + 0.1]}
          intensity={lighting.overheadIntensity * 5.6}
          distance={7.8}
          decay={1.45}
          color="#e8f0fa"
        />
      )}

      {/* 4B. STATE B: Warm amber emergency lantern (rich wide wall wash + warm skin key) */}
      {lighting.lanternIntensity > 0.005 && (
        <>
          <pointLight
            position={[PROPS.lanternPos[0] + 0.06, PROPS.lanternPos[1] + 0.22, PROPS.lanternPos[2] + 0.10]}
            intensity={lighting.lanternIntensity * 7.2}
            distance={6.8}
            decay={1.38}
            color="#ff9934"
          />
          <pointLight
            position={[0.38, 1.44, -0.45]}
            intensity={lighting.lanternIntensity * 3.4}
            distance={4.8}
            decay={1.45}
            color="#f7ad52"
          />
        </>
      )}

      {/* 5. Active smartphone screen local bounce light (only when phone is lit!) */}
      {lighting.phoneGlow > 0.01 && phoneMode !== "off" && (
        <pointLight
          position={[phoneWorldPos[0], phoneWorldPos[1] + 0.10, phoneWorldPos[2] + 0.08]}
          intensity={lighting.phoneGlow * 1.2}
          distance={1.85}
          decay={1.75}
          color={phoneColor}
        />
      )}
    </group>
  );
};
