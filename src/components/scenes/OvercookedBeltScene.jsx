/**
 * OvercookedBeltScene.jsx — Act 2: The Sorting Game (分類遊戲)
 * ────────────────────────────────────────────────────────────
 * Overcooked-style god-view sorting game.
 * 3 parallel conveyor belts run LEFT → RIGHT along the X-axis.
 *   Belt A (Top):    z = -3  →  Destination: Plastic  (blue)
 *   Belt B (Middle): z =  0  →  Destination: Paper    (gold)
 *   Belt C (Bottom): z = +3  →  Destination: Glass    (green)
 *
 * Items spawn at x = -12 on a RANDOM belt and travel in the +x direction.
 * Two switchers let the player re-route items between adjacent belts:
 *   Switcher 1 at x = -3: toggles A (z=-3) ↔ B (z= 0)
 *   Switcher 2 at x = +3: toggles B (z= 0) ↔ C (z=+3)
 * When a switcher is active it smoothly interpolates the item's Z coordinate
 * to the adjacent belt over SWITCH_DIST units of X travel.
 * Score 15 correct exits (item on correct z-lane at x=+12) → win.
 *
 * Architecture: all per-frame game state lives in useRef (zero re-renders
 * during gameplay). React state only drives mount/unmount of mesh JSX.
 *
 * Recommended CameraController SCENE_SORTING preset:
 *   position [0, 16, 5], lookAt [0, 0, 0], FOV 68
 */
import React, { useRef, useEffect, useState, useCallback, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html, useGLTF } from '@react-three/drei'
import { useControls, folder } from 'leva'
import * as THREE from 'three'
import gsap from 'gsap'

// ── Constants ─────────────────────────────────────────────────────────────
const BELT_Z       = [-3, 0, 3]    // Z positions of belts A, B, C
const BELT_W       = 1.20          // belt width in Z
const BELT_TH      = 0.14          // belt thickness in Y
const BELT_LEN     = 24            // belt length along X (-12 → +12)
const SPAWN_X      = -12
const EXIT_X       = 12
const SW1_X        = -3            // Switcher 1: A ↔ B
const SW2_X        =  3            // Switcher 2: B ↔ C
const SWITCH_DIST  = 1.6           // X-distance over which Z lerp completes
const BELT_SPEED   = 2.6           // units / second along +x
const SPAWN_INTV   = 2200          // ms between spawns
const SCORE_TARGET = 15
const Y_ON_BELT    = 0.22          // item Y — sits on top of belt surface

const ITEM_TYPES        = ['plastic', 'paper', 'glass']
const CORRECT_BELT      = { plastic: 0, paper: 1, glass: 2 }
const ITEM_COLORS       = { plastic: '#4a9eff', paper: '#f0e8a0', glass: '#88eebb' }
const BELT_SURFACE_COLS = ['#0e2240', '#2a2010', '#0a2818']
const BELT_EDGE_COLS    = ['#4a9eff', '#f0c060', '#00ff88']
const DEST_LABELS       = ['PLASTIC', 'PAPER', 'METAL']
const BELT_LABEL_COLS   = ['#4a9eff', '#ffd93d', '#00ff88']

const WIN_COLORS = ['#00ff88', '#4a9eff', '#ffd93d', '#ff9944', '#cc88ff']
const WIN_COUNT  = 40

function easeIO(t) { return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t }

let _uid = 0
function nextId() { return `it_${++_uid}` }

// ── BeltMesh ───────────────────────────────────────────────────────────────
// One conveyor belt running left→right along X.
// Positioned at z = BELT_Z[beltIndex], geometry spans BELT_LEN in X.
function BeltMesh({ beltIndex }) {
  const z       = BELT_Z[beltIndex]
  const color   = BELT_SURFACE_COLS[beltIndex]
  const edgeCol = BELT_EDGE_COLS[beltIndex]

  return (
    <group position={[0, 0, z]}>
      {/* Main belt surface — X=length, Y=thickness, Z=width */}
      <mesh receiveShadow>
        <boxGeometry args={[BELT_LEN, BELT_TH, BELT_W]} />
        <meshPhysicalMaterial color={color} roughness={0.76} metalness={0.22} />
      </mesh>

      {/* Front edge glow strip (−Z side) */}
      <mesh position={[0, BELT_TH / 2, -BELT_W / 2 - 0.01]}>
        <boxGeometry args={[BELT_LEN, 0.025, 0.025]} />
        <meshPhysicalMaterial color={edgeCol} emissive={edgeCol} emissiveIntensity={1.4} roughness={0.1} />
      </mesh>

      {/* Back edge glow strip (+Z side) */}
      <mesh position={[0, BELT_TH / 2, BELT_W / 2 + 0.01]}>
        <boxGeometry args={[BELT_LEN, 0.025, 0.025]} />
        <meshPhysicalMaterial color={edgeCol} emissive={edgeCol} emissiveIntensity={1.4} roughness={0.1} />
      </mesh>

      {/* Left roller (spawn end) — cylinder axis along Z */}
      <mesh position={[-(BELT_LEN / 2) + 0.3, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[BELT_W / 2 - 0.02, BELT_W / 2 - 0.02, 0.08, 18]} />
        <meshPhysicalMaterial color="#2a2a38" metalness={0.85} roughness={0.2} />
      </mesh>

      {/* Right roller (exit end) — cylinder axis along Z */}
      <mesh position={[(BELT_LEN / 2) - 0.3, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[BELT_W / 2 - 0.02, BELT_W / 2 - 0.02, 0.08, 18]} />
        <meshPhysicalMaterial color="#2a2a38" metalness={0.85} roughness={0.2} />
      </mesh>

      {/* Destination label at exit end (right side) */}
      <Html position={[BELT_LEN / 2 - 0.2, 0.55, 0]} center distanceFactor={8}>
        <div style={{
          color: BELT_LABEL_COLS[beltIndex],
          fontFamily: 'Inter, sans-serif',
          fontWeight: 800,
          fontSize: '11px',
          letterSpacing: '0.13em',
          textTransform: 'uppercase',
          whiteSpace: 'nowrap',
          textShadow: `0 0 12px ${BELT_LABEL_COLS[beltIndex]}cc`,
          userSelect: 'none',
          pointerEvents: 'none',
        }}>
          {DEST_LABELS[beltIndex]}
        </div>
      </Html>

      {/* Soft point light riding along the belt */}
      <pointLight position={[0, 1.4, 0]} color={edgeCol} intensity={0.22} distance={16} decay={2} />
    </group>
  )
}

// ── SwitcherUnit ──────────────────────────────────────────────────────────
/**
 * Physical diverter gate bridging two Z-adjacent belts at a given X position.
 *
 * Visual anatomy (all positioned in the group's local space, centred at midZ):
 *   • Bridge plate  — flat metal slide spanning the gap between the two belts.
 *   • Bridge rails  — two thin edge rails that glow the state colour.
 *   • Base housing  — structural spine running full Z span.
 *   • Diverter arm  — GSAP-rotates 45° around Y when active; green ON / red OFF.
 *   • Pivot knuckle — cylindrical collar at arm centre for realism.
 *   • Status LED    — colour-matched sphere above the arm.
 *   • Point light   — local glow matching state colour.
 *   • Hitbox        — invisible box covering the whole unit; carries onClick.
 *   • Html label    — clear "↧ [label] : ON/OFF" badge above the LED.
 */
function SwitcherUnit({ posX, beltA, beltB, active, onClick, label }) {
  const armRef = useRef()
  const midZ   = (BELT_Z[beltA] + BELT_Z[beltB]) / 2
  const zSpan  = Math.abs(BELT_Z[beltB] - BELT_Z[beltA])   // always 3
  // bridge length = gap between belt edges, with a slight overlap each side
  const bridgeLen = zSpan - BELT_W + 0.18

  // GSAP-animates only the arm rotation; colours update declaratively on re-render
  useEffect(() => {
    if (!armRef.current) return
    gsap.to(armRef.current.rotation, {
      y: active ? Math.PI / 4 : 0,
      duration: 0.26,
      ease: 'back.out(2.0)',
    })
  }, [active])

  const onColor  = '#00ff88'
  const offColor = '#ff4444'
  const curColor = active ? onColor : offColor

  return (
    <group position={[posX, 0, midZ]}>

      {/* ── Task 1: Bridge plate — dark metal slide in the gap between belts ── */}
      <mesh position={[0, BELT_TH / 2 - 0.008, 0]} receiveShadow>
        <boxGeometry args={[0.54, 0.048, bridgeLen]} />
        <meshPhysicalMaterial color="#232332" metalness={0.74} roughness={0.42} />
      </mesh>

      {/* Bridge edge rails — glow the state colour */}
      {[-0.23, 0.23].map((xOff) => (
        <mesh key={xOff} position={[xOff, BELT_TH / 2 + 0.012, 0]}>
          <boxGeometry args={[0.032, 0.020, bridgeLen]} />
          <meshPhysicalMaterial
            color={curColor}
            emissive={curColor}
            emissiveIntensity={active ? 1.3 : 0.30}
            roughness={0.1}
          />
        </mesh>
      ))}

      {/* ── Base housing spine ── */}
      <mesh position={[0, 0.07, 0]} castShadow>
        <boxGeometry args={[0.30, 0.14, zSpan + 0.15]} />
        <meshPhysicalMaterial color="#1a1a2e" metalness={0.65} roughness={0.35} />
      </mesh>

      {/* ── Task 2: Diverter arm — rotates 45° around Y when active ── */}
      <group ref={armRef} position={[0, 0.20, 0]}>
        {/* Arm bar */}
        <mesh castShadow>
          <boxGeometry args={[0.13, 0.09, zSpan + 0.05]} />
          <meshPhysicalMaterial
            color={curColor}
            emissive={curColor}
            emissiveIntensity={active ? 0.72 : 0.22}
            metalness={0.58}
            roughness={0.28}
          />
        </mesh>
        {/* Central pivot knuckle */}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.070, 0.070, 0.16, 10]} />
          <meshPhysicalMaterial color="#28283c" metalness={0.90} roughness={0.14} />
        </mesh>
      </group>

      {/* ── Status LED ── */}
      <mesh position={[0, 0.37, 0]}>
        <sphereGeometry args={[0.064, 10, 10]} />
        <meshPhysicalMaterial
          color={curColor}
          emissive={curColor}
          emissiveIntensity={active ? 2.4 : 0.65}
          roughness={0.12}
        />
      </mesh>

      {/* Local glow matching state colour */}
      <pointLight
        position={[0, 0.55, 0]}
        color={curColor}
        intensity={active ? 0.90 : 0.22}
        distance={3.5}
        decay={2}
      />

      {/* ── Task 4: Generous invisible hitbox — entire unit is clickable ── */}
      <mesh
        position={[0, 0.22, 0]}
        onClick={(e) => { e.stopPropagation(); onClick() }}
        onPointerEnter={() => { document.body.style.cursor = 'pointer' }}
        onPointerLeave={() => { document.body.style.cursor = 'default' }}
      >
        <boxGeometry args={[1.0, 0.65, zSpan + 0.9]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* ── Task 3: Floating label — descriptive ON/OFF badge ── */}
      <Html position={[0, 0.88, 0]} center distanceFactor={8}>
        <div style={{
          background: active ? 'rgba(0,255,136,0.13)' : 'rgba(255,68,68,0.10)',
          border: `1px solid ${curColor}88`,
          borderRadius: '4px',
          padding: '3px 8px',
          color: curColor,
          fontFamily: 'Inter, sans-serif',
          fontWeight: 700,
          fontSize: '9px',
          letterSpacing: '0.10em',
          whiteSpace: 'nowrap',
          textShadow: `0 0 9px ${curColor}bb`,
          userSelect: 'none',
          pointerEvents: 'none',
        }}>
          {active ? `↧ ${label} : ON` : `↧ ${label} : OFF`}
        </div>
      </Html>
    </group>
  )
}

// ── ConveyorItem ────────────────────────────────────────────────────────────
// Position driven imperatively by useFrame via meshRefs. No rotation applied.
function ConveyorItem({ id, type, spawnBelt, meshRefs, modelScene }) {
  const cloned = useMemo(() => modelScene.clone(), [modelScene])
  return (
    <group
      ref={(el) => { if (el) meshRefs.current[id] = el }}
      position={[SPAWN_X, Y_ON_BELT, BELT_Z[spawnBelt]]}
    >
      <primitive object={cloned} />
    </group>
  )
}

// ── Main scene component ──────────────────────────────────────────────────
export default function OvercookedBeltScene({
  sortingScore,
  onItemScored,
  onSceneComplete,
}) {
  // ── GLB assets (A=plastic, B=paper, C=can) ──────────────────────────────
  const plasticModel = useGLTF('/models/plastic.glb')
  const paperModel   = useGLTF('/models/paper01.glb')
  const canModel     = useGLTF('/models/can.glb')
  const modelByType  = useMemo(() => ({
    plastic: plasticModel.scene,
    paper:   paperModel.scene,
    glass:   canModel.scene,
  }), [plasticModel, paperModel, canModel])

  // ── Leva: item position offset (X and Z per item type) ──────────────────
  const { itemXOffsetA, itemXOffsetB, itemXOffsetC,
          itemZOffsetA, itemZOffsetB, itemZOffsetC } = useControls({
    '📦 Item Position': folder({
      itemXOffsetA: { value: -2.7, min: -6, max: 6, step: 0.1 },
      itemXOffsetB: { value: 0,    min: -6, max: 6, step: 0.1 },
      itemXOffsetC: { value: 0,    min: -6, max: 6, step: 0.1 },
      itemZOffsetA: { value: 3.5,  min: -6, max: 6, step: 0.1 },
      itemZOffsetB: { value: 0,    min: -6, max: 6, step: 0.1 },
      itemZOffsetC: { value: 3.5,  min: -6, max: 6, step: 0.1 },
    }, { collapsed: true }),
  })
  // Stable refs so useFrame closure always reads latest values without re-render
  const itemXOffsetARef = useRef(-2.7)
  const itemXOffsetBRef = useRef(0)
  const itemXOffsetCRef = useRef(0)
  const itemZOffsetARef = useRef(3.5)
  const itemZOffsetBRef = useRef(0)
  const itemZOffsetCRef = useRef(3.5)
  itemXOffsetARef.current = itemXOffsetA
  itemXOffsetBRef.current = itemXOffsetB
  itemXOffsetCRef.current = itemXOffsetC
  itemZOffsetARef.current = itemZOffsetA
  itemZOffsetBRef.current = itemZOffsetB
  itemZOffsetCRef.current = itemZOffsetC

  // ── React state (mount/unmount only — never written per-frame) ──────────
  const [mountedItems, setMountedItems] = useState([])   // [{id, type, spawnBelt}]
  const [sw1Active,    setSw1Active]    = useState(false)
  const [sw2Active,    setSw2Active]    = useState(false)
  const [hasWon,       setHasWon]       = useState(false)

  // ── Refs: mutable game state (zero re-render overhead) ──────────────────
  const gameItems  = useRef(new Map())   // id → { id, type, beltIndex, x, zActual, crossedSw1, crossedSw2, switching }
  const meshRefs   = useRef({})          // id → group (position)
  const sw1Ref     = useRef(false)
  const sw2Ref     = useRef(false)
  const scoreRef   = useRef(0)
  const hasWonRef  = useRef(false)
  const spawnTimer = useRef(null)
  const fwRefs     = useRef([])

  // Keep refs in sync with React state so useFrame always reads current value
  useEffect(() => { sw1Ref.current = sw1Active }, [sw1Active])
  useEffect(() => { sw2Ref.current = sw2Active }, [sw2Active])
  useEffect(() => { scoreRef.current = sortingScore }, [sortingScore])

  // ── Spawner ──────────────────────────────────────────────────────────────
  const spawnItem = useCallback(() => {
    if (hasWonRef.current) return
    const id        = nextId()
    const type      = ITEM_TYPES[Math.floor(Math.random() * ITEM_TYPES.length)]
    const spawnBelt = Math.floor(Math.random() * 3)   // random belt, not necessarily correct

    gameItems.current.set(id, {
      id,
      type,
      beltIndex:  spawnBelt,
      x:          SPAWN_X,
      zActual:    BELT_Z[spawnBelt],
      crossedSw1: false,
      crossedSw2: false,
      switching:  null,
    })
    setMountedItems((prev) => [...prev, { id, type, spawnBelt }])
  }, [])

  useEffect(() => {
    if (hasWon) return
    spawnItem()
    spawnTimer.current = setInterval(spawnItem, SPAWN_INTV)
    return () => clearInterval(spawnTimer.current)
  }, [hasWon, spawnItem])

  // ── Win celebration ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!hasWon) return
    hasWonRef.current = true
    clearInterval(spawnTimer.current)
    setMountedItems([])
    gameItems.current.clear()

    fwRefs.current.forEach((p, i) => {
      if (!p) return
      const angle  = (i / WIN_COUNT) * Math.PI * 2 + (Math.random() - 0.5) * 0.6
      const radius = 2.0 + Math.random() * 4.0
      const rise   = 2.5 + Math.random() * 4.0
      p.position.set(0, 0.5, 0)
      p.scale.set(1, 1, 1)
      p.visible = true
      gsap.to(p.position, {
        x: Math.cos(angle) * radius,
        y: rise,
        z: Math.sin(angle) * radius,
        duration: 1.2 + Math.random() * 0.6,
        ease: 'power2.out',
      })
      gsap.to(p.scale, {
        x: 0, y: 0, z: 0,
        duration: 0.55 + Math.random() * 0.35,
        delay:    0.9  + Math.random() * 0.35,
        ease: 'power2.in',
        onComplete: () => { if (p) p.visible = false },
      })
    })

    const t = setTimeout(() => onSceneComplete?.('TRANSITION_2'), 2800)
    return () => clearTimeout(t)
  }, [hasWon]) // eslint-disable-line

  // ── useFrame: move items along X, check switchers, score exits ──────────
  useFrame((_, delta) => {
    if (hasWonRef.current) return

    const toRemove = []

    for (const [id, item] of gameItems.current) {
      // ── Advance along X ────────────────────────────────────────────────
      item.x += BELT_SPEED * delta

      // ── Switcher 1 check (x = -3, connects belts 0 ↔ 1) ──────────────
      if (!item.crossedSw1 && !item.switching && item.x >= SW1_X) {
        item.crossedSw1 = true
        if (sw1Ref.current && (item.beltIndex === 0 || item.beltIndex === 1)) {
          const toBelt = 1 - item.beltIndex   // 0→1 or 1→0
          item.switching = {
            fromZ:  BELT_Z[item.beltIndex],
            toZ:    BELT_Z[toBelt],
            toBelt,
            startX: SW1_X,
          }
        }
      }

      // ── Switcher 2 check (x = +3, connects belts 1 ↔ 2) ──────────────
      if (!item.crossedSw2 && !item.switching && item.x >= SW2_X) {
        item.crossedSw2 = true
        if (sw2Ref.current && (item.beltIndex === 1 || item.beltIndex === 2)) {
          const toBelt = item.beltIndex === 1 ? 2 : 1
          item.switching = {
            fromZ:  BELT_Z[item.beltIndex],
            toZ:    BELT_Z[toBelt],
            toBelt,
            startX: SW2_X,
          }
        }
      }

      // ── Smooth Z interpolation during lane change ──────────────────────
      if (item.switching) {
        const t = Math.min((item.x - item.switching.startX) / SWITCH_DIST, 1)
        item.zActual = item.switching.fromZ + (item.switching.toZ - item.switching.fromZ) * easeIO(t)
        if (t >= 1) {
          item.beltIndex = item.switching.toBelt
          item.switching = null
        }
      }

      // ── Apply position ─────────────────────────────────────────────────
      const isA = item.type === 'plastic'
      const isC = item.type === 'glass'
      const xOff = isA ? itemXOffsetARef.current : isC ? itemXOffsetCRef.current : itemXOffsetBRef.current
      const zOff = isA ? itemZOffsetARef.current : isC ? itemZOffsetCRef.current : itemZOffsetBRef.current
      const mesh = meshRefs.current[id]
      if (mesh) mesh.position.set(
        item.x + xOff,
        Y_ON_BELT,
        item.zActual + zOff,
      )

      // ── Exit scoring at x = +12 ────────────────────────────────────────
      if (item.x >= EXIT_X) {
        const correct = item.beltIndex === CORRECT_BELT[item.type]
        if (correct) {
          const newScore = scoreRef.current + 1
          scoreRef.current = newScore
          onItemScored?.(1)
          if (newScore >= SCORE_TARGET && !hasWonRef.current) {
            hasWonRef.current = true
            setHasWon(true)
          }
        } else {
          onItemScored?.(0)
        }
        toRemove.push(id)
      }
    }

    // ── Remove exited items from Map and React state ───────────────────
    if (toRemove.length > 0) {
      toRemove.forEach((id) => {
        gameItems.current.delete(id)
        delete meshRefs.current[id]
      })
      setMountedItems((prev) => prev.filter((it) => !toRemove.includes(it.id)))
    }
  })

  // ── Switcher click handlers ──────────────────────────────────────────────
  const toggleSw1 = useCallback(() => setSw1Active((v) => !v), [])
  const toggleSw2 = useCallback(() => setSw2Active((v) => !v), [])

  // ── Scene geometry ────────────────────────────────────────────────────────
  return (
    <group>

      {/* ── LIGHTING ─────────────────────────────────────────────────────── */}
      <ambientLight color="#181828" intensity={0.52} />

      {/* Main overhead fill — wide spread to cover 24-unit belt length */}
      <pointLight
        position={[0, 11, 0]}
        color="#fff8e8" intensity={4.5}
        distance={32} decay={1.5}
        castShadow shadow-mapSize={[1024, 1024]}
      />

      {/* Belt-tone accent lights (one per lane) */}
      <pointLight position={[0, 3, -3]} color="#4a9eff" intensity={0.5} distance={14} decay={2} />
      <pointLight position={[0, 3,  0]} color="#f0c060" intensity={0.4} distance={14} decay={2} />
      <pointLight position={[0, 3,  3]} color="#00ff88" intensity={0.5} distance={14} decay={2} />

      {/* ── FLOOR ────────────────────────────────────────────────────────── */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.09, 0]} receiveShadow>
        <planeGeometry args={[28, 16]} />
        <meshPhysicalMaterial color="#090916" roughness={0.93} metalness={0.04} />
      </mesh>

      {/* Vertical grid lines along Z at every 2.5 X units (travel progress markers) */}
      {Array.from({ length: 11 }).map((_, i) => (
        <mesh key={`vg${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[-12.5 + i * 2.5, -0.085, 0]}>
          <planeGeometry args={[0.018, 12]} />
          <meshBasicMaterial color="#1a1a2e" transparent opacity={0.9} />
        </mesh>
      ))}

      {/* Horizontal grid lines along X at belt gaps */}
      {[-4.5, -1.5, 1.5, 4.5].map((z, i) => (
        <mesh key={`hg${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.085, z]}>
          <planeGeometry args={[28, 0.018]} />
          <meshBasicMaterial color="#1a1a2e" transparent opacity={0.9} />
        </mesh>
      ))}

      {/* ── 3 CONVEYOR BELTS ─────────────────────────────────────────────── */}
      {[0, 1, 2].map((i) => <BeltMesh key={i} beltIndex={i} />)}

      {/* ── SWITCHERS ────────────────────────────────────────────────────── */}
      <SwitcherUnit posX={SW1_X} beltA={0} beltB={1} active={sw1Active} onClick={toggleSw1} label="Switch to Mid"    />
      <SwitcherUnit posX={SW2_X} beltA={1} beltB={2} active={sw2Active} onClick={toggleSw2} label="Switch to Bottom" />

      {/* ── SPAWN ZONE glows (left end, x = -12) ─────────────────────────── */}
      {[0, 1, 2].map((i) => (
        <mesh
          key={`sp${i}`}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[SPAWN_X + 0.35, BELT_TH / 2 + 0.002, BELT_Z[i]]}
        >
          <planeGeometry args={[0.6, BELT_W - 0.08]} />
          <meshBasicMaterial
            color={BELT_EDGE_COLS[i]} transparent opacity={0.20}
            side={THREE.DoubleSide} depthWrite={false}
          />
        </mesh>
      ))}

      {/* ── EXIT ZONE glows (right end, x = +12) ────────────────────────── */}
      {[0, 1, 2].map((i) => (
        <mesh
          key={`ex${i}`}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[EXIT_X - 0.35, BELT_TH / 2 + 0.002, BELT_Z[i]]}
        >
          <planeGeometry args={[0.6, BELT_W - 0.08]} />
          <meshBasicMaterial
            color={BELT_EDGE_COLS[i]} transparent opacity={0.26}
            side={THREE.DoubleSide} depthWrite={false}
          />
        </mesh>
      ))}

      {/* ── ITEMS (React-mounted; positions driven by useFrame) ─────────── */}
      {mountedItems.map(({ id, type, spawnBelt }) => (
        <ConveyorItem key={id} id={id} type={type} spawnBelt={spawnBelt} meshRefs={meshRefs} modelScene={modelByType[type]} />
      ))}

      {/* ── WIN FIREWORKS ────────────────────────────────────────────────── */}
      {Array.from({ length: WIN_COUNT }).map((_, i) => (
        <mesh
          key={`fw${i}`}
          ref={(el) => { fwRefs.current[i] = el }}
          position={[0, -20, 0]}
          visible={false}
        >
          <sphereGeometry args={[0.06 + (i % 4) * 0.018, 7, 7]} />
          <meshPhysicalMaterial
            color={WIN_COLORS[i % WIN_COLORS.length]}
            emissive={WIN_COLORS[i % WIN_COLORS.length]}
            emissiveIntensity={3.2}
            roughness={0.12}
          />
        </mesh>
      ))}

    </group>
  )
}

useGLTF.preload('/models/plastic.glb')
useGLTF.preload('/models/paper01.glb')
useGLTF.preload('/models/can.glb')
