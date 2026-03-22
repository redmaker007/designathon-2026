/**
 * CameraController.jsx — GSAP-driven cinematic camera transitions
 * ────────────────────────────────────────────────────────────────
 * Pure-logic component (renders nothing).  Every time sceneState
 * changes, a fresh GSAP timeline smoothly moves:
 *   • camera.position  (x, y, z)
 *   • lookAt target    (x, y, z)  — applied each frame via useFrame
 *   • camera.fov       — re-projects matrix on update
 *
 * ┌──────────────────┬────────────────────────┬───────────────────────┐
 * │ State            │ Position (x, y, z)     │ LookAt (x, y, z)      │
 * ├──────────────────┼────────────────────────┼───────────────────────┤
 * │ MENU             │  0,   5,  12           │  0,   0.3,  0         │
 * │ BIN              │ -4,   3.5, 6.5         │ -4,   0.8,  0         │
 * │ ITEM_FOCUS       │ -4,   3.2, 5           │ -4,   1.6,  0         │
 * │ BELT             │  7.5, 5.5, 5.5         │  3.5, 0.2,  0         │
 * │ BALING           │ -5.5, 4.8, 3.2         │ -2.5, 0.4, -1.5       │
 * │ MANUFACTURING    │  8.0, 5.5, 3.0         │  5.0, 1.0, -0.8       │
 * └──────────────────┴────────────────────────┴───────────────────────┘
 *
 * Edit CAMERA_PRESETS to adjust any shot.
 */
import { useEffect, useRef } from 'react'
import { useThree, useFrame } from '@react-three/fiber'
import { Vector3 } from 'three'
import gsap from 'gsap'

const CAMERA_PRESETS = {
  MENU: {
    position: [0,    5.0, 12.0],
    lookAt:   [0,    0.3,  0.0],
    fov:      45,
  },
  BIN: {
    position: [-4.0, 3.5,  6.5],
    lookAt:   [-4.0, 0.8,  0.0],
    fov:      40,
  },
  ITEM_FOCUS: {
    position: [-4.0, 3.2,  5.0],
    lookAt:   [-4.0, 1.6,  0.0],
    fov:      35,
  },
  BELT: {
    // Isometric-style view from upper-right
    position: [7.5,  5.5,  5.5],
    lookAt:   [3.5,  0.2,  0.0],
    fov:      42,
  },
  BALING: {
    // Elevated front-left view — shows both bales and truck in frame
    position: [-5.5, 4.8,  3.2],
    lookAt:   [-2.5, 0.4, -1.5],
    fov:      44,
  },
  MANUFACTURING: {
    // Right-of-centre elevated view — press column fully visible
    position: [8.0,  5.5,  3.0],
    lookAt:   [5.0,  1.0, -0.8],
    fov:      40,
  },
}

const EASE     = 'power3.inOut'
const DURATION = 1.8   // seconds per transition

export default function CameraController({ sceneState }) {
  const { camera }   = useThree()
  const lookAtTarget = useRef(new Vector3(...CAMERA_PRESETS.MENU.lookAt))
  const activeTL     = useRef(null)

  useEffect(() => {
    const preset = CAMERA_PRESETS[sceneState] ?? CAMERA_PRESETS.MENU
    activeTL.current?.kill()

    const tl = gsap.timeline()

    // 1. Camera world position
    tl.to(camera.position, {
      x: preset.position[0],
      y: preset.position[1],
      z: preset.position[2],
      duration: DURATION,
      ease: EASE,
    }, 0)

    // 2. LookAt target (Vector3 ref; applied via useFrame)
    tl.to(lookAtTarget.current, {
      x: preset.lookAt[0],
      y: preset.lookAt[1],
      z: preset.lookAt[2],
      duration: DURATION,
      ease: EASE,
    }, 0)

    // 3. Field of view
    tl.to(camera, {
      fov: preset.fov,
      duration: DURATION,
      ease: EASE,
      onUpdate: () => camera.updateProjectionMatrix(),
    }, 0)

    activeTL.current = tl
    return () => { tl.kill() }
  }, [sceneState, camera])

  useFrame(() => camera.lookAt(lookAtTarget.current))

  return null
}
