import React, { useMemo, useRef, useEffect } from "react";
import * as THREE from "three";
import { useLoader, createPortal } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { BodyPose, FaceState, PhoneScreenMode } from "../environments/constants";
import { buildRigCache, applyAaravBodyPose } from "./CharacterRig";
import { applyAaravFacialState } from "./FacialAnimation";
import { Smartphone } from "../objects/Smartphone";

interface AaravProps {
  pose: BodyPose;
  face: FaceState;
  frame: number;
  phoneMode: PhoneScreenMode;
  phoneGlitch?: number;
}

/**
 * Character A01 — Aarav (26yo Indian man).
 * Loads the customized 73-joint rigged GLB (warm medium-brown skin, dark brown eyes,
 * light facial stubble, small healed scar over right eyebrow, dark olive-green long-sleeve
 * Henley shirt, charcoal grey trousers) and augments it with:
 * - Sculpted slightly messy 3D textured black hair volume strands (Head bone)
 * - Sculpted bare feet (hiding GLB shoes, LeftFoot/RightFoot bones)
 * - Detailed matte-black wristwatch (LeftHand wrist)
 * - Glistening wet tear droplets below lower eyelids (Scenes 11-12)
 * - Dynamic smartphone cradle inside RightHand when phoneInHand = true
 */
export const Aarav: React.FC<AaravProps> = ({
  pose,
  face,
  frame,
  phoneMode,
  phoneGlitch = 0,
}) => {
  const gltf = useLoader(GLTFLoader, staticFile("models/aarav.glb"));
  const headMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const lashMeshRef = useRef<THREE.Mesh | null>(null);

  const rigCache = useMemo(() => {
    const root = gltf.scene;
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.frustumCulled = false; // prevent culling when bones move in extreme close-ups
        if (m.name === "outfit_shoes") {
          m.visible = false; // Aarav is barefoot inside his apartment!
        } else {
          const skipShadow =
            m.name === "AvatarEyelashes" ||
            m.name.includes("Teeth") ||
            m.name.includes("Eyeball");
          if (m.name === "AvatarEyelashes") {
            lashMeshRef.current = m;
          }
          m.castShadow = !skipShadow;
          m.receiveShadow = !skipShadow;
        }
        const mat = m.material as THREE.MeshStandardMaterial;
        if (mat && mat.isMeshStandardMaterial) {
          if (m.name === "AvatarHead") {
            mat.roughness = 0.56;
            mat.metalness = 0.0;
            mat.normalScale?.set(0.75, 0.75);
            headMatRef.current = mat;
          } else if (m.name === "AvatarBody") {
            mat.roughness = 0.58;
            mat.metalness = 0.0;
          } else if (m.name.includes("Eyeball")) {
            mat.roughness = 0.05;
            mat.metalness = 0.06;
          } else if (m.name === "outfit_top" || m.name === "outfit_bottom") {
            mat.roughness = 0.88;
            mat.metalness = 0.0;
          }
        }
      }
    });
    return buildRigCache(root);
  }, [gltf]);

  // Subtle tapered hair lock geometry for slightly messy textured black hair crown
  const hairLockGeom = useMemo(() => {
    const g = new THREE.SphereGeometry(1, 10, 8);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const taper = 1 - Math.max(0, z) * 0.45;
      p.setXYZ(i, x * taper, y * 0.42 + Math.sin(z * 2.2) * 0.14, z * 1.45);
    }
    g.computeVertexNormals();
    return g;
  }, []);

  useEffect(() => () => hairLockGeom.dispose(), [hairLockGeom]);

  // Hide 6,300-vert eyelashes only in far wide shots where <0.2px; always visible in facial close-ups!
  if (lashMeshRef.current) {
    const sc = Math.floor(frame / 150) + 1;
    lashMeshRef.current.visible = sc === 2 || sc === 3 || sc === 10 || sc === 11 || sc === 12;
  }

  // Synchronously update dynamic skin perspiration highlight (roughness) for tense close-ups
  if (headMatRef.current) {
    headMatRef.current.roughness = 0.68 - Math.min(0.30, face.sweat * 0.30);
  }

  // Synchronously update all 73 skeletal joints + 66 ARKit/Oculus blendshapes for exact frame
  rigCache.root.visible = pose.visible !== false;
  if (pose.visible !== false) {
    applyAaravBodyPose(rigCache, pose, frame);
    applyAaravFacialState(rigCache, face);
  }

  const headBone = rigCache.bones["Head"];
  const leftHandBone = rigCache.bones["LeftHand"];
  const rightHandBone = rigCache.bones["RightHand"];
  const leftFootBone = rigCache.bones["LeftFoot"];
  const rightFootBone = rigCache.bones["RightFoot"];

  // Warm medium-brown Indian skin tone matched closely to aarav_body.jpg for bare feet
  const skinColor = "#8d6146";

  // Messy tousled hair lock placements seated snugly along Head crown & hairline
  const hairLocks: Array<{ pos: [number, number, number]; rot: [number, number, number]; scl: [number, number, number] }> = [
    { pos: [-0.032, 0.130, 0.044], rot: [0.22, -0.35, 0.24], scl: [0.036, 0.020, 0.040] },
    { pos: [0.008, 0.136, 0.040], rot: [0.16, 0.18, -0.15], scl: [0.040, 0.021, 0.042] },
    { pos: [0.044, 0.125, 0.036], rot: [0.28, 0.42, -0.32], scl: [0.034, 0.019, 0.038] },
    { pos: [-0.056, 0.112, 0.024], rot: [0.42, -0.68, 0.45], scl: [0.028, 0.017, 0.034] },
    { pos: [0.0, 0.146, 0.002], rot: [-0.08, 0.08, 0.06], scl: [0.062, 0.026, 0.056] },
    { pos: [-0.044, 0.132, -0.006], rot: [-0.05, -0.45, 0.42], scl: [0.042, 0.021, 0.048] },
    { pos: [0.046, 0.130, -0.006], rot: [-0.05, 0.45, -0.42], scl: [0.042, 0.021, 0.048] },
    { pos: [-0.014, 0.152, 0.024], rot: [-0.18, -0.22, 0.35], scl: [0.022, 0.013, 0.034] },
    { pos: [0.026, 0.149, 0.018], rot: [-0.12, 0.35, -0.28], scl: [0.020, 0.012, 0.030] },
    { pos: [0.0, 0.126, -0.048], rot: [-0.62, 0.0, 0.0], scl: [0.058, 0.024, 0.044] },
  ];

  const renderBareFoot = (side: "L" | "R") => {
    const sx = side === "L" ? 1 : -1;
    return (
      <group position={[0, 0.042, -0.015]} rotation={[-0.12, 0, 0]}>
        {/* Sculpted ankle bridge blending into AvatarBody */}
        <mesh position={[0, -0.028, -0.01]} castShadow receiveShadow>
          <cylinderGeometry args={[0.033, 0.036, 0.065, 12]} />
          <meshStandardMaterial color={skinColor} roughness={0.62} />
        </mesh>
        {/* Foot arch / instep */}
        <mesh position={[0, 0.052, 0.012]} scale={[0.038, 0.088, 0.026]} castShadow receiveShadow>
          <sphereGeometry args={[1, 12, 10]} />
          <meshStandardMaterial color={skinColor} roughness={0.60} />
        </mesh>
        {/* Heel pad */}
        <mesh position={[0, -0.018, 0.016]} scale={[0.031, 0.036, 0.026]} castShadow receiveShadow>
          <sphereGeometry args={[1, 10, 8]} />
          <meshStandardMaterial color={skinColor} roughness={0.64} />
        </mesh>
        {/* 5 subtle natural toes */}
        {[
          [-0.022 * sx, 0.132, 0.011],
          [-0.008 * sx, 0.136, 0.0085],
          [0.005 * sx, 0.132, 0.0078],
          [0.016 * sx, 0.126, 0.0070],
          [0.025 * sx, 0.118, 0.0062],
        ].map(([tx, ty, tr], i) => (
          <mesh key={i} position={[tx, ty, 0.018]} scale={[1, 1.35, 0.82]} castShadow>
            <sphereGeometry args={[tr, 8, 6]} />
            <meshStandardMaterial color={skinColor} roughness={0.58} />
          </mesh>
        ))}
      </group>
    );
  };

  return (
    <>
      <primitive object={rigCache.root} />

      {/* Sculpted messy textured black hair volume + glistening tears attached to Head bone */}
      {headBone &&
        createPortal(
          <group>
            {hairLocks.map((hl, i) => (
              <mesh
                key={i}
                geometry={hairLockGeom}
                position={hl.pos}
                rotation={hl.rot}
                scale={hl.scl}
                castShadow
              >
                <meshStandardMaterial
                  color={i % 2 === 0 ? "#0e0e11" : "#141418"}
                  roughness={0.82}
                  metalness={0.02}
                />
              </mesh>
            ))}

            {/* Subtle wet tear catchlights below Aarav's lower eyelids (Scenes 11 & 12!) */}
            {face.tears > 0.05 && (
              <group>
                {/* Right eye (Aarav's right = -X) tear line & droplet */}
                <mesh
                  position={[-0.034, 0.040 - face.tears * 0.010, 0.118]}
                  scale={[0.0028, 0.0062 * (0.6 + face.tears * 0.8), 0.0022]}
                >
                  <sphereGeometry args={[1, 10, 8]} />
                  <meshStandardMaterial
                    color="#d8eeff"
                    emissive="#5c88aa"
                    emissiveIntensity={0.28 * face.tears}
                    transparent
                    opacity={0.78 * face.tears}
                    roughness={0.02}
                    metalness={0.25}
                  />
                </mesh>
                {/* Wet lower-lid rim sheen right eye */}
                <mesh position={[-0.032, 0.046, 0.117]} scale={[0.011, 0.0018, 0.0018]}>
                  <sphereGeometry args={[1, 10, 6]} />
                  <meshStandardMaterial
                    color="#e6f4ff"
                    transparent
                    opacity={0.58 * face.tears}
                    roughness={0.02}
                    metalness={0.3}
                  />
                </mesh>
                {/* Left eye (+X) wet rim + subtle droplet */}
                <mesh
                  position={[0.036, 0.042 - face.tears * 0.007, 0.118]}
                  scale={[0.0025, 0.0052 * (0.6 + face.tears * 0.7), 0.002]}
                >
                  <sphereGeometry args={[1, 10, 8]} />
                  <meshStandardMaterial
                    color="#d8eeff"
                    emissive="#5c88aa"
                    emissiveIntensity={0.25 * face.tears}
                    transparent
                    opacity={0.72 * face.tears}
                    roughness={0.02}
                    metalness={0.25}
                  />
                </mesh>
                <mesh position={[0.033, 0.047, 0.117]} scale={[0.011, 0.0018, 0.0018]}>
                  <sphereGeometry args={[1, 10, 6]} />
                  <meshStandardMaterial
                    color="#e6f4ff"
                    transparent
                    opacity={0.55 * face.tears}
                    roughness={0.02}
                    metalness={0.3}
                  />
                </mesh>
              </group>
            )}
          </group>,
          headBone
        )}

      {/* Black wristwatch on Aarav's LEFT wrist */}
      {leftHandBone &&
        createPortal(
          <group position={[0, -0.026, 0]} rotation={[0, 0, 0]}>
            {/* Matte black silicone strap band */}
            <mesh>
              <cylinderGeometry args={[0.0315, 0.0325, 0.021, 18]} />
              <meshStandardMaterial color="#141619" roughness={0.62} metalness={0.1} />
            </mesh>
            {/* Dark gunmetal round watch case & bezel */}
            <mesh position={[0, 0, 0.028]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.019, 0.019, 0.009, 20]} />
              <meshStandardMaterial color="#1a1d22" roughness={0.25} metalness={0.85} />
            </mesh>
            {/* Deep matte black dial */}
            <mesh position={[0, 0, 0.033]}>
              <circleGeometry args={[0.016, 18]} />
              <meshStandardMaterial color="#090b0f" roughness={0.12} metalness={0.3} />
            </mesh>
            {/* Subtle luminous watch hands near 11:47! */}
            <mesh position={[-0.002, 0.004, 0.0338]} rotation={[0, 0, 0.18]}>
              <planeGeometry args={[0.0018, 0.009]} />
              <meshBasicMaterial color="#9cd8e8" />
            </mesh>
            <mesh position={[-0.005, 0.002, 0.0340]} rotation={[0, 0, 1.15]}>
              <planeGeometry args={[0.0014, 0.012]} />
              <meshBasicMaterial color="#c8eef8" />
            </mesh>
          </group>,
          leftHandBone
        )}

      {/* Smartphone cradled cleanly against Aarav's RIGHT ear (screen inward, rear camera outward!) */}
      {headBone &&
        pose.phoneInHand &&
        createPortal(
          <group
            position={[
              -0.112 - (pose.phoneHandDrop ?? 0) * 0.055,
              0.008 - (pose.phoneHandDrop ?? 0) * 0.14,
              0.036 + (pose.phoneHandDrop ?? 0) * 0.065,
            ]}
            rotation={[0.42, 0.18, -Math.PI / 2 - 0.18]}
          >
            <Smartphone
              mode={phoneMode}
              frame={frame}
              glitchAmount={phoneGlitch}
            />
          </group>,
          headBone
        )}

      {/* Bare feet matching warm medium-brown skin */}
      {leftFootBone && createPortal(renderBareFoot("L"), leftFootBone)}
      {rightFootBone && createPortal(renderBareFoot("R"), rightFootBone)}
    </>
  );
};
