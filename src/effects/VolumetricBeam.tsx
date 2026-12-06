import React, { useMemo, useEffect } from "react";
import * as THREE from "three";
import { PROPS, ROOM } from "../environments/constants";

interface VolumetricBeamProps {
  moonIntensity: number;
  lanternIntensity: number;
}

/**
 * Lightweight atmospheric volumetric moonlight shafts entering the left rectangular window
 * + soft warm amber glow sphere around the portable emergency LED lantern.
 * Uses smooth analytical GLSL falloff — rich feature-film mood at almost zero SwiftShader cost!
 */
export const VolumetricBeam: React.FC<VolumetricBeamProps> = ({
  moonIntensity,
  lanternIntensity,
}) => {
  const beamMat = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color("#5b9be0") },
        uOpacity: { value: 0.08 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          // vUv.y: 1 near window source, 0 far into room
          float fadeLen = smoothstep(0.0, 0.85, vUv.y) * smoothstep(1.0, 0.90, vUv.y);
          float fadeEdge = sin(vUv.x * 3.14159265);
          fadeEdge = pow(max(fadeEdge, 0.0), 1.6);
          // Subtle window-grill light slats inside beam
          float slats = 0.82 + 0.18 * sin(vUv.x * 22.0);
          gl_FragColor = vec4(uColor, fadeLen * fadeEdge * slats * uOpacity);
        }
      `,
    });
  }, []);

  const haloMat = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color("#ff9c34") },
        uOpacity: { value: 0.25 },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vView;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec3 vNormal;
        varying vec3 vView;
        void main() {
          float ndv = clamp(abs(dot(vNormal, vView)), 0.0, 1.0);
          float glow = pow(ndv, 2.8);
          gl_FragColor = vec4(uColor, glow * uOpacity);
        }
      `,
    });
  }, []);

  useEffect(() => {
    return () => {
      beamMat.dispose();
      haloMat.dispose();
    };
  }, [beamMat, haloMat]);

  beamMat.uniforms.uOpacity.value = Math.min(0.11, moonIntensity * 0.062);
  haloMat.uniforms.uOpacity.value = Math.min(0.32, lanternIntensity * 0.24);

  return (
    <group>
      {/* Cool blue volumetric moonlight shaft sloping gently from left window across room */}
      {moonIntensity > 0.05 && (
        <group
          position={[ROOM.leftWallX + 1.05, 1.25, PROPS.windowCenter[2] - 0.12]}
          rotation={[0.08, 0.14, -Math.PI * 0.36]}
        >
          <mesh material={beamMat}>
            <planeGeometry args={[1.45, 2.55]} />
          </mesh>
          <mesh material={beamMat} rotation={[0, 0.35, 0]} position={[0, 0, -0.22]}>
            <planeGeometry args={[1.15, 2.45]} />
          </mesh>
        </group>
      )}

      {/* Soft warm amber lantern volumetric bloom haze */}
      {lanternIntensity > 0.02 && (
        <mesh
          position={[PROPS.lanternPos[0], PROPS.lanternPos[1] + 0.155, PROPS.lanternPos[2]]}
          material={haloMat}
        >
          <sphereGeometry args={[0.36, 18, 14]} />
        </mesh>
      )}
    </group>
  );
};
