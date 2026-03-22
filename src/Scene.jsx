/**
 * Scene.jsx — React Three Fiber canvas + scene router (V2)
 * ─────────────────────────────────────────────────────────
 * Dynamically mounts only the active scene component inside the Canvas,
 * preventing geometry from all acts loading simultaneously.
 *
 * Routing table:
 *   SCENE_GARAGE  → <GarageScene />
 *   (future acts added here as Stage 2 / 3)
 */
import React, { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { Environment, Preload } from '@react-three/drei'

import CameraController      from './components/CameraController'
import GarageScene            from './components/scenes/GarageScene'
import OvercookedBeltScene    from './components/scenes/OvercookedBeltScene'
import AlleyLoadingScene      from './components/scenes/AlleyLoadingScene'
import PhysicsMoldingScene    from './components/scenes/PhysicsMoldingScene'

export default function Scene({
  sceneState,
  garageScore,
  selectedTrash,
  clearedTrash,
  pendingThrow,
  sortingScore,
  mfgPellets,
  mfgPhase,
  onTrashClick,
  onThrowAnimComplete,
  onItemScored,
  onBaleLoaded,
  onMfgPhaseChange,
  onSceneComplete,
}) {
  return (
    <Canvas
      shadows
      camera={{ position: [0, 2.8, 7.0], fov: 65, near: 0.1, far: 200 }}
      dpr={[1, 2]}
      gl={{
        antialias:            true,
        alpha:                false,
        toneMapping:          4,       // THREE.ACESFilmicToneMapping
        toneMappingExposure:  1.0,
      }}
      style={{ background: '#080810' }}
    >
      <Suspense fallback={null}>

        {/* ── Camera (GSAP-driven, no mesh) ─────────────────────────── */}
        <CameraController sceneState={sceneState} />

        {/* ── HDRI environment for physical material reflections ─────── */}
        <Environment preset="warehouse" background={false} />

        {/* ── Scene router: only the active scene is mounted ────────── */}
        {sceneState === 'SCENE_GARAGE' && (
          <GarageScene
            garageScore={garageScore}
            selectedTrash={selectedTrash}
            clearedTrash={clearedTrash}
            pendingThrow={pendingThrow}
            onTrashClick={onTrashClick}
            onThrowAnimComplete={onThrowAnimComplete}
            onSceneComplete={onSceneComplete}
          />
        )}

        {/* TRANSITION_1, TRANSITION_2, TRANSITION_3: no 3D geometry;   */}
        {/* the full-screen fade overlay in UI.jsx covers the canvas.   */}

        {sceneState === 'SCENE_SORTING' && (
          <OvercookedBeltScene
            sortingScore={sortingScore}
            onItemScored={onItemScored}
            onSceneComplete={onSceneComplete}
          />
        )}

        {sceneState === 'SCENE_LOADING' && (
          <AlleyLoadingScene
            onBaleLoaded={onBaleLoaded}
            onSceneComplete={onSceneComplete}
          />
        )}

        {sceneState === 'SCENE_MANUFACTURING' && (
          <PhysicsMoldingScene
            mfgPellets={mfgPellets}
            mfgPhase={mfgPhase}
            onPhaseChange={onMfgPhaseChange}
          />
        )}

        <Preload all />
      </Suspense>
    </Canvas>
  )
}
