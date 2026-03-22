/**
 * Scene.jsx — React Three Fiber canvas root
 * ───────────────────────────────────────────
 * Mounts all 3D stations. Depth of Field post-processing is only
 * active during ITEM_FOCUS.
 */
import React, { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { Environment, Preload } from '@react-three/drei'
import { EffectComposer, DepthOfField } from '@react-three/postprocessing'

import CameraController      from './components/CameraController'
import Lighting              from './components/Lighting'
import DeskEnvironment       from './components/DeskEnvironment'
import RecyclingBin          from './components/RecyclingBin'
import ConveyorBelt          from './components/ConveyorBelt'
import BalingStation         from './components/BalingStation'
import ManufacturingStation  from './components/ManufacturingStation'

export default function Scene({
  sceneState,
  selectedItem,
  beltPaused, sortMode, beltSpeed,
  balesInTruck,
  mfgPhase,
  onBinClick, onBeltClick, onItemClick,
  onBalingClick, onManufacturingClick,
  onBaleSnapped, onBaleReset,
  onMfgPhaseComplete,
}) {
  return (
    <Canvas
      shadows
      camera={{ position: [0, 5, 12], fov: 45, near: 0.1, far: 120 }}
      dpr={[1, 2]}
      gl={{
        antialias: true,
        alpha: false,
        toneMapping: 4,           // THREE.ACESFilmicToneMapping
        toneMappingExposure: 1.1,
      }}
      style={{ background: '#050510' }}
    >
      <Suspense fallback={null}>

        {/* ── Camera (GSAP-driven, no mesh) ─────────────────────── */}
        <CameraController sceneState={sceneState} />

        {/* ── Lighting rig ──────────────────────────────────────── */}
        <Lighting sortMode={sortMode} sceneState={sceneState} />

        {/* ── HDRI for reflections ──────────────────────────────── */}
        <Environment preset="studio" background={false} />

        {/* ── Act 1: Desk surface, floor, walls ─────────────────── */}
        <DeskEnvironment sceneState={sceneState} />

        {/* ── Act 2: Recycling Bin (front-left) ─────────────────── */}
        {/*   TO REPLACE: see RecyclingBin.jsx for GLB swap notes    */}
        <RecyclingBin
          sceneState={sceneState}
          selectedItem={selectedItem}
          onBinClick={onBinClick}
          onItemClick={onItemClick}
        />

        {/* ── Act 3: Conveyor Belt (front-right) ────────────────── */}
        {/*   TO REPLACE: see ConveyorBelt.jsx for GLB swap notes    */}
        <ConveyorBelt
          sceneState={sceneState}
          beltPaused={beltPaused}
          sortMode={sortMode}
          beltSpeed={beltSpeed}
          onBeltClick={onBeltClick}
        />

        {/* ── Act 4: Baling & Shipping (back-left) ──────────────── */}
        {/*   TO REPLACE: see BalingStation.jsx for GLB swap notes   */}
        <BalingStation
          sceneState={sceneState}
          balesInTruck={balesInTruck}
          onBaleSnapped={onBaleSnapped}
          onBaleReset={onBaleReset}
          onBalingClick={onBalingClick}
        />

        {/* ── Act 5: Manufacturing (back-right) ─────────────────── */}
        {/*   TO REPLACE: see ManufacturingStation.jsx for GLB notes */}
        <ManufacturingStation
          sceneState={sceneState}
          mfgPhase={mfgPhase}
          onPhaseComplete={onMfgPhaseComplete}
          onMfgClick={onManufacturingClick}
        />

        {/* ── Post-processing: Depth of Field (ITEM_FOCUS only) ─── */}
        {sceneState === 'ITEM_FOCUS' && (
          <EffectComposer multisampling={4}>
            <DepthOfField
              focusDistance={0.022}
              focalLength={0.045}
              bokehScale={5}
              height={600}
            />
          </EffectComposer>
        )}

        <Preload all />
      </Suspense>
    </Canvas>
  )
}
