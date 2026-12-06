import React, { useMemo } from "react";
import * as THREE from "three";
import { useLoader } from "@react-three/fiber";
import { staticFile } from "remotion";
import { PROPS, ROOM } from "./constants";

interface ApartmentProps {
  frame: number;
  overheadIntensity: number;
}

/**
 * Complete reusable 3D Indian bachelor apartment.
 * Includes pale beige textured plaster walls, tiled floor, matte ceiling,
 * rectangular left window with authentic slim iron security grill & swaying navy blue curtains,
 * misty night city skyline outside, white overhead LED fixture, Indian modular switchboard,
 * baseboards, electrical outlet, and subtle framed art print.
 */
export const Apartment: React.FC<ApartmentProps> = ({ frame, overheadIntensity }) => {
  const [
    wallAlbedo,
    wallBump,
    floorAlbedo,
    floorBump,
    curtainAlbedo,
    cityBackdrop,
    frameArt,
  ] = useLoader(THREE.TextureLoader, [
    staticFile("textures/wall_beige_albedo.jpg"),
    staticFile("textures/wall_beige_bump.jpg"),
    staticFile("textures/floor_tile_albedo.jpg"),
    staticFile("textures/floor_tile_bump.jpg"),
    staticFile("textures/curtain_navy_albedo.jpg"),
    staticFile("textures/city_night_backdrop.jpg"),
    staticFile("textures/wall_frame_art.jpg"),
  ]);

  useMemo(() => {
    for (const tex of [wallAlbedo, wallBump]) {
      // Single non-tiled span across wall eliminates all plaster tile seams!
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.repeat.set(1, 1);
    }
    for (const tex of [floorAlbedo, floorBump]) {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(3.2, 3.2);
    }
    wallAlbedo.colorSpace = THREE.SRGBColorSpace;
    floorAlbedo.colorSpace = THREE.SRGBColorSpace;
    curtainAlbedo.colorSpace = THREE.SRGBColorSpace;
    cityBackdrop.colorSpace = THREE.SRGBColorSpace;
    frameArt.colorSpace = THREE.SRGBColorSpace;
  }, [wallAlbedo, wallBump, floorAlbedo, floorBump, curtainAlbedo, cityBackdrop, frameArt]);

  // Subtle wavy pleated navy curtain geometry + gentle night breeze animation
  const curtainGeom = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.46, 1.98, 14, 16);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const vNorm = (0.99 - y) / 1.98; // 0 at top rod, 1 at bottom hem
      const pleat = Math.sin(x * 28.0) * (0.028 + 0.018 * vNorm);
      pos.setZ(i, pleat);
    }
    g.computeVertexNormals();
    return g;
  }, []);

  const t = frame / 30;
  const swayL = Math.sin(t * 0.85) * 0.032 + Math.sin(t * 1.9) * 0.012;
  const swayR = Math.sin(t * 0.85 + 0.7) * 0.036 + Math.cos(t * 1.65) * 0.012;

  const { width: W, height: H, backWallZ: BZ, frontWallZ: FZ, leftWallX: LX, rightWallX: RX } = ROOM;
  const depth = FZ - BZ;
  const centerZ = (BZ + FZ) / 2;

  // Window cutout bounds on left wall (x = LX)
  const wz = PROPS.windowCenter[2];
  const wy = PROPS.windowCenter[1];
  const ww = PROPS.windowWidth;
  const wh = PROPS.windowHeight;
  const winTop = wy + wh / 2;
  const winBot = wy - wh / 2;
  const winBack = wz - ww / 2;
  const winFront = wz + ww / 2;

  return (
    <group>
      {/* FLOOR — matte Indian terrazzo/vitrified tiles */}
      <mesh position={[0, 0, centerZ]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[W, depth]} />
        <meshStandardMaterial
          map={floorAlbedo}
          bumpMap={floorBump}
          bumpScale={0.008}
          roughness={0.68}
          metalness={0.05}
        />
      </mesh>

      {/* CEILING — slightly aged off-white matte plaster */}
      <mesh position={[0, H, centerZ]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[W, depth]} />
        <meshStandardMaterial color="#d2cec6" roughness={0.92} />
      </mesh>

      {/* BACK WALL (Hero Shadow Wall at z = -1.65) — pale beige textured plaster */}
      <mesh position={[0, H / 2, BZ]} receiveShadow>
        <planeGeometry args={[W, H]} />
        <meshStandardMaterial
          map={wallAlbedo}
          bumpMap={wallBump}
          bumpScale={0.014}
          roughness={0.90}
          metalness={0.02}
        />
      </mesh>

      {/* RIGHT WALL (x = +2.25) */}
      <mesh position={[RX, H / 2, centerZ]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[depth, H]} />
        <meshStandardMaterial
          map={wallAlbedo}
          bumpMap={wallBump}
          bumpScale={0.012}
          roughness={0.90}
        />
      </mesh>

      {/* FRONT WALL behind camera (closes reflections) */}
      <mesh position={[0, H / 2, FZ]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[W, H]} />
        <meshStandardMaterial color="#9c9385" roughness={0.95} />
      </mesh>

      {/* LEFT WALL WITH RECTANGULAR WINDOW OPENING (x = -2.25) */}
      {/* Bottom sill wall */}
      <mesh position={[LX, winBot / 2, centerZ]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[depth, winBot]} />
        <meshStandardMaterial map={wallAlbedo} bumpMap={wallBump} bumpScale={0.012} roughness={0.9} />
      </mesh>
      {/* Top header wall */}
      <mesh position={[LX, (winTop + H) / 2, centerZ]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[depth, H - winTop]} />
        <meshStandardMaterial map={wallAlbedo} bumpMap={wallBump} bumpScale={0.012} roughness={0.9} />
      </mesh>
      {/* Back pillar of window wall */}
      <mesh position={[LX, wy, (BZ + winBack) / 2]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[winBack - BZ, wh]} />
        <meshStandardMaterial map={wallAlbedo} bumpMap={wallBump} bumpScale={0.012} roughness={0.9} />
      </mesh>
      {/* Front pillar of window wall */}
      <mesh position={[LX, wy, (winFront + FZ) / 2]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[FZ - winFront, wh]} />
        <meshStandardMaterial map={wallAlbedo} bumpMap={wallBump} bumpScale={0.012} roughness={0.9} />
      </mesh>

      {/* WINDOW FRAME, SILL, SECURITY GRILL & NIGHT CITY SKYLINE OUTSIDE */}
      <group position={[LX, wy, wz]}>
        {/* Outer misty Indian night skyline backdrop */}
        <mesh position={[-0.95, 0.05, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[3.4, 2.8]} />
          <meshBasicMaterial map={cityBackdrop} />
        </mesh>
        {/* Subtle night-blue moonlight glass panes */}
        <mesh position={[-0.06, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[ww, wh]} />
          <meshStandardMaterial
            color="#35587c"
            emissive="#1a3452"
            emissiveIntensity={0.45}
            transparent
            opacity={0.22}
            roughness={0.08}
            metalness={0.3}
          />
        </mesh>
        {/* Deep dark wood/aluminum window casing */}
        <mesh position={[-0.04, wh / 2, 0]}>
          <boxGeometry args={[0.14, 0.05, ww + 0.08]} />
          <meshStandardMaterial color="#2b211a" roughness={0.55} />
        </mesh>
        <mesh position={[-0.02, -wh / 2 - 0.015, 0]} receiveShadow>
          <boxGeometry args={[0.20, 0.045, ww + 0.14]} />
          <meshStandardMaterial color="#423932" roughness={0.62} />
        </mesh>
        <mesh position={[-0.04, 0, -ww / 2]}>
          <boxGeometry args={[0.14, wh, 0.05]} />
          <meshStandardMaterial color="#2b211a" roughness={0.55} />
        </mesh>
        <mesh position={[-0.04, 0, ww / 2]}>
          <boxGeometry args={[0.14, wh, 0.05]} />
          <meshStandardMaterial color="#2b211a" roughness={0.55} />
        </mesh>
        {/* Center vertical mullion */}
        <mesh position={[-0.04, 0, 0]}>
          <boxGeometry args={[0.04, wh, 0.032]} />
          <meshStandardMaterial color="#231c17" roughness={0.5} />
        </mesh>
        {/* Subtle horizontal Indian iron security grill bars */}
        {[-0.42, -0.14, 0.14, 0.42].map((gy, i) => (
          <mesh key={i} position={[-0.08, gy, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.0055, 0.0055, ww, 6]} />
            <meshStandardMaterial color="#1c2026" roughness={0.4} metalness={0.75} />
          </mesh>
        ))}

        {/* Curtain rod & brackets */}
        <mesh position={[0.09, wh / 2 + 0.14, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.011, 0.011, ww + 0.56, 12]} />
          <meshStandardMaterial color="#26282e" roughness={0.32} metalness={0.85} />
        </mesh>
        {/* Swaying Navy Blue Curtains (left & right panels framing moonlight!) */}
        <mesh
          geometry={curtainGeom}
          position={[0.11 + swayL * 0.5, -0.18, -ww / 2 - 0.04]}
          rotation={[0, Math.PI / 2, swayL]}
          receiveShadow
        >
          <meshStandardMaterial
            map={curtainAlbedo}
            color="#1c2d52"
            roughness={0.92}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh
          geometry={curtainGeom}
          position={[0.11 + swayR * 0.5, -0.18, ww / 2 + 0.04]}
          rotation={[0, Math.PI / 2, -swayR]}
          receiveShadow
        >
          <meshStandardMaterial
            map={curtainAlbedo}
            color="#1c2d52"
            roughness={0.92}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      {/* DARK WOOD BASEBOARDS / SKIRTING for grounded spatial contact */}
      <mesh position={[0, 0.045, BZ + 0.008]}>
        <boxGeometry args={[W, 0.09, 0.016]} />
        <meshStandardMaterial color="#4c433a" roughness={0.78} />
      </mesh>
      <mesh position={[RX - 0.008, 0.045, centerZ]}>
        <boxGeometry args={[0.016, 0.09, depth]} />
        <meshStandardMaterial color="#4c433a" roughness={0.78} />
      </mesh>
      <mesh position={[LX + 0.008, 0.045, centerZ]}>
        <boxGeometry args={[0.016, 0.09, depth]} />
        <meshStandardMaterial color="#4c433a" roughness={0.78} />
      </mesh>

      {/* WHITE OVERHEAD CEILING LIGHT FIXTURE (LED panel/tube batten) */}
      <group position={PROPS.ceilingLightPos}>
        <mesh position={[0, 0.01, 0]}>
          <boxGeometry args={[0.58, 0.025, 0.14]} />
          <meshStandardMaterial color="#dad8d2" roughness={0.45} />
        </mesh>
        <mesh position={[0, -0.006, 0]}>
          <boxGeometry args={[0.52, 0.014, 0.105]} />
          <meshStandardMaterial
            color={overheadIntensity > 0.03 ? "#f5f8ff" : "#8b8f94"}
            emissive="#e6f0ff"
            emissiveIntensity={overheadIntensity * 3.8}
            roughness={0.25}
          />
        </mesh>
      </group>

      {/* INDIAN MODULAR ELECTRICAL SWITCHBOARD on back wall */}
      <group position={PROPS.switchboardPos}>
        <mesh receiveShadow>
          <boxGeometry args={[0.17, 0.11, 0.014]} />
          <meshStandardMaterial color="#e6e3dc" roughness={0.42} />
        </mesh>
        <mesh position={[0, 0, 0.008]}>
          <boxGeometry args={[0.148, 0.088, 0.004]} />
          <meshStandardMaterial color="#d2cfc8" roughness={0.5} />
        </mesh>
        {/* 4 small rocker switches */}
        {[-0.048, -0.024, 0.0, 0.024].map((sx, i) => (
          <mesh key={i} position={[sx, 0, 0.012]} rotation={[i === 0 ? 0.15 : -0.15, 0, 0]}>
            <boxGeometry args={[0.017, 0.036, 0.008]} />
            <meshStandardMaterial color="#f0ede6" roughness={0.35} />
          </mesh>
        ))}
        {/* Fan regulator knob */}
        <mesh position={[0.052, 0, 0.015]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.012, 0.013, 0.012, 14]} />
          <meshStandardMaterial color="#d8d5ce" roughness={0.4} />
        </mesh>
      </group>

      {/* Lower wall power outlet under desk */}
      <group position={[-0.35, 0.42, BZ + 0.01]}>
        <mesh>
          <boxGeometry args={[0.085, 0.085, 0.012]} />
          <meshStandardMaterial color="#dedbd4" roughness={0.48} />
        </mesh>
        <mesh position={[0, 0, 0.008]}>
          <boxGeometry args={[0.028, 0.034, 0.014]} />
          <meshStandardMaterial color="#1f2228" roughness={0.5} />
        </mesh>
      </group>

      {/* Subtle framed misty landscape print far left of back wall (keeps center-right wall clean for Shadow!) */}
      <group position={[-1.42, 1.78, BZ + 0.016]}>
        <mesh castShadow>
          <boxGeometry args={[0.42, 0.54, 0.022]} />
          <meshStandardMaterial color="#231c17" roughness={0.58} />
        </mesh>
        <mesh position={[0, 0, 0.012]}>
          <planeGeometry args={[0.36, 0.48]} />
          <meshStandardMaterial map={frameArt} roughness={0.42} />
        </mesh>
      </group>
    </group>
  );
};
