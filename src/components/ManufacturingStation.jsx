/**
 * ManufacturingStation.jsx — Act 5: Thermal Forming (back-right of desk)
 * ────────────────────────────────────────────────────────────────────────
 * Two-stage process driven by mfgPhase prop from App.jsx:
 *
 *   idle     → UI shows [Dispense Pellets ✓]  [Press ✗]
 *   filling  → GSAP: particles rain from pipe, fill cylinder scales up
 *   filled   → UI shows [Dispense ✗]           [Thermal Press ✓]
 *   pressing → GSAP timeline: press descends → bottle spawns → press rises
 *   done     → UI shows [Reset ✓]
 *
 * App.jsx calls onPhaseComplete(nextPhase) which advances the state.
 *
 * World position: STATION_POS = [5.0, 0, -1.0]
 *
 * TO REPLACE WITH GLB:
 *   swap the press/mold/pipe mesh blocks with useGLTF primitives.
 *   Keep the pressRef, fillRef, bottleRef, and all GSAP logic — they
 *   are attached via refs and are geometry-agnostic.
 */
import React, { useRef, useEffect, useState, useCallback } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import gsap from 'gsap'
import { useControls } from 'leva'

export const STATION_POS = [5.0, 0, -1.0]

// Press resting height (local y of the press-head group)
const PRESS_REST_Y   = 2.20
// How far down the press descends into the mold
const PRESS_BOTTOM_Y = 0.68
// Number of falling pellet particles
const PARTICLE_COUNT = 14

export default function ManufacturingStation({

  sceneState,
  mfgPhase,         // 'idle'|'filling'|'filled'|'pressing'|'done'
  onPhaseComplete,  // (nextPhase: string) => void
  onMfgClick,       // called from MENU to enter MANUFACTURING state
}) {
    const { mfgX, mfgZ } = useControls('📍 站点位置 (Positions)', {
    mfgX: { value: 4.9, min: -8, max: 8, step: 0.1, label: '制造站 X' },
    mfgZ: { value: -1.0, min: -4, max: 4, step: 0.1, label: '制造站 Z' },
  })
  const pressHeadRef  = useRef()   // moves on Y axis during press
  const fillRef       = useRef()   // cylinder inside mold: scaleY 0→1
  const moldRef       = useRef()   // the transparent mold box
  const bottleRef     = useRef()   // finished bottle, hidden until 'done'
  const particleRefs  = useRef([]) // PARTICLE_COUNT small spheres
  const activeTL      = useRef(null)

  // Local "bottle created" toggle (derived from mfgPhase, lives here for 3D swap)
  const [bottleVisible, setBottleVisible] = useState(false)

  const isMenu  = sceneState === 'MENU'
  const isMfg   = sceneState === 'MANUFACTURING'

  // ── Reset when leaving or entering fresh ────────────────────────────────
  useEffect(() => {
    if (mfgPhase === 'idle') {
      setBottleVisible(false)
      activeTL.current?.kill()
      if (pressHeadRef.current)
        gsap.to(pressHeadRef.current.position, { y: PRESS_REST_Y, duration: 0.6, ease: 'power2.out' })
      if (fillRef.current)
        gsap.to(fillRef.current.scale, { y: 0, duration: 0.4, ease: 'power2.in' })
      // hide all particles
      particleRefs.current.forEach(p => { if (p) p.visible = false })
    }
  }, [mfgPhase])

  // ── Phase: FILLING ───────────────────────────────────────────────────────
  useEffect(() => {
    if (mfgPhase !== 'filling') return

    activeTL.current?.kill()

    // 1. Rain pellet particles from pipe exit (local y≈2.1) into mold (y≈0.15)
    particleRefs.current.forEach((p, i) => {
      if (!p) return
      // Scatter start position around pipe exit
      p.position.set(
        (Math.random() - 0.5) * 0.12,
        2.10,
        (Math.random() - 0.5) * 0.10
      )
      p.visible = true
      gsap.to(p.position, {
        y: 0.18,
        duration: 0.50 + Math.random() * 0.40,
        delay:    i * 0.09,
        ease:     'power2.in',
        onComplete: () => { if (p) p.visible = false },
      })
      // Slight x/z drift while falling
      gsap.to(p.position, {
        x: (Math.random() - 0.5) * 0.18,
        z: (Math.random() - 0.5) * 0.14,
        duration: 0.55 + Math.random() * 0.35,
        delay:    i * 0.09,
        ease:     'none',
      })
    })

    // 2. Fill cylinder rises inside the mold
    if (fillRef.current) {
      fillRef.current.scale.y = 0.001
      gsap.to(fillRef.current.scale, {
        y: 1,
        duration: 2.0,
        ease: 'power1.inOut',
        onComplete: () => onPhaseComplete?.('filled'),
      })
    }
  }, [mfgPhase]) // eslint-disable-line

  // ── Phase: PRESSING ──────────────────────────────────────────────────────
  useEffect(() => {
    if (mfgPhase !== 'pressing') return
    if (!pressHeadRef.current) return

    activeTL.current?.kill()
    const tl = gsap.timeline({ onComplete: () => onPhaseComplete?.('done') })
    activeTL.current = tl

    // 1. Press descends with acceleration
    tl.to(pressHeadRef.current.position, {
      y: PRESS_BOTTOM_Y,
      duration: 0.75,
      ease: 'power3.in',
    })

    // 2. Hold: mold "squishes" (scale pulse) — heat indication
    if (moldRef.current) {
      tl.to(moldRef.current.scale, {
        x: 1.06, z: 1.06,
        duration: 0.15, ease: 'power2.out',
        yoyo: true, repeat: 5,
      }, '+=0.05')
    }

    // 3. Reveal finished bottle
    tl.call(() => {
      setBottleVisible(true)
      // Hide fill cylinder and particles (already hidden, but just in case)
      if (fillRef.current) {
        gsap.to(fillRef.current.scale, { y: 0, duration: 0.2 })
      }
    })

    // 4. Bottle pops in with a snappy scale
    if (bottleRef.current) {
      tl.fromTo(
        bottleRef.current.scale,
        { x: 0, y: 0, z: 0 },
        { x: 1, y: 1, z: 1, duration: 0.40, ease: 'back.out(2.5)' },
        '-=0.10'
      )
    }

    // 5. Press rises back up gracefully
    tl.to(pressHeadRef.current.position, {
      y: PRESS_REST_Y,
      duration: 1.05,
      ease: 'power3.out',
    }, '+=0.30')
  }, [mfgPhase]) // eslint-disable-line

  // ── Idle ambient animation: press head gently pulses ────────────────────
  useFrame((state) => {
    if (!pressHeadRef.current || mfgPhase !== 'idle') return
    pressHeadRef.current.position.y =
      PRESS_REST_Y + Math.sin(state.clock.elapsedTime * 0.9) * 0.04
  })

  return (
    <group position={[mfgX, 0, mfgZ]}>

      {/* ── PLATFORM BASE ────────────────────────────────────────── */}
      <mesh position={[0, -0.056, 0]} receiveShadow castShadow>
        <boxGeometry args={[2.8, 0.11, 2.4]} />
        <meshPhysicalMaterial color="#252535" roughness={0.72} metalness={0.28} />
      </mesh>

      {/* ── PRESS FRAME ──────────────────────────────────────────── */}
      {/*    TO REPLACE: useGLTF('/models/hydraulic_press.glb')       */}

      {/* Left column */}
      <mesh position={[-0.72, 1.60, 0]} castShadow>
        <boxGeometry args={[0.10, 3.20, 0.10]} />
        <meshPhysicalMaterial color="#404055" roughness={0.40} metalness={0.75} />
      </mesh>
      {/* Right column */}
      <mesh position={[0.72, 1.60, 0]} castShadow>
        <boxGeometry args={[0.10, 3.20, 0.10]} />
        <meshPhysicalMaterial color="#404055" roughness={0.40} metalness={0.75} />
      </mesh>
      {/* Top cross-beam */}
      <mesh position={[0, 3.22, 0]} castShadow>
        <boxGeometry args={[1.60, 0.12, 0.32]} />
        <meshPhysicalMaterial color="#2c2c3a" roughness={0.35} metalness={0.80} clearcoat={0.5} />
      </mesh>
      {/* Hydraulic cylinder (visible rod above press head) */}
      <mesh position={[0, 2.85, 0]} castShadow>
        <cylinderGeometry args={[0.10, 0.10, 0.60, 14]} />
        <meshPhysicalMaterial color="#888899" roughness={0.20} metalness={0.90} />
      </mesh>

      {/* ── PRESS HEAD (animated) ────────────────────────────────── */}
      <group ref={pressHeadRef} position={[0, PRESS_REST_Y, 0]}>
        {/* Main press block */}
        <mesh castShadow>
          <boxGeometry args={[0.78, 0.34, 0.56]} />
          <meshPhysicalMaterial
            color="#3a3a55" roughness={0.28} metalness={0.80}
            clearcoat={0.6} clearcoatRoughness={0.08}
          />
        </mesh>
        {/* Bottom face (the die that contacts the mold) */}
        <mesh position={[0, -0.20, 0]}>
          <boxGeometry args={[0.70, 0.06, 0.48]} />
          <meshPhysicalMaterial
            color="#f5c518" roughness={0.15} metalness={0.90}
            emissive="#f5c518"
            emissiveIntensity={mfgPhase === 'pressing' ? 0.6 : 0.08}
          />
        </mesh>
        {/* Side indicator lights */}
        {[-0.40, 0.40].map((x, i) => (
          <mesh key={i} position={[x, 0.08, 0]}>
            <sphereGeometry args={[0.045, 8, 8]} />
            <meshPhysicalMaterial
              color={mfgPhase === 'pressing' ? '#ff4444' : '#00ff88'}
              emissive={mfgPhase === 'pressing' ? '#ff4444' : '#00ff88'}
              emissiveIntensity={isMfg ? 1.4 : 0.30}
            />
          </mesh>
        ))}
      </group>

      {/* ── MATERIAL PIPE ────────────────────────────────────────── */}
      {/*    TO REPLACE: swap with pipe segment from GLB              */}
      {/* Vertical pipe body */}
      <mesh position={[0, 2.00, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.08, 1.40, 14]} />
        <meshPhysicalMaterial color="#556677" roughness={0.30} metalness={0.80} />
      </mesh>
      {/* Pipe exit funnel */}
      <mesh position={[0, 1.28, 0]} castShadow>
        <cylinderGeometry args={[0.05, 0.14, 0.18, 14]} />
        <meshPhysicalMaterial color="#445566" roughness={0.35} metalness={0.75} />
      </mesh>
      {/* Pipe elbow cap (top) */}
      <mesh position={[0, 2.74, 0]}>
        <cylinderGeometry args={[0.10, 0.10, 0.10, 14]} />
        <meshPhysicalMaterial color="#334455" roughness={0.40} metalness={0.85} />
      </mesh>

      {/* ── PELLET PARTICLES ─────────────────────────────────────── */}
      {Array.from({ length: PARTICLE_COUNT }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => { particleRefs.current[i] = el }}
          position={[0, -10, 0]}  // start hidden below scene
          visible={false}
        >
          <sphereGeometry args={[0.038, 7, 7]} />
          <meshPhysicalMaterial
            color="#88aacc" roughness={0.3} metalness={0.2}
            emissive="#4488aa" emissiveIntensity={0.3}
          />
        </mesh>
      ))}

      {/* ── MOLD (transparent container) ─────────────────────────── */}
      {/*    TO REPLACE: swap with glass mold from GLB                */}
      <mesh ref={moldRef} position={[0, 0.68, 0]} castShadow>
        <boxGeometry args={[0.68, 1.00, 0.50]} />
        <meshPhysicalMaterial
          color="#aaccee"
          transmission={0.80}
          ior={1.50}
          roughness={0.04}
          metalness={0}
          transparent
          opacity={0.35}
          thickness={0.5}
          envMapIntensity={1.2}
        />
      </mesh>

      {/* Mold frame edges */}
      {[
        { pos: [-0.35, 0.68, 0],   size: [0.03, 1.04, 0.54] },
        { pos: [ 0.35, 0.68, 0],   size: [0.03, 1.04, 0.54] },
        { pos: [0, 1.19, -0.26],   size: [0.70, 0.03, 0.03] },
        { pos: [0, 1.19,  0.26],   size: [0.70, 0.03, 0.03] },
        { pos: [0, 0.17, -0.26],   size: [0.70, 0.03, 0.03] },
        { pos: [0, 0.17,  0.26],   size: [0.70, 0.03, 0.03] },
      ].map((f, i) => (
        <mesh key={i} position={f.pos}>
          <boxGeometry args={f.size} />
          <meshPhysicalMaterial color="#334455" roughness={0.30} metalness={0.85} />
        </mesh>
      ))}

      {/* ── FILL LEVEL inside mold ─────────────────────────────────── */}
      {/* scaleY is animated 0→1 during 'filling' phase               */}
      <mesh
        ref={fillRef}
        position={[0, 0.20, 0]}  // pivot at bottom of mold
        scale={[0.58, 0.001, 0.40]}
      >
        <boxGeometry args={[1, 1, 1]} />   {/* unit cube, scaled via scale prop */}
        <meshPhysicalMaterial
          color="#3399ff" roughness={0.50} metalness={0.10}
          emissive="#1166cc" emissiveIntensity={0.15}
        />
      </mesh>

      {/* ── FINISHED BOTTLE ──────────────────────────────────────── */}
      {/*    TO REPLACE: swap with high-quality bottle GLB            */}
      {bottleVisible && (
        <group ref={bottleRef} position={[0, 0.50, 0]} scale={[0, 0, 0]}>
          {/* Bottle body */}
          <mesh castShadow>
            <cylinderGeometry args={[0.18, 0.16, 0.72, 18]} />
            <meshPhysicalMaterial
              color="#88eebb"
              transmission={0.90}
              ior={1.50}
              roughness={0.04}
              metalness={0}
              transparent
              opacity={0.80}
              thickness={0.4}
              envMapIntensity={2.0}
            />
          </mesh>
          {/* Bottle neck */}
          <mesh position={[0, 0.50, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.13, 0.24, 14]} />
            <meshPhysicalMaterial
              color="#88eebb" transmission={0.88}
              ior={1.50} roughness={0.04}
              transparent opacity={0.80}
            />
          </mesh>
          {/* Cap */}
          <mesh position={[0, 0.64, 0]} castShadow>
            <cylinderGeometry args={[0.07, 0.07, 0.08, 14]} />
            <meshPhysicalMaterial color="#00cc66" roughness={0.30} metalness={0.20} />
          </mesh>
          {/* Recycled label strip */}
          <mesh position={[0, 0.12, 0.19]}>
            <boxGeometry args={[0.24, 0.20, 0.01]} />
            <meshPhysicalMaterial
              color="#00ff88" emissive="#00ff88" emissiveIntensity={0.50}
              roughness={0.20}
            />
          </mesh>
        </group>
      )}

      {/* ── BASE SUPPORT STRUCTURE ───────────────────────────────── */}
      <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.90, 0.16, 0.68]} />
        <meshPhysicalMaterial color="#1e1e2c" roughness={0.55} metalness={0.60} />
      </mesh>
      {/* Heated base glow strip */}
      <mesh position={[0, 0.17, 0]}>
        <boxGeometry args={[0.84, 0.02, 0.62]} />
        <meshPhysicalMaterial
          color="#ff6600"
          emissive="#ff6600"
          emissiveIntensity={
            mfgPhase === 'pressing' ? 1.2
            : mfgPhase === 'filled'  ? 0.45
            : 0.10
          }
          roughness={0.20}
        />
      </mesh>

      {/* ── HTML LABELS ──────────────────────────────────────────── */}
      {isMenu && (
        <Html position={[0, 2.10, 0]} center distanceFactor={8}>
          <div
            className="scene-label"
            style={{ cursor: 'pointer' }}
            onClick={onMfgClick}
          >
            🏭 Manufacturing
          </div>
        </Html>
      )}
      {isMfg && mfgPhase !== 'done' && (
        <Html position={[0, 2.60, 0]} center distanceFactor={6}>
          <div className="scene-subtitle">
            {mfgPhase === 'idle'     && 'Awaiting pellets…'}
            {mfgPhase === 'filling'  && 'Dispensing pellets…'}
            {mfgPhase === 'filled'   && 'Ready to press'}
            {mfgPhase === 'pressing' && 'Thermal forming…'}
          </div>
        </Html>
      )}
      {isMfg && mfgPhase === 'done' && (
        <Html position={[0, 2.60, 0]} center distanceFactor={6}>
          <div className="scene-subtitle" style={{ color: '#00ff88', borderColor: 'rgba(0,255,136,0.4)' }}>
            ✓ Bottle created!
          </div>
        </Html>
      )}
    </group>
  )
}
