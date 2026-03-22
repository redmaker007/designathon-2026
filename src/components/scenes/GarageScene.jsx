/**
 * GarageScene.jsx — Act 1: The Garage (車庫清理)  V6
 * ────────────────────────────────────────────────────
 * V6 changes (camera-driven inspection):
 *   • Items NEVER move or scale during the inspect phase.
 *   • Clicking an item computes its true bounding-box centre via
 *     THREE.Box3.setFromObject and GSAP-animates the CAMERA to a
 *     close-up offset above that centre.
 *   • A local useFrame override runs after CameraController's so it
 *     wins the lookAt call while camOverrideRef is true.
 *   • Camera restores to the garage default simultaneously with the
 *     item fly-to-bin animation (or immediately on Back).
 *   • Removed: zoomPos / zoomScale Leva controls, all item zoom/snap
 *     GSAP, continuous useFrame spin.
 *
 * Interaction mechanic:
 *   Click item  → camera zooms to bbox centre of item.
 *   Back button → camera returns to default garage view.
 *   Throw btn   → item arcs into bin; camera restores in parallel.
 */
import React, { useRef, useEffect, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html, useGLTF } from '@react-three/drei'
import { useControls, folder } from 'leva'
import * as THREE from 'three'
import gsap from 'gsap'

const TRASH_GLB = '/models/trash_and_debris.glb'

// Default garage camera preset — mirrors CameraController SCENE_GARAGE defaults
const CAM_DEFAULT_POS  = { x: 0.0, y: 2.8, z: 7.0 }
const CAM_DEFAULT_LOOK = { x: 0.0, y: 0.8, z: 0.0 }

// Close-up offset applied on top of each item's bbox centre
const FOCUS_OFFSET_Y = 0.8
const FOCUS_OFFSET_Z = 1.5

// ── Trash item definitions ────────────────────────────────────────────────
export const TRASH_ITEMS = [
  { id: 'can',       label: 'Rusted Can',    emoji: '🥫', recyclable: true,  geoNode: 'Can_1_RustyCans_0',              matName: 'RustyCans'      },
  { id: 'bottle',    label: 'Cardboard Box', emoji: '📰', recyclable: true,  geoNode: 'CardboardBox_1_CardboardPaper_0', matName: 'CardboardPaper' },
  { id: 'newspaper', label: 'Glass Bottle',  emoji: '🧴', recyclable: true,  geoNode: 'GlassBottle_1_GlassBottles_0',   matName: 'GlassBottles'   },
  { id: 'wrapper',   label: 'Trash Bag',     emoji: '🗑️', recyclable: false, geoNode: 'TrashBag_1_TrashBag_0',          matName: 'TrashBag'       },
  { id: 'styrofoam', label: 'Coffee Cup',    emoji: '☕', recyclable: false, geoNode: 'Coffee_Cup_FastFoodTrash_0',     matName: 'FastFoodTrash'  },
]

const FIREWORK_COLORS = ['#00ff88', '#4a9eff', '#ffd93d', '#ff9944', '#ff6b6b', '#cc88ff']
const FIREWORK_COUNT  = 30

// ── GarbageBin ────────────────────────────────────────────────────────────
// gltfScene is passed in from GarageScene (trashcan.glb / unrecycletrashcan.glb).
function GarbageBin({ position, type, gltfScene }) {
  const isRecycle   = type === 'recycle'
  const accentColor = isRecycle ? '#00ff88' : '#ff4444'
  const labelText   = isRecycle ? '♻ RECYCLE' : '✕ NON-RECYCLE'
  const glowRgba    = isRecycle ? 'rgba(0,255,136,0.9)' : 'rgba(255,68,68,0.9)'

  return (
    <group position={position}>
      <primitive object={gltfScene} />
      <pointLight position={[0, 0.55, 0.4]} color={accentColor} intensity={0.45} distance={2.0} decay={2} />
      <Html position={[0, 1.48, 0]} center distanceFactor={5}>
        <div style={{
          color: accentColor, fontFamily: 'Inter, sans-serif', fontWeight: 800,
          fontSize: '12px', letterSpacing: '0.1em', whiteSpace: 'nowrap',
          textShadow: `0 0 10px ${glowRgba}`, userSelect: 'none',
        }}>
          {labelText}
        </div>
      </Html>
    </group>
  )
}

// ── TrashItem ─────────────────────────────────────────────────────────────
/**
 * V6: Items stay on the floor at all times.
 *
 * restPos / restScale / meshRot (Leva) position the item on the floor.
 * flyingRef guards the Leva live-update effect so dragging a slider
 * cannot snap a mid-flight item.
 *
 * onClick computes the mesh's true bounding-box centre via THREE.Box3
 * and passes (id, center) to onItemClick — GarageScene handles the camera.
 */
function TrashItem({
  item,
  isCleared, pendingBin, anyFocused,
  binTargets, geometry, material,
  restPos, restScale, meshRot,
  gltfScene,
  onItemClick, onThrowComplete,
}) {
  const groupRef  = useRef()
  const flyingRef = useRef(false)

  // Always-current refs so GSAP closures never capture stale values
  const onThrowCompleteRef = useRef(onThrowComplete)
  onThrowCompleteRef.current = onThrowComplete

  // ── Mount: set initial floor position imperatively ────────────────────
  // No position/scale props on the group — prevents R3F reconciler from
  // clobbering GSAP-animated values on re-render.
  useEffect(() => {
    const g = groupRef.current
    if (!g) return
    g.position.set(restPos[0], restPos[1], restPos[2])
    g.scale.setScalar(restScale)
    g.rotation.set(0, 0, 0)
  }, []) // eslint-disable-line

  // ── Leva live-update: reposition only when idle (not flying) ─────────
  useEffect(() => {
    const g = groupRef.current
    if (!g || flyingRef.current) return
    g.position.set(restPos[0], restPos[1], restPos[2])
    g.scale.setScalar(restScale)
  }, [restPos, restScale])

  // ── Fly into bin ──────────────────────────────────────────────────────
  useEffect(() => {
    const g = groupRef.current
    if (!pendingBin || !g) return

    flyingRef.current = true

    const target = binTargets[pendingBin]

    gsap.killTweensOf(g.position)
    gsap.killTweensOf(g.scale)
    gsap.killTweensOf(g.rotation)

    const tl = gsap.timeline({
      onComplete: () => {
        flyingRef.current = false
        onThrowCompleteRef.current?.()
      },
    })

    // Parabolic arc from the item's current floor position
    tl.to(g.position, {
      x: target.x,
      y: target.y + 1.2,
      z: (g.position.z + target.z) * 0.5,
      duration: 0.28, ease: 'power2.out',
    })
    tl.to(g.position, {
      x: target.x, y: target.y, z: target.z,
      duration: 0.30, ease: 'power2.in',
    })
    // Shrink concurrently
    tl.to(g.scale, { x: 0, y: 0, z: 0, duration: 0.55, ease: 'back.in(1.8)' }, 0)

    return () => tl.kill()
  }, [pendingBin]) // eslint-disable-line

  if (isCleared) return null

  const canClick = !anyFocused && !pendingBin

  // Shared event handlers — on the group so they fire for both mesh and
  // primitive children without duplicating the Box3 logic.
  const handleClick = (e) => {
    e.stopPropagation()
    if (!canClick) return
    // Use the whole group for bbox — accurate even for multi-mesh GLTFs
    const box    = new THREE.Box3().setFromObject(groupRef.current)
    const center = box.getCenter(new THREE.Vector3())
    onItemClick(item.id, center)
  }

  return (
    <group
      ref={groupRef}
      onClick={handleClick}
      onPointerEnter={() => { if (canClick) document.body.style.cursor = 'pointer' }}
      onPointerLeave={() => { document.body.style.cursor = 'default' }}
    >
      {gltfScene ? (
        // Standalone GLB — wrap in a group so meshRot applies cleanly
        <group rotation={meshRot}>
          <primitive object={gltfScene} />
        </group>
      ) : (
        <mesh
          geometry={geometry}
          material={material}
          rotation={meshRot}
          castShadow
        />
      )}
    </group>
  )
}

// ── Main scene component ───────────────────────────────────────────────────
export default function GarageScene({
  garageScore,
  selectedTrash,
  clearedTrash,
  pendingThrow,
  onTrashClick,
  onThrowAnimComplete,
  onSceneComplete,
}) {
  const { camera }   = useThree()
  const fireworkRefs = useRef([])

  // ── Camera override (beats CameraController's useFrame because
  //    GarageScene mounts after it in the tree) ──────────────────────────
  const camOverrideRef = useRef(false)
  const camLookRef     = useRef(new THREE.Vector3(
    CAM_DEFAULT_LOOK.x, CAM_DEFAULT_LOOK.y, CAM_DEFAULT_LOOK.z,
  ))

  // Bbox centre of focused item — drives the inspection spotlight
  const [focusCenter, setFocusCenter] = useState(null)

  // ── GLB assets ────────────────────────────────────────────────────────
  const { nodes: trashNodes, materials: trashMaterials } = useGLTF(TRASH_GLB)
  const paperModel      = useGLTF('/models/paper01.glb')
  const canModel        = useGLTF('/models/can.glb')
  const plasticModel    = useGLTF('/models/plastic.glb')
  const friesbagModel   = useGLTF('/models/friesbag.glb')
  const recycleBin      = useGLTF('/models/trashcan.glb')
  const unrecycleBin    = useGLTF('/models/unrecycletrashcan.glb')

  // ── Leva controls ─────────────────────────────────────────────────────
  const {
    recycleBinPos, nonRecycleBinPos,
    item1Pos, item1Scale, item1Rot,
    item2Pos, item2Scale, item2Rot,
    item3Pos, item3Scale, item3Rot,
    item4Pos, item4Scale, item4Rot,
    item5Pos, item5Scale, item5Rot,
  } = useControls({
    '🗑️ Bins Position': folder({
      recycleBinPos:    { value: [-4, 0.5, -2], step: 0.1 },
      nonRecycleBinPos: { value: [ 4, 0.5, -2], step: 0.1 },
    }, { collapsed: true }),

    '📦 Trash Items Transform': folder({
      'Item 1 (Metal)': folder({
        item1Pos:   { value: [ 3.85, -3.10,  1.80], step: 0.05 },
        item1Scale: { value: 1, min: 0.01, max: 10, step: 0.01 },
        item1Rot:   { value: [1.57,  0.40,  0.50], step: 0.05 },
      }, { collapsed: true }),
      'Item 2 (Paper)': folder({
        item2Pos:   { value: [-2.20, -0.25,  2.00], step: 0.05 },
        item2Scale: { value: 1, min: 0.01, max: 10, step: 0.01 },
        item2Rot:   { value: [0.17,  0.00,  0.00], step: 0.05 },
      }, { collapsed: true }),
      'Item 3 (Glass)': folder({
        item3Pos:   { value: [ 0.30, -4.30,  0.90], step: 0.05 },
        item3Scale: { value: 1, min: 0.01, max: 10, step: 0.01 },
        item3Rot:   { value: [1.57,  0.30,  0.00], step: 0.05 },
      }, { collapsed: true }),
      'Item 4 (Trash Bag)': folder({
        item4Pos:   { value: [ 4.70,  0.10,  2.75], step: 0.05 },
        item4Scale: { value: 0.04, min: 0.01, max: 10, step: 0.01 },
        item4Rot:   { value: [1.72,  3.40, -0.55], step: 0.05 },
      }, { collapsed: true }),
      'Item 5 (Coffee Cup)': folder({
        item5Pos:   { value: [-3.55,  3.65,  7.60], step: 0.05 },
        item5Scale: { value: 1, min: 0.01, max: 10, step: 0.01 },
        item5Rot:   { value: [1.57,  0.00, -0.98], step: 0.05 },
      }, { collapsed: true }),
    }, { collapsed: true }),
  })

  const ITEM_LEVA = [
    { pos: item1Pos, scale: item1Scale, rot: item1Rot },
    { pos: item2Pos, scale: item2Scale, rot: item2Rot },
    { pos: item3Pos, scale: item3Scale, rot: item3Rot },
    { pos: item4Pos, scale: item4Scale, rot: item4Rot },
    { pos: item5Pos, scale: item5Scale, rot: item5Rot },
  ]

  // Fly-to destinations (+1.1 for bin mouth height)
  const binTargets = {
    'recycle':     { x: recycleBinPos[0],    y: recycleBinPos[1]    + 1.1, z: recycleBinPos[2]    },
    'non-recycle': { x: nonRecycleBinPos[0], y: nonRecycleBinPos[1] + 1.1, z: nonRecycleBinPos[2] },
  }

  // ── Camera override useFrame ──────────────────────────────────────────
  // Runs after CameraController's useFrame (later in mount order),
  // so this lookAt call wins when the override is active.
  useFrame(() => {
    if (camOverrideRef.current) camera.lookAt(camLookRef.current)
  })

  // ── Camera zoom-in (called from TrashItem onClick) ────────────────────
  const handleItemClick = (id, center) => {
    setFocusCenter(center)
    gsap.killTweensOf(camera.position)
    gsap.killTweensOf(camLookRef.current)
    camOverrideRef.current = true
    gsap.to(camera.position, {
      x: center.x,
      y: center.y + FOCUS_OFFSET_Y,
      z: center.z + FOCUS_OFFSET_Z,
      duration: 0.65, ease: 'power2.inOut',
    })
    gsap.to(camLookRef.current, {
      x: center.x, y: center.y, z: center.z,
      duration: 0.65, ease: 'power2.inOut',
    })
    onTrashClick(id)
  }

  // ── Camera restore (fires when selectedTrash clears: Back or Throw) ───
  useEffect(() => {
    // Skip the initial render (no override active yet)
    if (selectedTrash || !camOverrideRef.current) return
    setFocusCenter(null)
    gsap.killTweensOf(camera.position)
    gsap.killTweensOf(camLookRef.current)
    gsap.to(camera.position, {
      x: CAM_DEFAULT_POS.x, y: CAM_DEFAULT_POS.y, z: CAM_DEFAULT_POS.z,
      duration: 0.65, ease: 'power2.inOut',
    })
    gsap.to(camLookRef.current, {
      x: CAM_DEFAULT_LOOK.x, y: CAM_DEFAULT_LOOK.y, z: CAM_DEFAULT_LOOK.z,
      duration: 0.65, ease: 'power2.inOut',
      onComplete: () => { camOverrideRef.current = false },
    })
  }, [selectedTrash]) // eslint-disable-line

  // Lighting driven by score
  const sf               = garageScore / 5
  const ambientIntensity = 0.07 + sf * 0.50
  const bulbIntensity    = 0.55 + sf * 2.40
  const neonIntensity    = 0.35 + sf * 0.85

  const anyFocused = !!selectedTrash || !!pendingThrow

  // ── Win condition ──────────────────────────────────────────────────────
  useEffect(() => {
    if (garageScore < 5) return

    fireworkRefs.current.forEach((p, i) => {
      if (!p) return
      const angle  = (i / FIREWORK_COUNT) * Math.PI * 2 + (Math.random() - 0.5) * 0.5
      const radius = 1.2 + Math.random() * 2.2
      const rise   = 1.8 + Math.random() * 2.8
      p.position.set(0, 0.5, 0)
      p.scale.set(1, 1, 1)
      p.visible = true
      gsap.to(p.position, {
        x: Math.cos(angle) * radius, y: rise, z: Math.sin(angle) * radius,
        duration: 1.1 + Math.random() * 0.7, ease: 'power2.out',
      })
      gsap.to(p.scale, {
        x: 0, y: 0, z: 0,
        duration: 0.55 + Math.random() * 0.35,
        delay:    0.85 + Math.random() * 0.35,
        ease: 'power2.in',
        onComplete: () => { if (p) p.visible = false },
      })
    })

    const timer = setTimeout(() => onSceneComplete?.('TRANSITION_1'), 2800)
    return () => {
      clearTimeout(timer)
      gsap.killTweensOf(fireworkRefs.current)
    }
  }, [garageScore]) // eslint-disable-line

  return (
    <group>

      {/* ── LIGHTING ──────────────────────────────────────────────── */}
      <ambientLight color="#1a1828" intensity={ambientIntensity} />

      <pointLight
        position={[0, 4.0, 0.5]} color="#fff8e8"
        intensity={bulbIntensity} distance={16} decay={1.6}
        castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.001}
      />
      <pointLight position={[0, 1.8, 6.5]} color="#10101a" intensity={0.25} distance={9} />

      {garageScore === 5 && (
        <pointLight position={[0, 1.5, 0]} color="#00ff88" intensity={1.8} distance={8} decay={2} />
      )}
      {/* Inspection spotlight — positioned at the focused item's bbox centre */}
      {focusCenter && (
        <pointLight
          position={[focusCenter.x, focusCenter.y + 0.8, focusCenter.z]}
          color="#6abaff" intensity={1.4} distance={3.5} decay={2}
        />
      )}

      {/* ── ENVIRONMENT ───────────────────────────────────────────── */}

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[22, 22]} />
        <meshPhysicalMaterial color="#111118" roughness={0.94} metalness={0.04} />
      </mesh>

      <mesh position={[0, 2.5, -7.5]} receiveShadow>
        <boxGeometry args={[18, 5.5, 0.18]} />
        <meshPhysicalMaterial color="#131320" roughness={0.90} />
      </mesh>

      <mesh position={[-7, 2.5, -1.5]} receiveShadow>
        <boxGeometry args={[0.18, 5.5, 18]} />
        <meshPhysicalMaterial color="#111120" roughness={0.90} />
      </mesh>

      <mesh position={[7, 2.5, -1.5]} receiveShadow>
        <boxGeometry args={[0.18, 5.5, 18]} />
        <meshPhysicalMaterial color="#111120" roughness={0.90} />
      </mesh>

      <mesh position={[0, 5.0, -1.5]}>
        <boxGeometry args={[18, 0.15, 20]} />
        <meshPhysicalMaterial color="#0e0e18" roughness={0.96} />
      </mesh>

      {/* Neon strip */}
      <mesh position={[0, 0.06, -7.3]}>
        <boxGeometry args={[9, 0.04, 0.02]} />
        <meshPhysicalMaterial color="#00ff88" emissive="#00ff88" emissiveIntensity={neonIntensity} roughness={0.1} />
      </mesh>

      {/* Overhead light cage */}
      <mesh position={[0, 3.92, 0.5]} castShadow>
        <boxGeometry args={[0.22, 0.08, 0.22]} />
        <meshPhysicalMaterial color="#2a2a38" metalness={0.85} roughness={0.2} />
      </mesh>

      {/* ── BINS ──────────────────────────────────────────────────── */}
      <GarbageBin position={recycleBinPos}    type="recycle"     gltfScene={recycleBin.scene.clone()}   />
      <GarbageBin position={nonRecycleBinPos} type="non-recycle" gltfScene={unrecycleBin.scene.clone()} />

      {/* ── FLOOR TRASH ITEMS ─────────────────────────────────────── */}
      {TRASH_ITEMS.map((item, i) => {
        const { pos, scale, rot } = ITEM_LEVA[i]
        const isThrowing = pendingThrow?.id === item.id
        return (
          <TrashItem
            key={item.id}
            item={item}
            // Items 0-2 each have their own standalone GLB;
            // items 3-4 still pull geometry/material from the bundle.
            geometry={i >= 4 ? trashNodes[item.geoNode]?.geometry : undefined}
            material={i >= 4 ? trashMaterials[item.matName]        : undefined}
            gltfScene={
              i === 0 ? canModel.scene.clone()       :
              i === 1 ? paperModel.scene.clone()     :
              i === 2 ? plasticModel.scene.clone()   :
              i === 3 ? friesbagModel.scene.clone()  :
              undefined
            }
            restPos={pos}
            restScale={scale}
            meshRot={rot}
            isCleared={clearedTrash.includes(item.id)}
            pendingBin={isThrowing ? pendingThrow.bin : null}
            anyFocused={anyFocused}
            binTargets={binTargets}
            onItemClick={handleItemClick}
            onThrowComplete={() => onThrowAnimComplete(item.id)}
          />
        )
      })}

      {/* ── FIREWORKS ─────────────────────────────────────────────── */}
      {Array.from({ length: FIREWORK_COUNT }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => { fireworkRefs.current[i] = el }}
          position={[0, -20, 0]}
          visible={false}
        >
          <sphereGeometry args={[0.06 + (i % 3) * 0.02, 7, 7]} />
          <meshPhysicalMaterial
            color={FIREWORK_COLORS[i % FIREWORK_COLORS.length]}
            emissive={FIREWORK_COLORS[i % FIREWORK_COLORS.length]}
            emissiveIntensity={3.0}
            roughness={0.15}
          />
        </mesh>
      ))}

    </group>
  )
}

useGLTF.preload(TRASH_GLB)
useGLTF.preload('/models/paper01.glb')
useGLTF.preload('/models/can.glb')
useGLTF.preload('/models/plastic.glb')
useGLTF.preload('/models/friesbag.glb')
useGLTF.preload('/models/trashcan.glb')
useGLTF.preload('/models/unrecycletrashcan.glb')
