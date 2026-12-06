import React from "react";

interface EmergencyLanternProps {
  position: [number, number, number];
  intensity: number; // 0 = off, 1 = full warm amber glow
  switchPressed?: boolean;
}

/**
 * Portable rechargeable Indian amber LED emergency lantern.
 * Sits on the left side of the dark wooden study desk at PROPS.lanternPos.
 * Its prominent red-ringed push switch faces front-right (+X, +Z) for crisp macro shots in Scenes 06 & 08.
 */
export const EmergencyLantern: React.FC<EmergencyLanternProps> = ({
  position,
  intensity,
  switchPressed = false,
}) => {
  const glow = Math.max(0, intensity);
  const btnDepth = switchPressed ? 0.003 : 0.009;

  return (
    <group position={position}>
      {/* Wide stable lower base housing (dark charcoal-slate matte ABS) */}
      <mesh position={[0, 0.038, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.068, 0.075, 0.076, 24]} />
        <meshStandardMaterial color="#23262c" roughness={0.48} metalness={0.22} />
      </mesh>

      {/* Warm brass/copper accent collar ring */}
      <mesh position={[0, 0.079, 0]}>
        <cylinderGeometry args={[0.066, 0.068, 0.008, 24]} />
        <meshStandardMaterial color="#8f6b3e" roughness={0.35} metalness={0.78} />
      </mesh>

      {/* Reflective internal reflector dish at base of glass chimney */}
      <mesh position={[0, 0.086, 0]}>
        <cylinderGeometry args={[0.052, 0.032, 0.012, 20]} />
        <meshStandardMaterial
          color="#d8c8a8"
          emissive="#ff9f38"
          emissiveIntensity={glow * 0.9}
          roughness={0.18}
          metalness={0.88}
        />
      </mesh>

      {/* Central vertical amber COB LED filament column */}
      <mesh position={[0, 0.148, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 0.112, 16]} />
        <meshStandardMaterial
          color={glow > 0.02 ? "#ffe8b0" : "#554b3c"}
          emissive="#ff9c2a"
          emissiveIntensity={glow * 5.2}
          roughness={0.2}
        />
      </mesh>

      {/* Inner warm glow bloom core */}
      {glow > 0.02 && (
        <mesh position={[0, 0.148, 0]}>
          <cylinderGeometry args={[0.029, 0.029, 0.116, 16]} />
          <meshBasicMaterial
            color="#ffae42"
            transparent
            opacity={Math.min(0.68, glow * 0.56)}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Frosted protective glass chimney */}
      <mesh position={[0, 0.150, 0]}>
        <cylinderGeometry args={[0.056, 0.054, 0.136, 24]} />
        <meshStandardMaterial
          color={glow > 0.02 ? "#ffcf82" : "#9aa4ad"}
          emissive="#ff9626"
          emissiveIntensity={glow * 1.45}
          transparent
          opacity={glow > 0.02 ? 0.52 : 0.28}
          roughness={0.32}
          metalness={0.08}
        />
      </mesh>

      {/* 4 vertical protective matte-metal cage ribs */}
      {[0, 1, 2, 3].map((i) => {
        const ang = (i * Math.PI) / 2 + Math.PI / 4;
        return (
          <mesh
            key={i}
            position={[Math.cos(ang) * 0.060, 0.150, Math.sin(ang) * 0.060]}
            castShadow
          >
            <cylinderGeometry args={[0.0032, 0.0032, 0.142, 8]} />
            <meshStandardMaterial color="#1d2026" roughness={0.35} metalness={0.75} />
          </mesh>
        );
      })}

      {/* Top cap hood & beveled lip */}
      <mesh position={[0, 0.226, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.056, 0.072, 0.024, 24]} />
        <meshStandardMaterial color="#23262c" roughness={0.44} metalness={0.28} />
      </mesh>
      <mesh position={[0, 0.244, 0]} castShadow>
        <cylinderGeometry args={[0.036, 0.052, 0.015, 20]} />
        <meshStandardMaterial color="#181a1f" roughness={0.38} metalness={0.5} />
      </mesh>

      {/* Curved metallic carry handle folded cleanly slightly back */}
      <mesh position={[0, 0.252, -0.012]} rotation={[0.35, 0, 0]}>
        <torusGeometry args={[0.056, 0.0032, 8, 24, Math.PI]} />
        <meshStandardMaterial color="#6e737b" roughness={0.3} metalness={0.85} />
      </mesh>

      {/* Front-right tactile POWER SWITCH housing (faces +X, +Z toward Aarav & camera!) */}
      <group position={[0.052, 0.044, 0.046]} rotation={[0, Math.PI / 4, 0]}>
        {/* Raised dark switch bezel */}
        <mesh position={[0, 0, 0.004]}>
          <cylinderGeometry args={[0.015, 0.016, 0.008, 16]} />
          <meshStandardMaterial color="#14161a" roughness={0.4} metalness={0.4} />
        </mesh>
        {/* Subtle glowing amber/red ring indicator */}
        <mesh position={[0, 0, 0.0085]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.0115, 0.0018, 8, 20]} />
          <meshStandardMaterial
            color={glow > 0.02 ? "#ffad42" : "#b83c32"}
            emissive={glow > 0.02 ? "#ff9524" : "#8c2018"}
            emissiveIntensity={glow > 0.02 ? 2.2 : 0.7}
          />
        </mesh>
        {/* Tactile push button cap */}
        <mesh position={[0, 0, 0.006 + btnDepth * 0.5]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.0095, 0.010, btnDepth, 16]} />
          <meshStandardMaterial
            color={glow > 0.02 ? "#e86a32" : "#c43e33"}
            roughness={0.38}
            metalness={0.12}
          />
        </mesh>
      </group>

      {/* Tiny green/red charging LED dot beside switch */}
      <mesh position={[0.028, 0.028, 0.066]}>
        <sphereGeometry args={[0.0028, 8, 8]} />
        <meshStandardMaterial
          color={glow > 0.02 ? "#5aff8a" : "#ff4c3b"}
          emissive={glow > 0.02 ? "#35e86b" : "#ff3624"}
          emissiveIntensity={1.6}
        />
      </mesh>
    </group>
  );
};
