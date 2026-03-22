/**
 * AlleyLoadingScene.jsx — Act 3: The Back Alley (後巷裝載)
 * ─────────────────────────────────────────────────────────
 * Cinematic back-alley loading scene. Player clicks 3 recycled bales
 * to fly them into the truck bed via a parabolic GSAP arc.
 * After all 3 land, a 4-step departure cutscene plays automatically:
 *   1. Camera pans to low dramatic angle behind the truck
 *   2. Truck drives forward down the alley
 *   3. Truck turns the corner and slides behind the wall
 *   4. onSceneComplete('TRANSITION_3') fires
 *
 * GSAP vs R3F position conflict: bale groups have NO declarative
 * `position` prop — positions are set imperatively on mount so R3F
 * reconciliation never resets what GSAP is animating.
 *
 * Camera takeover: a useFrame registered here runs AFTER
 * CameraController's useFrame (later in JSX order), so its lookAt
 * override wins during the cutscene.
 *
 * Props:
 *   onBaleLoaded    ()=>void      called each time a bale lands in truck
 *   onSceneComplete (state)=>void called at end of departure cutscene
 */
import React, { useRef, useState, useEffect, useCallback } from 'react'
import { useThree, useFrame } from '@react-three/fiber'
import { Html, useGLTF } from '@react-three/drei'
import { useControls, folder } from 'leva'
import * as THREE from 'three'
import gsap from 'gsap'

// ── Layout ─────────────────────────────────────────────────────────────────
const ALLEY_HALF_Z = 16        // alley extends z = -16 to +13
const ALLEY_HALF_X = 5         // x = -5 to +5
const WALL_H       = 7
const WALL_TH      = 0.45

// ── Truck ──────────────────────────────────────────────────────────────────
// Group origin at world [TRUCK_X, 0, TRUCK_Z].
// Truck faces -Z: cab at local z = -3.0 to -1.0, bed at local z = -0.5 to +2.6.
// Bed opening faces +Z (toward the camera) for loading.
const TRUCK_X = 0.5
const TRUCK_Z = -2.0

// ── Bale definitions ───────────────────────────────────────────────────────
const BALE_DEFS = [
  {
    id: 'cardboard', label: 'Cardboard',
    color: '#7a5030', emissive: '#3a200e',
    size: [0.88, 0.58, 0.70],
    pos: [-1.8, 0.29, 6.5],
  },
  {
    id: 'plastic', label: 'Plastic',
    color: '#1e4a7a', emissive: '#0a2040',
    size: [0.88, 0.58, 0.70],
    pos: [0.5, 0.29, 7.0],
  },
  {
    id: 'metal', label: 'Metal',
    color: '#505e6c', emissive: '#1c2630',
    size: [0.88, 0.58, 0.70],
    pos: [2.2, 0.29, 6.5],
  },
]

// World-space bale landing slots inside the truck bed.
// Truck bed local z: -0.5 → 2.6  →  world z: -2.5 → 0.6
// Bale top of bed floor: world y ≈ 0.90
const BALE_DESTS = [
  [TRUCK_X, 0.90, TRUCK_Z + 0.5],   // slot 0 — deepest in bed
  [TRUCK_X, 0.90, TRUCK_Z + 1.1],   // slot 1
  [TRUCK_X, 0.90, TRUCK_Z + 1.7],   // slot 2 — closest to opening
]

// ── Cutscene camera targets ────────────────────────────────────────────────
const CS_CAM_POS  = { x: 0.5, y: 0.72, z: 3.8 }
const CS_CAM_LOOK = new THREE.Vector3(0.5, 0.35, TRUCK_Z - 12)

// ── TruckBody ─────────────────────────────────────────────────────────────
function TruckBody() {
  return (
    <group>
      {/* Chassis */}
      <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.85, 0.44, 6.2]} />
        <meshPhysicalMaterial color="#161620" metalness={0.65} roughness={0.42} />
      </mesh>

      {/* Cab body */}
      <mesh position={[0, 1.12, -1.80]} castShadow>
        <boxGeometry args={[1.70, 1.36, 2.1]} />
        <meshPhysicalMaterial color="#1c2840" metalness={0.42} roughness={0.56} />
      </mesh>

      {/* Cab roof */}
      <mesh position={[0, 1.87, -1.80]}>
        <boxGeometry args={[1.72, 0.13, 2.05]} />
        <meshPhysicalMaterial color="#141e30" metalness={0.55} roughness={0.4} />
      </mesh>

      {/* Windshield */}
      <mesh position={[0, 1.12, -0.74]}>
        <boxGeometry args={[1.55, 0.88, 0.06]} />
        <meshPhysicalMaterial
          color="#4a6898" metalness={0.1} roughness={0.04}
          transparent opacity={0.5}
        />
      </mesh>

      {/* Headlights */}
      {[-0.63, 0.63].map((x, i) => (
        <mesh key={i} position={[x, 0.74, -2.93]}>
          <boxGeometry args={[0.32, 0.17, 0.04]} />
          <meshPhysicalMaterial
            color="#fffae0" emissive="#fffae0" emissiveIntensity={0.75}
            roughness={0.08}
          />
        </mesh>
      ))}

      {/* Bed floor */}
      <mesh position={[0, 0.50, 1.05]} castShadow receiveShadow>
        <boxGeometry args={[1.50, 0.12, 3.1]} />
        <meshPhysicalMaterial color="#111120" metalness={0.48} roughness={0.68} />
      </mesh>

      {/* Bed left wall */}
      <mesh position={[-0.74, 0.93, 1.05]} castShadow>
        <boxGeometry args={[0.10, 0.86, 3.1]} />
        <meshPhysicalMaterial color="#1a1a28" metalness={0.52} roughness={0.52} />
      </mesh>

      {/* Bed right wall */}
      <mesh position={[0.74, 0.93, 1.05]} castShadow>
        <boxGeometry args={[0.10, 0.86, 3.1]} />
        <meshPhysicalMaterial color="#1a1a28" metalness={0.52} roughness={0.52} />
      </mesh>

      {/* Bed back wall */}
      <mesh position={[0, 0.93, 2.65]} castShadow>
        <boxGeometry args={[1.50, 0.86, 0.10]} />
        <meshPhysicalMaterial color="#1a1a28" metalness={0.52} roughness={0.52} />
      </mesh>

      {/* Wheels ×4 */}
      {[
        [-0.95, 0.36, -1.90], [ 0.95, 0.36, -1.90],
        [-0.95, 0.36,  1.55], [ 0.95, 0.36,  1.55],
      ].map(([wx, wy, wz], i) => (
        <group key={i} position={[wx, wy, wz]}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.36, 0.36, 0.27, 18]} />
            <meshPhysicalMaterial color="#161616" roughness={0.92} metalness={0.05} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.16, 0.16, 0.29, 10]} />
            <meshPhysicalMaterial color="#606878" metalness={0.88} roughness={0.18} />
          </mesh>
        </group>
      ))}

      {/* Eco-Sort green decal strips on cab sides */}
      {[-0.87, 0.87].map((x, i) => (
        <mesh key={i} position={[x, 0.96, -1.8]}>
          <boxGeometry args={[0.022, 0.28, 1.7]} />
          <meshPhysicalMaterial
            color="#00ff88" emissive="#00ff88" emissiveIntensity={0.7}
            roughness={0.1}
          />
        </mesh>
      ))}
    </group>
  )
}

// ── BaleItem ────────────────────────────────────────────────────────────────
// Uses NO `position` prop on the group — initialized imperatively to avoid
// R3F reconciler fighting GSAP on re-renders caused by hover state changes.
function BaleItem({ def, onRef, onClick, isLoaded }) {
  const [hovered, setHovered] = useState(false)
  const innerRef = useRef()

  const setRef = useCallback((el) => {
    innerRef.current = el
    onRef(el)
  }, [onRef])

  // Set world position imperatively on mount (no position prop → R3F never resets it)
  useEffect(() => {
    if (innerRef.current) {
      innerRef.current.position.set(def.pos[0], def.pos[1], def.pos[2])
    }
  }, []) // eslint-disable-line

  return (
    <group ref={setRef}>
      {/* Bale body */}
      <mesh
        castShadow
        onClick={isLoaded ? undefined : (e) => { e.stopPropagation(); onClick(def.id) }}
        onPointerEnter={isLoaded ? undefined : () => { setHovered(true);  document.body.style.cursor = 'pointer' }}
        onPointerLeave={isLoaded ? undefined : () => { setHovered(false); document.body.style.cursor = 'default' }}
      >
        <boxGeometry args={def.size} />
        <meshPhysicalMaterial
          color={def.color}
          emissive={def.emissive}
          emissiveIntensity={hovered ? 1.4 : 0.30}
          roughness={0.72}
          metalness={0.18}
        />
      </mesh>

      {/* Binding straps — two gold horizontal bands */}
      {[-0.14, 0.14].map((dz, i) => (
        <mesh key={i} position={[0, 0, dz]}>
          <boxGeometry args={[def.size[0] + 0.012, 0.055, 0.042]} />
          <meshPhysicalMaterial
            color="#ffd93d" emissive="#ffd93d" emissiveIntensity={0.28}
            metalness={0.45} roughness={0.28}
          />
        </mesh>
      ))}

      {/* Hover label */}
      {!isLoaded && (
        <Html position={[0, def.size[1] / 2 + 0.28, 0]} center distanceFactor={6}>
          <div style={{
            color: hovered ? '#ffffff' : 'rgba(255,255,255,0.55)',
            fontFamily: 'Inter, sans-serif',
            fontWeight: 700,
            fontSize: '10px',
            letterSpacing: '0.10em',
            textTransform: 'uppercase',
            whiteSpace: 'nowrap',
            background: 'rgba(0,0,0,0.55)',
            padding: '2px 7px',
            borderRadius: '4px',
            userSelect: 'none',
            pointerEvents: 'none',
            transition: 'color 0.15s',
          }}>
            {def.label}
          </div>
        </Html>
      )}
    </group>
  )
}

// ── Lamp post geometry ──────────────────────────────────────────────────────
function StreetLamp({ position }) {
  return (
    <group position={position}>
      {/* Pole */}
      <mesh position={[0, 2.8, 0]} castShadow>
        <cylinderGeometry args={[0.055, 0.07, 5.6, 10]} />
        <meshPhysicalMaterial color="#2a2a38" metalness={0.75} roughness={0.3} />
      </mesh>
      {/* Horizontal arm */}
      <mesh position={[0.65, 5.4, 0]} castShadow>
        <boxGeometry args={[1.3, 0.07, 0.07]} />
        <meshPhysicalMaterial color="#2a2a38" metalness={0.75} roughness={0.3} />
      </mesh>
      {/* Lamp head */}
      <mesh position={[1.3, 5.3, 0]}>
        <boxGeometry args={[0.22, 0.14, 0.22]} />
        <meshPhysicalMaterial
          color="#fffae0" emissive="#fffae0" emissiveIntensity={2.2}
          roughness={0.1}
        />
      </mesh>
    </group>
  )
}

// ── Main scene component ───────────────────────────────────────────────────
export default function AlleyLoadingScene({ onBaleLoaded, onSceneComplete }) {
  const { camera } = useThree()

  // ── GLB assets ────────────────────────────────────────────────────────────
  const truckModel = useGLTF('/models/truckkun.glb')

  // ── Leva: truck position and rotation ────────────────────────────────────
  const { truckPos, truckRot } = useControls({
    '🚛 Truck': folder({
      truckPos: { value: [TRUCK_X, 0, TRUCK_Z], step: 0.05 },
      truckRot: { value: [0, 1.55, 0],           step: 0.05 },
    }, { collapsed: true }),
  })

  // ── Refs ──────────────────────────────────────────────────────────────────
  const truckRef        = useRef()
  const baleGroupRefs   = useRef({})       // id → THREE.Group
  const loadedCountRef  = useRef(0)
  const nextSlotRef     = useRef(0)
  const cutsceneRef     = useRef(false)
  const camLookRef      = useRef(new THREE.Vector3(0.5, 0.3, -1))

  // Apply Leva truck transform (skipped once cutscene has started)
  useEffect(() => {
    if (!truckRef.current || cutsceneRef.current) return
    truckRef.current.position.set(truckPos[0], truckPos[1], truckPos[2])
    truckRef.current.rotation.set(truckRot[0], truckRot[1], truckRot[2])
  }, [truckPos, truckRot])

  // ── React state (only for UI gating and triggering cutscene) ─────────────
  const [loadedIds, setLoadedIds] = useState([])

  // ── Bale click handler ────────────────────────────────────────────────────
  const handleBaleClick = useCallback((id) => {
    if (loadedCountRef.current >= 3) return
    const group = baleGroupRefs.current[id]
    if (!group) return

    const slot    = nextSlotRef.current
    nextSlotRef.current  += 1
    loadedCountRef.current += 1

    const dest = BALE_DESTS[slot]

    // Parabolic arc: X/Z move at constant speed; Y rises then falls
    const tl = gsap.timeline()

    tl.to(group.position, {
      x: dest[0],
      z: dest[2],
      duration: 0.90,
      ease: 'none',
    }, 0)

    tl.to(group.position, {
      y: 5.0,
      duration: 0.36,
      ease: 'power2.out',
    }, 0)

    tl.to(group.position, {
      y: dest[1],
      duration: 0.54,
      ease: 'power2.in',
    }, '>')

    onBaleLoaded?.()
    setLoadedIds((prev) => [...prev, id])
  }, [onBaleLoaded])

  // ── Departure cutscene (fires when all 3 bales loaded) ───────────────────
  useEffect(() => {
    if (loadedIds.length < 3) return

    // Brief pause to let the last bale settle visually
    const kickoff = setTimeout(() => {
      if (!truckRef.current) return

      cutsceneRef.current = true

      // Hide all bale groups when the truck starts moving
      const hideBales = () => {
        Object.values(baleGroupRefs.current).forEach((g) => { if (g) g.visible = false })
      }

      const tl = gsap.timeline()

      // ── Step 1: Camera sweeps to low-angle position (1.3 s) ────────────
      tl.to(camera.position, {
        x: CS_CAM_POS.x, y: CS_CAM_POS.y, z: CS_CAM_POS.z,
        duration: 1.3,
        ease: 'power2.inOut',
      }, 0)
      tl.to(camLookRef.current, {
        x: CS_CAM_LOOK.x, y: CS_CAM_LOOK.y, z: CS_CAM_LOOK.z,
        duration: 1.3,
        ease: 'power2.inOut',
      }, 0)

      // ── Step 2: Truck drives forward down the alley (2.4 s) ────────────
      tl.call(hideBales, [], 0.6)
      tl.to(truckRef.current.position, {
        z: TRUCK_Z - 14,
        duration: 2.4,
        ease: 'power2.in',
      }, 0.9)

      // ── Step 3: Truck turns corner — rotation then lateral slide ────────
      tl.to(truckRef.current.rotation, {
        y: -Math.PI / 2,
        duration: 0.65,
        ease: 'power2.inOut',
      }, '+=0.08')
      tl.to(truckRef.current.position, {
        x: ALLEY_HALF_X + 4,    // behind right wall
        duration: 1.0,
        ease: 'power2.in',
      }, '<0.2')

      // ── Step 4: Trigger transition ──────────────────────────────────────
      tl.call(() => {
        onSceneComplete?.('TRANSITION_3')
      }, [], '+=0.85')
    }, 350)

    return () => clearTimeout(kickoff)
  }, [loadedIds]) // eslint-disable-line

  // ── Camera override: runs after CameraController's useFrame ──────────────
  useFrame(() => {
    if (cutsceneRef.current) {
      camera.lookAt(camLookRef.current)
    }
  })

  // ── Register bale group ref callback (stable per bale) ───────────────────
  const makeRefHandler = useCallback((id) => (el) => {
    baleGroupRefs.current[id] = el
  }, [])

  return (
    <group>

      {/* ── LIGHTING ─────────────────────────────────────────────────────── */}
      <ambientLight color="#0e0e22" intensity={0.45} />

      {/* Streetlamp: warm cone pointing at the loading area */}
      <pointLight
        position={[2.8, 6.2, 2.0]}
        color="#fff8d0"
        intensity={4.5}
        distance={18}
        decay={1.8}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.001}
      />

      {/* Soft blue-purple fill — night sky ambient */}
      <pointLight position={[-2, 3.5, 7]} color="#1a1a4a" intensity={0.8} distance={18} decay={2} />

      {/* Dim back-fill lighting the alley depth */}
      <pointLight position={[0, 2, -8]} color="#0a0a18" intensity={0.55} distance={16} decay={2} />

      {/* ── GROUND — dark asphalt ────────────────────────────────────────── */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[ALLEY_HALF_X * 2, ALLEY_HALF_Z * 2]} />
        <meshPhysicalMaterial color="#0b0b12" roughness={0.96} metalness={0.03} />
      </mesh>

      {/* Asphalt centre line (worn dashes) */}
      {Array.from({ length: 10 }).map((_, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, -10 + i * 2.8]}>
          <planeGeometry args={[0.10, 1.2]} />
          <meshBasicMaterial color="#282830" transparent opacity={0.7} />
        </mesh>
      ))}

      {/* ── WALLS ────────────────────────────────────────────────────────── */}
      {/* Left wall */}
      <mesh position={[-(ALLEY_HALF_X + WALL_TH / 2), WALL_H / 2, -1.5]} receiveShadow castShadow>
        <boxGeometry args={[WALL_TH, WALL_H, ALLEY_HALF_Z * 2]} />
        <meshPhysicalMaterial color="#1e0e0a" roughness={0.94} metalness={0.0} />
      </mesh>

      {/* Right wall */}
      <mesh position={[ALLEY_HALF_X + WALL_TH / 2, WALL_H / 2, -1.5]} receiveShadow castShadow>
        <boxGeometry args={[WALL_TH, WALL_H, ALLEY_HALF_Z * 2]} />
        <meshPhysicalMaterial color="#1a0c08" roughness={0.94} metalness={0.0} />
      </mesh>

      {/* Back wall (alley dead end, far from camera) */}
      <mesh position={[0, WALL_H / 2, -(ALLEY_HALF_Z)]} receiveShadow>
        <boxGeometry args={[ALLEY_HALF_X * 2 + WALL_TH * 2, WALL_H, WALL_TH]} />
        <meshPhysicalMaterial color="#1c0c08" roughness={0.95} metalness={0.0} />
      </mesh>

      {/* Neon eco strip on left wall (atmosphere) */}
      <mesh position={[-(ALLEY_HALF_X - 0.01), 0.08, -1.5]}>
        <boxGeometry args={[0.025, 0.04, 14]} />
        <meshPhysicalMaterial
          color="#00ff88" emissive="#00ff88" emissiveIntensity={0.85}
          roughness={0.1}
        />
      </mesh>

      {/* ── STREET LAMP ──────────────────────────────────────────────────── */}
      <StreetLamp position={[1.5, 0, 2.5]} />

      {/* ── DUMPSTER (left wall, near background) ────────────────────────── */}
      <group position={[-3.8, 0, 0.5]}>
        {/* Body */}
        <mesh position={[0, 0.55, 0]} castShadow>
          <boxGeometry args={[1.1, 1.1, 0.9]} />
          <meshPhysicalMaterial color="#0d2a0d" metalness={0.5} roughness={0.45} />
        </mesh>
        {/* Lid */}
        <mesh position={[0, 1.13, -0.08]}>
          <boxGeometry args={[1.1, 0.06, 0.74]} />
          <meshPhysicalMaterial color="#0a200a" metalness={0.55} roughness={0.4} />
        </mesh>
        {/* Recycling symbol */}
        <mesh position={[0.56, 0.55, 0]}>
          <boxGeometry args={[0.02, 0.5, 0.5]} />
          <meshPhysicalMaterial color="#00ff88" emissive="#00ff88" emissiveIntensity={0.5} roughness={0.2} />
        </mesh>
      </group>

      {/* ── BARRELS (right wall) ─────────────────────────────────────────── */}
      {[[3.5, 0, 3.8], [4.1, 0, 4.4], [3.8, 0, 4.9]].map(([bx, by, bz], i) => (
        <group key={i} position={[bx, by, bz]}>
          <mesh position={[0, 0.35, 0]} castShadow>
            <cylinderGeometry args={[0.22, 0.24, 0.70, 14]} />
            <meshPhysicalMaterial color="#2a1a0e" metalness={0.6} roughness={0.4} />
          </mesh>
          {/* Barrel rim */}
          <mesh position={[0, 0.70, 0]}>
            <torusGeometry args={[0.225, 0.018, 6, 14]} />
            <meshPhysicalMaterial color="#4a3a2a" metalness={0.7} roughness={0.3} />
          </mesh>
        </group>
      ))}

      {/* ── TRUCK ────────────────────────────────────────────────────────── */}
      {/* Outer group carries the ref + initial position; GSAP animates it.  */}
      {/* TruckBody replaced by the truckkun.glb model via <primitive>.      */}
      <group ref={truckRef}>
        <primitive object={truckModel.scene.clone()} />
      </group>

      {/* ── BALES ────────────────────────────────────────────────────────── */}
      {BALE_DEFS.map((def) => (
        <BaleItem
          key={def.id}
          def={def}
          onRef={makeRefHandler(def.id)}
          onClick={handleBaleClick}
          isLoaded={loadedIds.includes(def.id)}
        />
      ))}

    </group>
  )
}

useGLTF.preload('/models/truckkun.glb')
