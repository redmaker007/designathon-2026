/**
 * BalingStation.jsx — Act 4: Baling & Shipping (back-left of desk)
 * ──────────────────────────────────────────────────────────────────
 * Drag the three compressed bales into the truck bed.
 * When balesInTruck === 3 the truck rumbles, drives off-screen,
 * resets off the other side, and glides back empty.
 *
 * World position: STATION_POS = [-3.5, 0, -1.5]
 *
 * Drag mechanic:
 *  • onPointerDown on a bale starts the drag (stopPropagation so the
 *    drag-plane beneath doesn't also fire a "down").
 *  • A large transparent plane at y=0.02 catches all onPointerMove /
 *    onPointerUp events, even when the cursor is over another bale,
 *    because we do NOT stopPropagation on bale moves.
 *  • A native window pointerup listener handles "released outside
 *    the 3D canvas" edge-case.
 *
 * TO REPLACE WITH GLB:
 *   Truck & bales: swap <mesh> blocks with useGLTF primitives.
 *   Keep all GSAP / event logic — it runs on refs, not geometries.
 */
import React, { useRef, useState, useEffect, useCallback } from 'react'
import { Html } from '@react-three/drei'
import gsap from 'gsap'
import { useControls } from 'leva'

// ── World position of this station group ───────────────────────────────────
export const STATION_POS = [-3.5, 0, -1.5]

// ── Bale descriptors ───────────────────────────────────────────────────────
const BALES = [
  { id: 0, restPos: [-0.52, 0.18, -0.35], color: '#8B5E3C', label: 'Cardboard' },
  { id: 1, restPos: [-0.52, 0.18,  0.10], color: '#224DA8', label: 'Plastic'   },
  { id: 2, restPos: [-0.52, 0.18,  0.55], color: '#778899', label: 'Metal'     },
]
const BALE_SIZE = [0.34, 0.28, 0.30]

// ── Truck-bed snap slots (local to this group) ─────────────────────────────
const TRUCK_SNAP_POS = [
  [1.60, 0.56, -0.22],
  [2.04, 0.56,  0.03],
  [2.48, 0.56,  0.26],
]
const TRUCK_BED_CENTER = { x: 2.04, z: 0.03 }
const SNAP_RADIUS      = 0.90
const TRUCK_REST_X     = 1.85

// ── Helpers ────────────────────────────────────────────────────────────────
const dist2D = (ax, az, bx, bz) => Math.sqrt((ax - bx) ** 2 + (az - bz) ** 2)

export default function BalingStation({
  sceneState,
  balesInTruck,
  onBaleSnapped,
  onBaleReset,
  onBalingClick,
}) {
    const { balingX, balingZ } = useControls('📍 站点位置 (Positions)', {
    balingX: { value: -2.9, min: -8, max: 8, step: 0.1, label: '打包站 X' },
    balingZ: { value: -1.5, min: -4, max: 4, step: 0.1, label: '打包站 Z' },
  })
  const truckRef      = useRef()
  const baleRefs      = useRef([null, null, null])
  const snappedRef    = useRef([false, false, false])
  const draggingId    = useRef(null)
  const dragStart     = useRef({ lx: 0, lz: 0 })  // local cursor at drag start
  const baleStart     = useRef({ x: 0, z: 0 })    // bale local pos at drag start
  const [isTruckAnim, setTruckAnim] = useState(false)

  const isMenu   = sceneState === 'MENU'
  const isBaling = sceneState === 'BALING'

  // ── Snap logic (shared by 3D up-event and global pointerup) ─────────────
  const resolveSnap = useCallback(
    (id) => {
      const ref = baleRefs.current[id]
      if (!ref || snappedRef.current[id]) return

      const d = dist2D(
        ref.position.x, ref.position.z,
        TRUCK_BED_CENTER.x, TRUCK_BED_CENTER.z
      )

      if (d < SNAP_RADIUS && balesInTruck < 3) {
        const sp = TRUCK_SNAP_POS[balesInTruck]
        snappedRef.current[id] = true
        gsap.to(ref.position, {
          x: sp[0], y: sp[1], z: sp[2],
          duration: 0.32, ease: 'back.out(2.2)',
        })
        onBaleSnapped?.()
      } else {
        const rest = BALES[id].restPos
        gsap.to(ref.position, {
          x: rest[0], y: rest[1], z: rest[2],
          duration: 0.55, ease: 'elastic.out(1, 0.55)',
        })
      }
    },
    [balesInTruck, onBaleSnapped]
  )

  // ── Truck departure animation ────────────────────────────────────────────
  const animateTruck = useCallback(() => {
    if (!truckRef.current || isTruckAnim) return
    setTruckAnim(true)

    const tl = gsap.timeline({ onComplete: () => setTruckAnim(false) })

    // 1. Rumble (excitement shake)
    tl.to(truckRef.current.position, { x: TRUCK_REST_X + 0.09, duration: 0.07, ease: 'none' })
    tl.to(truckRef.current.position, { x: TRUCK_REST_X - 0.09, duration: 0.07, ease: 'none' })
    tl.to(truckRef.current.position, { x: TRUCK_REST_X,        duration: 0.07, ease: 'none' })

    // 2. Drive off screen to the right
    tl.to(truckRef.current.position, {
      x: TRUCK_REST_X + 22,
      duration: 1.15,
      ease: 'power2.in',
    })

    // 3. Instant reset: teleport to left, reset bales
    tl.call(() => {
      if (!truckRef.current) return
      truckRef.current.position.x = TRUCK_REST_X - 22
      snappedRef.current = [false, false, false]
      BALES.forEach((b, i) => {
        baleRefs.current[i]?.position.set(...b.restPos)
      })
      onBaleReset?.()
    })

    // 4. Drive back in from the left
    tl.to(truckRef.current.position, {
      x: TRUCK_REST_X,
      duration: 1.45,
      ease: 'power3.out',
    })
  }, [isTruckAnim, onBaleReset])

  useEffect(() => {
    if (balesInTruck === 3) animateTruck()
  }, [balesInTruck]) // eslint-disable-line

  // ── Global pointer-up safety net (covers releasing outside canvas) ───────
  useEffect(() => {
    if (!isBaling) return
    const onGlobalUp = () => {
      const id = draggingId.current
      if (id === null) return
      draggingId.current = null
      document.body.style.cursor = 'default'
      resolveSnap(id)
    }
    window.addEventListener('pointerup', onGlobalUp)
    return () => window.removeEventListener('pointerup', onGlobalUp)
  }, [isBaling, resolveSnap])

  // ── Pointer handlers ─────────────────────────────────────────────────────
  const handleBaleDown = useCallback(
    (e, id) => {
      if (!isBaling || snappedRef.current[id] || isTruckAnim) return
      e.stopPropagation()
      draggingId.current = id
      document.body.style.cursor = 'grabbing'
      const ref = baleRefs.current[id]
      // Record where the ray hit in local space (x,z only; y irrelevant for desk drag)
      dragStart.current = {
      lx: e.point.x - balingX,
      lz: e.point.z - balingZ,
    }
      baleStart.current = { x: ref.position.x, z: ref.position.z }
    },
    [isBaling, isTruckAnim]
  )

  // Called by the drag plane (and also bale meshes as fallback).
  // e.point is the ray intersection with the plane at y≈0.02,
  // giving accurate desk-surface coordinates.
  const handleDragMove = useCallback((e) => {
    const id = draggingId.current
    if (id === null) return
    const ref = baleRefs.current[id]
    if (!ref) return
    const lx = e.point.x - balingX
    const lz = e.point.z - balingZ
    ref.position.x = baleStart.current.x + (lx - dragStart.current.lx)
    ref.position.z = baleStart.current.z + (lz - dragStart.current.lz)
    ref.position.y = 0.22 // slight lift while dragging
  }, [])

  const handleDragUp = useCallback((e) => {
    const id = draggingId.current
    if (id === null) return
    draggingId.current = null
    document.body.style.cursor = 'default'
    resolveSnap(id)
  }, [resolveSnap])

  return (
    <group position={[balingX, 0, balingZ]}>

      {/* ── PLATFORM BASE ────────────────────────────────────────── */}
      <mesh position={[0.6, -0.056, 0.12]} receiveShadow castShadow>
        <boxGeometry args={[4.8, 0.11, 2.2]} />
        <meshPhysicalMaterial color="#252535" roughness={0.72} metalness={0.30} />
      </mesh>

      {/* ── BALING PRESS MACHINE ─────────────────────────────────── */}
      {/*    TO REPLACE: useGLTF('/models/baling_press.glb')          */}
      <group position={[-1.12, 0, 0.10]}>
        {/* Body */}
        <mesh position={[0, 0.52, 0]} castShadow>
          <boxGeometry args={[0.72, 1.04, 0.88]} />
          <meshPhysicalMaterial
            color="#3c3c50" roughness={0.48} metalness={0.60} clearcoat={0.35}
          />
        </mesh>
        {/* Ram (yellow) */}
        <mesh position={[0, 0.90, 0]} castShadow>
          <boxGeometry args={[0.64, 0.17, 0.78]} />
          <meshPhysicalMaterial
            color="#f5c518" roughness={0.32} metalness={0.55}
            emissive="#f5c518" emissiveIntensity={0.14}
          />
        </mesh>
        {/* Warning stripe */}
        <mesh position={[0.37, 0.42, 0]}>
          <boxGeometry args={[0.02, 0.82, 0.87]} />
          <meshPhysicalMaterial color="#f5c518" emissive="#f5c518" emissiveIntensity={0.22} />
        </mesh>
        {/* Status light */}
        <mesh position={[-0.37, 0.80, 0]}>
          <sphereGeometry args={[0.052, 10, 10]} />
          <meshPhysicalMaterial
            color="#00ff88" emissive="#00ff88"
            emissiveIntensity={isBaling ? 1.6 : 0.35}
          />
        </mesh>
        {/* Output chute */}
        <mesh position={[0.40, 0.24, 0]} castShadow>
          <boxGeometry args={[0.18, 0.48, 0.66]} />
          <meshPhysicalMaterial color="#1e1e28" roughness={0.6} metalness={0.5} />
        </mesh>
      </group>

      {/* ── THREE BALES ──────────────────────────────────────────── */}
      {/*    TO REPLACE: swap each <mesh> with useGLTF primitive      */}
      {BALES.map((bale, i) => (
        <group key={bale.id}>
          <mesh
            ref={(el) => { baleRefs.current[i] = el }}
            position={bale.restPos}
            castShadow
            onPointerDown={(e) => handleBaleDown(e, i)}
            onPointerEnter={() => {
              if (isBaling && !snappedRef.current[i] && draggingId.current === null)
                document.body.style.cursor = 'grab'
            }}
            onPointerLeave={() => {
              if (draggingId.current === null)
                document.body.style.cursor = 'default'
            }}
          >
            <boxGeometry args={BALE_SIZE} />
            <meshPhysicalMaterial
              color={bale.color}
              roughness={0.78}
              metalness={i === 2 ? 0.45 : 0.04}
            />
          </mesh>
          {/* Binding band (decorative, static) */}
          <mesh position={[bale.restPos[0], bale.restPos[1] + 0.05, bale.restPos[2]]}>
            <boxGeometry args={[BALE_SIZE[0] + 0.01, 0.025, 0.025]} />
            <meshPhysicalMaterial color="#1a1a1a" metalness={0.85} roughness={0.2} />
          </mesh>
        </group>
      ))}

      {/* ── TRUCK ────────────────────────────────────────────────── */}
      {/*    TO REPLACE: useGLTF('/models/truck.glb')                 */}
      <group ref={truckRef} position={[TRUCK_REST_X, 0, 0.06]}>
        {/* Cab */}
        <mesh position={[-0.60, 0.39, 0]} castShadow>
          <boxGeometry args={[0.78, 0.78, 0.96]} />
          <meshPhysicalMaterial
            color="#1a3a6a" roughness={0.26} metalness={0.60} clearcoat={0.85}
          />
        </mesh>
        {/* Windshield */}
        <mesh position={[-0.16, 0.52, 0]}>
          <boxGeometry args={[0.04, 0.40, 0.72]} />
          <meshPhysicalMaterial
            color="#88ccff" transmission={0.65} ior={1.45}
            roughness={0.02} transparent opacity={0.70}
          />
        </mesh>
        {/* Headlights */}
        {[-0.34, 0.34].map((z, i) => (
          <mesh key={i} position={[-1.01, 0.24, z]}>
            <boxGeometry args={[0.04, 0.12, 0.16]} />
            <meshPhysicalMaterial
              color="#ffffcc" emissive="#ffffaa"
              emissiveIntensity={0.8} roughness={0.1}
            />
          </mesh>
        ))}
        {/* Bed floor */}
        <mesh position={[0.62, 0.16, 0]} receiveShadow castShadow>
          <boxGeometry args={[1.52, 0.32, 1.06]} />
          <meshPhysicalMaterial color="#2a2a2a" roughness={0.80} metalness={0.30} />
        </mesh>
        {/* Bed walls */}
        {[
          { pos: [0.62,  0.50, -0.57], size: [1.52, 0.66, 0.07] },
          { pos: [0.62,  0.50,  0.57], size: [1.52, 0.66, 0.07] },
          { pos: [1.43,  0.50,  0.00], size: [0.07, 0.66, 1.06] },
        ].map((w, i) => (
          <mesh key={i} position={w.pos} castShadow>
            <boxGeometry args={w.size} />
            <meshPhysicalMaterial color="#1c1c1c" roughness={0.70} metalness={0.40} />
          </mesh>
        ))}
        {/* Chassis rail */}
        <mesh position={[0.18, -0.06, 0]}>
          <boxGeometry args={[2.35, 0.09, 0.60]} />
          <meshPhysicalMaterial color="#111" metalness={0.80} roughness={0.30} />
        </mesh>
        {/* Wheels (4) */}
        {[[-0.52, -0.54], [-0.52, 0.54], [1.12, -0.54], [1.12, 0.54]].map(([wx, wz], i) => (
          <mesh key={i} position={[wx, -0.03, wz]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.18, 0.18, 0.11, 14]} />
            <meshPhysicalMaterial color="#111" roughness={0.90} metalness={0.10} />
          </mesh>
        ))}
        {/* ECO DELIVERY accent strip */}
        <mesh position={[0.20, 0.56, -0.64]}>
          <boxGeometry args={[1.42, 0.11, 0.01]} />
          <meshPhysicalMaterial
            color="#00ff88" emissive="#00ff88" emissiveIntensity={0.55} roughness={0.20}
          />
        </mesh>
      </group>

      {/* ── INVISIBLE DRAG PLANE ─────────────────────────────────── */}
      {/* Large transparent plane at desk level catches all pointer  */}
      {/* move/up events, even when cursor is over a bale mesh.      */}
      {isBaling && (
        <mesh
          position={[0.60, 0.02, 0.12]}
          rotation={[-Math.PI / 2, 0, 0]}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragUp}
        >
          <planeGeometry args={[18, 14]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}

      {/* ── HTML LABELS ──────────────────────────────────────────── */}
      {isMenu && (
        <Html position={[0.60, 1.65, 0]} center distanceFactor={8}>
          <div
            className="scene-label"
            style={{ cursor: 'pointer' }}
            onClick={onBalingClick}
          >
            📦 Baling &amp; Shipping
          </div>
        </Html>
      )}
      {isBaling && (
        <Html position={[0.60, 1.90, 0]} center distanceFactor={6}>
          <div className="scene-subtitle">
            Drag bales into the truck bed
          </div>
        </Html>
      )}
    </group>
  )
}
