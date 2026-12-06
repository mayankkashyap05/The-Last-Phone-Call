import React, { useMemo } from "react";
import * as THREE from "three";
import { useLoader } from "@react-three/fiber";
import { staticFile } from "remotion";
import { DESK, PROPS } from "./constants";

/**
 * Reusable Indian bachelor apartment furniture with identical world coordinates across all 12 scenes:
 * - Dark teak wooden study desk with side drawer unit, beveled top, cable gap
 * - Classic wooden study chair
 * - Single bed with dark grey rumpled bedding & pillow
 * - Grounded bachelor desk details (notebook, pen, ceramic chai mug)
 */
export const Furniture: React.FC = () => {
  const [woodAlbedo, woodBump, beddingAlbedo] = useLoader(THREE.TextureLoader, [
    staticFile("textures/wood_desk_albedo.jpg"),
    staticFile("textures/wood_desk_bump.jpg"),
    staticFile("textures/bedding_grey_albedo.jpg"),
  ]);

  useMemo(() => {
    woodAlbedo.colorSpace = THREE.SRGBColorSpace;
    beddingAlbedo.colorSpace = THREE.SRGBColorSpace;
    woodAlbedo.wrapS = woodAlbedo.wrapT = THREE.RepeatWrapping;
    woodBump.wrapS = woodBump.wrapT = THREE.RepeatWrapping;
    beddingAlbedo.wrapS = beddingAlbedo.wrapT = THREE.RepeatWrapping;
    beddingAlbedo.repeat.set(1.5, 2.0);
  }, [woodAlbedo, woodBump, beddingAlbedo]);

  const dx = DESK.x;
  const dz = DESK.z;
  const dw = DESK.width;
  const dd = DESK.depth;
  const dy = DESK.topY;
  const dt = DESK.thickness;

  return (
    <group>
      {/* === DARK WOODEN STUDY DESK === */}
      <group position={[dx, 0, dz]}>
        {/* Main tabletop slab (top strictly at y = DESK.topY = 0.76) */}
        <mesh position={[0, dy - dt / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[dw, dt, dd]} />
          <meshStandardMaterial
            map={woodAlbedo}
            bumpMap={woodBump}
            bumpScale={0.004}
            roughness={0.36}
            metalness={0.06}
          />
        </mesh>
        {/* Subtle front apron rail */}
        <mesh position={[0, dy - dt - 0.03, -dd / 2 + 0.04]} castShadow receiveShadow>
          <boxGeometry args={[dw - 0.08, 0.06, 0.025]} />
          <meshStandardMaterial map={woodAlbedo} roughness={0.48} />
        </mesh>
        {/* Left side panel / legs */}
        <mesh position={[-dw / 2 + 0.032, (dy - dt) / 2, -dd / 2 + 0.04]} castShadow receiveShadow>
          <boxGeometry args={[0.048, dy - dt, 0.048]} />
          <meshStandardMaterial map={woodAlbedo} roughness={0.5} />
        </mesh>
        <mesh position={[-dw / 2 + 0.032, (dy - dt) / 2, dd / 2 - 0.04]} castShadow receiveShadow>
          <boxGeometry args={[0.048, dy - dt, 0.048]} />
          <meshStandardMaterial map={woodAlbedo} roughness={0.5} />
        </mesh>
        {/* Left side pedestal drawer box */}
        <mesh position={[-dw / 2 + 0.19, dy - dt - 0.22, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.32, 0.42, dd - 0.06]} />
          <meshStandardMaterial map={woodAlbedo} roughness={0.46} />
        </mesh>
        {/* 2 drawer front seams & matte metal pulls */}
        {[-0.12, -0.31].map((dry, i) => (
          <group key={i} position={[-dw / 2 + 0.19, dy - dt + dry, dd / 2 - 0.024]}>
            <mesh>
              <boxGeometry args={[0.29, 0.165, 0.012]} />
              <meshStandardMaterial map={woodAlbedo} roughness={0.42} />
            </mesh>
            <mesh position={[0, 0, 0.014]}>
              <boxGeometry args={[0.075, 0.01, 0.012]} />
              <meshStandardMaterial color="#1f2126" roughness={0.32} metalness={0.82} />
            </mesh>
          </group>
        ))}
        {/* Right sturdy wooden legs + stretcher bar */}
        <mesh position={[dw / 2 - 0.032, (dy - dt) / 2, -dd / 2 + 0.04]} castShadow receiveShadow>
          <boxGeometry args={[0.048, dy - dt, 0.048]} />
          <meshStandardMaterial map={woodAlbedo} roughness={0.5} />
        </mesh>
        <mesh position={[dw / 2 - 0.032, (dy - dt) / 2, dd / 2 - 0.04]} castShadow receiveShadow>
          <boxGeometry args={[0.048, dy - dt, 0.048]} />
          <meshStandardMaterial map={woodAlbedo} roughness={0.5} />
        </mesh>
        <mesh position={[dw / 2 - 0.032, 0.14, 0]}>
          <boxGeometry args={[0.032, 0.036, dd - 0.10]} />
          <meshStandardMaterial map={woodAlbedo} roughness={0.52} />
        </mesh>
        {/* Back lower footrest stretcher */}
        <mesh position={[0, 0.14, -dd / 2 + 0.04]}>
          <boxGeometry args={[dw - 0.08, 0.036, 0.032]} />
          <meshStandardMaterial map={woodAlbedo} roughness={0.52} />
        </mesh>

        {/* Subtle grounded desk props */}
        {/* Closed dark notebook + pen (back-right corner of desk) */}
        <group position={[0.42, dy + 0.008, -0.15]} rotation={[0, -0.22, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.16, 0.015, 0.22]} />
            <meshStandardMaterial color="#1f252d" roughness={0.78} />
          </mesh>
          <mesh position={[0.002, 0, 0]}>
            <boxGeometry args={[0.152, 0.011, 0.212]} />
            <meshStandardMaterial color="#d8d2c5" roughness={0.9} />
          </mesh>
          {/* Pen resting diagonally */}
          <mesh position={[0.02, 0.012, 0.01]} rotation={[0, 0.45, Math.PI / 2]}>
            <cylinderGeometry args={[0.004, 0.004, 0.14, 8]} />
            <meshStandardMaterial color="#2a2d33" roughness={0.3} metalness={0.7} />
          </mesh>
        </group>

        {/* Matte ceramic chai mug (front-left corner near edge) */}
        <group position={[-0.48, dy, 0.17]}>
          <mesh position={[0, 0.044, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.036, 0.032, 0.088, 18]} />
            <meshStandardMaterial color="#3c3a37" roughness={0.42} metalness={0.08} />
          </mesh>
          <mesh position={[0, 0.086, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.031, 16]} />
            <meshStandardMaterial color="#2a1c12" roughness={0.2} />
          </mesh>
          <mesh position={[0.038, 0.044, 0]} rotation={[0, 0, Math.PI / 2]}>
            <torusGeometry args={[0.020, 0.005, 8, 16, Math.PI]} />
            <meshStandardMaterial color="#3c3a37" roughness={0.42} />
          </mesh>
        </group>
      </group>

      {/* === WOODEN STUDY CHAIR === */}
      <group position={PROPS.chairPos} rotation={[0, PROPS.chairRotY, 0]}>
        {/* Seat cushion board at y = 0.45 */}
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.44, 0.034, 0.43]} />
          <meshStandardMaterial map={woodAlbedo} roughness={0.46} />
        </mesh>
        {/* 4 chair legs */}
        {[
          [-0.18, -0.17],
          [0.18, -0.17],
          [-0.18, 0.17],
          [0.18, 0.17],
        ].map(([lx, lz], i) => (
          <mesh key={i} position={[lx, 0.22, lz]} castShadow receiveShadow>
            <boxGeometry args={[0.036, 0.44, 0.036]} />
            <meshStandardMaterial map={woodAlbedo} roughness={0.5} />
          </mesh>
        ))}
        {/* Backrest side stiles */}
        {[-0.18, 0.18].map((lx, i) => (
          <mesh key={i} position={[lx, 0.69, -0.185]} rotation={[-0.08, 0, 0]} castShadow>
            <boxGeometry args={[0.034, 0.48, 0.030]} />
            <meshStandardMaterial map={woodAlbedo} roughness={0.5} />
          </mesh>
        ))}
        {/* Horizontal backrest slats */}
        {[0.61, 0.74, 0.87].map((sy, i) => (
          <mesh key={i} position={[0, sy, -0.19 - i * 0.01]} rotation={[-0.08, 0, 0]} castShadow>
            <boxGeometry args={[0.37, 0.058, 0.018]} />
            <meshStandardMaterial map={woodAlbedo} roughness={0.46} />
          </mesh>
        ))}
      </group>

      {/* === SINGLE BED WITH DARK GREY BEDDING (right side of room) === */}
      <group position={PROPS.bedPos}>
        {/* Dark wooden bed frame & headboard */}
        <mesh position={[0, 0.21, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.04, 0.16, 1.98]} />
          <meshStandardMaterial map={woodAlbedo} roughness={0.54} />
        </mesh>
        {/* Headboard against back wall */}
        <mesh position={[0, 0.54, -0.98]} castShadow receiveShadow>
          <boxGeometry args={[1.06, 0.78, 0.055]} />
          <meshStandardMaterial map={woodAlbedo} roughness={0.50} />
        </mesh>
        {/* Bed legs */}
        {[
          [-0.48, -0.94],
          [0.48, -0.94],
          [-0.48, 0.94],
          [0.48, 0.94],
        ].map(([bx, bz], i) => (
          <mesh key={i} position={[bx, 0.07, bz]}>
            <boxGeometry args={[0.06, 0.14, 0.06]} />
            <meshStandardMaterial color="#271911" roughness={0.6} />
          </mesh>
        ))}
        {/* Mattress with fitted dark charcoal-grey sheet */}
        <mesh position={[0, 0.36, 0.01]} castShadow receiveShadow>
          <boxGeometry args={[0.98, 0.17, 1.90]} />
          <meshStandardMaterial map={beddingAlbedo} color="#464b54" roughness={0.92} />
        </mesh>
        {/* Thick folded dark grey duvet blanket */}
        <mesh position={[0, 0.455, 0.24]} castShadow receiveShadow>
          <boxGeometry args={[1.01, 0.075, 1.38]} />
          <meshStandardMaterial map={beddingAlbedo} color="#343840" roughness={0.95} />
        </mesh>
        {/* Soft pillow near headboard */}
        <mesh position={[-0.04, 0.495, -0.68]} rotation={[0.08, 0.06, 0]} scale={[1, 0.44, 0.66]} castShadow>
          <sphereGeometry args={[0.29, 16, 12]} />
          <meshStandardMaterial map={beddingAlbedo} color="#585e68" roughness={0.94} />
        </mesh>
      </group>

      {/* Subtle woven bedside floor mat/rug */}
      <mesh position={[0.42, 0.004, -0.45]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[1.15, 0.72]} />
        <meshStandardMaterial color="#2e3239" roughness={0.98} />
      </mesh>
    </group>
  );
};
