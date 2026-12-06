import React from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { CameraPose } from "../environments/constants";

interface CameraRigProps {
  cameraPose: CameraPose;
  exposure: number;
}

/**
 * Deterministic frame-accurate cinematic camera rig.
 * Applies world position, lookAt target, perspective focal length (FOV),
 * subtle Dutch-angle roll around the view axis, and ACES Filmic exposure synchronously.
 */
export const CameraRig: React.FC<CameraRigProps> = ({ cameraPose, exposure }) => {
  const { camera, gl } = useThree();

  const pCam = camera as THREE.PerspectiveCamera;
  pCam.position.set(cameraPose.pos[0], cameraPose.pos[1], cameraPose.pos[2]);
  pCam.up.set(0, 1, 0);
  pCam.lookAt(cameraPose.target[0], cameraPose.target[1], cameraPose.target[2]);

  if (cameraPose.roll && Math.abs(cameraPose.roll) > 1e-5) {
    // Rotate cleanly around camera's local forward axis for true cinematic Dutch angle
    pCam.rotateZ(cameraPose.roll);
  }

  if (Math.abs(pCam.fov - cameraPose.fov) > 1e-4) {
    pCam.fov = cameraPose.fov;
    pCam.updateProjectionMatrix();
  }
  pCam.near = 0.04;
  pCam.far = 20.0;
  pCam.updateMatrixWorld(true);

  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.toneMappingExposure = exposure;

  return null;
};
