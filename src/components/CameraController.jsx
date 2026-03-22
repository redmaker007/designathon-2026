/**
 * CameraController.jsx — GSAP-driven cinematic camera transitions
 * ────────────────────────────────────────────────────────────────
 * Pure-logic component (renders nothing).  Every time sceneState
 * changes, a fresh GSAP timeline smoothly moves:
 *   • camera.position  (x, y, z)
 *   • lookAt target    (x, y, z)  — applied each frame via useFrame
 *   • camera.fov       — re-projects matrix on update
 *
 * All presets are exposed to the Leva panel "🎥 相機視角 (Camera)"
 * so you can fine-tune every shot live in the browser.
 * Changes take effect immediately — the GSAP tween re-fires to the
 * current sceneState whenever any Leva value is touched.
 */
import { useEffect, useRef } from 'react'
import { useThree, useFrame } from '@react-three/fiber'
import { Vector3 } from 'three'
import gsap from 'gsap'
import { useControls, folder } from 'leva'

const EASE     = 'power3.inOut'
const DURATION = 1.8   // seconds per transition

export default function CameraController({ sceneState }) {
  const { camera }   = useThree()
  const lookAtTarget = useRef(new Vector3(0, 0.3, 0))
  const activeTL     = useRef(null)

  // ── Leva: one folder per scene state, three controls each ──────
  const {
    garagePosition,    garageLookAt,    garageFov,
    sortingPosition,   sortingLookAt,   sortingFov,
    loadingPosition,   loadingLookAt,   loadingFov,
    menuPosition,      menuLookAt,      menuFov,
    binPosition,       binLookAt,       binFov,
    itemFocusPosition, itemFocusLookAt, itemFocusFov,
    beltPosition,      beltLookAt,      beltFov,
    balingPosition,    balingLookAt,    balingFov,
    mfgPosition,       mfgLookAt,       mfgFov,
  } = useControls({
    '🎥 相機視角 (Camera)': folder({

      'SCENE_GARAGE': folder({
        garagePosition: { value: { x: 0.0, y: 2.8, z: 7.0 }, step: 0.05, label: 'Position' },
        garageLookAt:   { value: { x: 0.0, y: 0.8, z: 0.0 }, step: 0.05, label: 'LookAt'   },
        garageFov:      { value: 65, min: 10, max: 100, step: 0.5, label: 'FOV' },
      }, { collapsed: true }),

      'SCENE_SORTING': folder({
        sortingPosition: { value: { x: 0.0, y: 16.0, z: 5.0 }, step: 0.05, label: 'Position' },
        sortingLookAt:   { value: { x: 0.0, y:  0.0, z: 0.0 }, step: 0.05, label: 'LookAt'   },
        sortingFov:      { value: 68, min: 10, max: 120, step: 0.5, label: 'FOV' },
      }, { collapsed: true }),

      'SCENE_LOADING': folder({
        loadingPosition: { value: { x: 0.0, y: 4.0, z: 10.0 }, step: 0.05, label: 'Position' },
        loadingLookAt:   { value: { x: 0.5, y: 0.3, z: -1.0 }, step: 0.05, label: 'LookAt'   },
        loadingFov:      { value: 77, min: 10, max: 100, step: 0.5, label: 'FOV' },
      }, { collapsed: true }),

      'MENU': folder({
        menuPosition: { value: { x:  0.0, y: 5.0, z: 12.0 }, step: 0.05, label: 'Position' },
        menuLookAt:   { value: { x:  0.0, y: 0.3, z:  0.0 }, step: 0.05, label: 'LookAt'   },
        menuFov:      { value: 40, min: 10, max: 100, step: 0.5, label: 'FOV' },
      }, { collapsed: true }),

      'BIN': folder({
        binPosition:  { value: { x: -4.0, y: 5.5, z:  4.0 }, step: 0.05, label: 'Position' },
        binLookAt:    { value: { x: -4.0, y: 0.8, z:  0.0 }, step: 0.05, label: 'LookAt'   },
        binFov:       { value: 60, min: 10, max: 100, step: 0.5, label: 'FOV' },
      }, { collapsed: true }),

      'ITEM_FOCUS': folder({
        itemFocusPosition: { value: { x: -4.0, y: 3.2, z: 5.0 }, step: 0.05, label: 'Position' },
        itemFocusLookAt:   { value: { x: -4.0, y: 1.6, z: 0.0 }, step: 0.05, label: 'LookAt'   },
        itemFocusFov:      { value: 35, min: 10, max: 100, step: 0.5, label: 'FOV' },
      }, { collapsed: true }),

      'BELT': folder({
        beltPosition: { value: { x:  7.5, y: 5.5, z: 5.5 }, step: 0.05, label: 'Position' },
        beltLookAt:   { value: { x:  3.5, y: 0.2, z: 0.0 }, step: 0.05, label: 'LookAt'   },
        beltFov:      { value: 42, min: 10, max: 100, step: 0.5, label: 'FOV' },
      }, { collapsed: true }),

      'BALING': folder({
        balingPosition: { value: { x:  7.5, y: 2.8, z: 10.2 }, step: 0.05, label: 'Position' },
        balingLookAt:   { value: { x: -2.5, y: 0.4, z: -1.5 }, step: 0.05, label: 'LookAt'   },
        balingFov:      { value: 10, min: 10, max: 100, step: 0.5, label: 'FOV' },
      }, { collapsed: true }),

      'MANUFACTURING': folder({
        mfgPosition: { value: { x: 0.00, y: 5.00, z:  8.00 }, step: 0.05, label: 'Position' },
        mfgLookAt:   { value: { x: 0.00, y: 1.20, z:  0.00 }, step: 0.05, label: 'LookAt'   },
        mfgFov:      { value: 55, min: 10, max: 100, step: 0.5, label: 'FOV' },
      }, { collapsed: true }),

    }, { collapsed: true }),
  })

  // ── GSAP: re-fire whenever sceneState OR any Leva value changes ─
  useEffect(() => {
    // Build preset map fresh each time so we always read latest Leva values
    const presets = {
      SCENE_GARAGE:  { position: garagePosition,      lookAt: garageLookAt,      fov: garageFov      },
      SCENE_SORTING: { position: sortingPosition,     lookAt: sortingLookAt,     fov: sortingFov     },
      SCENE_LOADING: { position: loadingPosition,     lookAt: loadingLookAt,     fov: loadingFov     },
      MENU:          { position: menuPosition,        lookAt: menuLookAt,        fov: menuFov        },
      BIN:           { position: binPosition,         lookAt: binLookAt,         fov: binFov         },
      ITEM_FOCUS:    { position: itemFocusPosition,   lookAt: itemFocusLookAt,   fov: itemFocusFov   },
      BELT:          { position: beltPosition,        lookAt: beltLookAt,        fov: beltFov        },
      BALING:        { position: balingPosition,      lookAt: balingLookAt,      fov: balingFov      },
      MANUFACTURING: { position: mfgPosition,         lookAt: mfgLookAt,         fov: mfgFov         },
    }
    const preset = presets[sceneState] ?? presets.SCENE_GARAGE

    activeTL.current?.kill()
    const tl = gsap.timeline()

    // 1. Camera world position
    tl.to(camera.position, {
      x: preset.position.x,
      y: preset.position.y,
      z: preset.position.z,
      duration: DURATION,
      ease: EASE,
    }, 0)

    // 2. LookAt target (Vector3 ref; applied each frame via useFrame)
    tl.to(lookAtTarget.current, {
      x: preset.lookAt.x,
      y: preset.lookAt.y,
      z: preset.lookAt.z,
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
  }, [
    sceneState, camera,
    garagePosition,    garageLookAt,    garageFov,
    sortingPosition,   sortingLookAt,   sortingFov,
    loadingPosition,   loadingLookAt,   loadingFov,
    menuPosition,      menuLookAt,      menuFov,
    binPosition,       binLookAt,       binFov,
    itemFocusPosition, itemFocusLookAt, itemFocusFov,
    beltPosition,      beltLookAt,      beltFov,
    balingPosition,    balingLookAt,    balingFov,
    mfgPosition,       mfgLookAt,       mfgFov,
  ])

  useFrame(() => camera.lookAt(lookAtTarget.current))

  return null
}
