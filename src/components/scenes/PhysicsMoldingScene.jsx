/**
 * PhysicsMoldingScene.jsx — Act 4: The Factory (Physics Molding & Sunflower Finale)
 * ──────────────────────────────────────────────────────────────────────────────────
 * Workflow:
 *   1. User drops coloured pellets (3 buttons × 10 each) via the UI overlay.
 *   2. Once 20+ pellets are in the mold, user hits "Thermal Press".
 *   3. Press GSAP-slams down, squashes pellets, rises back up.
 *   4. Pellets swap for a terracotta recycled pot.
 *   5. Sunflower grows from pot (GSAP scale-in + useFrame sway).
 *   6. Camera zooms in slowly. UI shows "Restart Experience" button.
 */
import { useRef, useEffect, useCallback, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { Physics, RigidBody, CuboidCollider } from '@react-three/rapier'
import { useControls, folder } from 'leva'
import * as THREE from 'three'
import gsap from 'gsap'

// ── Constants ────────────────────────────────────────────────────────────────
const PELLET_HEX = {
  green:  '#00ff88',
  blue:   '#4a9eff',
  yellow: '#ffd93d',
}

// Mold group is at y=0.45; floor collider bottom is at world y=0.45.
// Inner cavity: x ∈ [-1,1], z ∈ [-1,1], world y from 0.45 to ~1.45
const MOLD_Y = 0.45

// ── Sub-components ────────────────────────────────────────────────────────────

/** Dark industrial factory environment */
function FactoryEnvironment() {
  return (
    <group>
      {/* Main floor */}
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[50, 50]} />
        <meshStandardMaterial color="#18181f" roughness={0.95} metalness={0.05} />
      </mesh>

      {/* Back wall */}
      <mesh position={[0, 7, -9]}>
        <boxGeometry args={[26, 14, 0.35]} />
        <meshStandardMaterial color="#111118" roughness={1} />
      </mesh>

      {/* Side walls */}
      <mesh position={[-11, 7, 0]}>
        <boxGeometry args={[0.35, 14, 22]} />
        <meshStandardMaterial color="#111118" roughness={1} />
      </mesh>
      <mesh position={[11, 7, 0]}>
        <boxGeometry args={[0.35, 14, 22]} />
        <meshStandardMaterial color="#111118" roughness={1} />
      </mesh>

      {/* Ceiling */}
      <mesh position={[0, 14, 0]}>
        <boxGeometry args={[26, 0.35, 22]} />
        <meshStandardMaterial color="#0d0d14" roughness={1} />
      </mesh>

      {/* Overhead pipes */}
      {[-5, 0, 5].map((x) => (
        <mesh key={x} position={[x, 12, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.13, 0.13, 22, 8]} />
          <meshStandardMaterial color="#242433" metalness={0.8} roughness={0.35} />
        </mesh>
      ))}

      {/* Safety stripes around work area */}
      {[-1.7, 1.7].map((x) => (
        <mesh key={`sx${x}`} position={[x, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.18, 5]} />
          <meshStandardMaterial color="#ffd93d" roughness={0.8} />
        </mesh>
      ))}
      {[-1.7, 1.7].map((z) => (
        <mesh key={`sz${z}`} position={[0, 0.01, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[5, 0.18]} />
          <meshStandardMaterial color="#ffd93d" roughness={0.8} />
        </mesh>
      ))}

      {/* Background machinery — silhouettes */}
      <mesh position={[-7, 2, -7]}>
        <boxGeometry args={[2, 4, 1.5]} />
        <meshStandardMaterial color="#161620" roughness={0.9} metalness={0.4} />
      </mesh>
      <mesh position={[7, 1.5, -7]}>
        <boxGeometry args={[1.8, 3, 1.2]} />
        <meshStandardMaterial color="#161620" roughness={0.9} metalness={0.4} />
      </mesh>
    </group>
  )
}

/** Raised work platform under the mold */
function WorkPlatform() {
  return (
    <group>
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.5, 0.4, 4.5]} />
        <meshStandardMaterial color="#22222e" metalness={0.65} roughness={0.4} />
      </mesh>
      {[[-1.8, -1.8], [-1.8, 1.8], [1.8, -1.8], [1.8, 1.8]].map(([x, z], i) => (
        <mesh key={i} position={[x, -0.3, z]}>
          <boxGeometry args={[0.22, 0.8, 0.22]} />
          <meshStandardMaterial color="#1a1a26" metalness={0.7} roughness={0.3} />
        </mesh>
      ))}
    </group>
  )
}

/**
 * Hollow mold with Rapier CuboidColliders and matching visual walls.
 * Group lives at y=MOLD_Y; collider args are half-extents.
 */
function MoldBox() {
  return (
    <group position={[0, MOLD_Y, 0]}>
      {/* ── Physics colliders (invisible) ── */}
      <RigidBody type="fixed">
        {/* Floor */}
        <CuboidCollider args={[1.05, 0.05, 1.05]} position={[0, -0.05, 0]} />
        {/* Left */}
        <CuboidCollider args={[0.05, 0.55, 1.05]} position={[-1.10, 0.50, 0]} />
        {/* Right */}
        <CuboidCollider args={[0.05, 0.55, 1.05]} position={[ 1.10, 0.50, 0]} />
        {/* Back */}
        <CuboidCollider args={[1.05, 0.55, 0.05]} position={[0, 0.50, -1.10]} />
        {/* Front */}
        <CuboidCollider args={[1.05, 0.55, 0.05]} position={[0, 0.50,  1.10]} />
      </RigidBody>

      {/* ── Visual walls ── */}
      {/* Floor plate */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[2.2, 0.1, 2.2]} />
        <meshStandardMaterial color="#26263a" metalness={0.88} roughness={0.18} />
      </mesh>
      {/* Left wall */}
      <mesh position={[-1.10, 0.55, 0]}>
        <boxGeometry args={[0.10, 1.10, 2.20]} />
        <meshStandardMaterial color="#26263a" metalness={0.88} roughness={0.18} />
      </mesh>
      {/* Right wall */}
      <mesh position={[1.10, 0.55, 0]}>
        <boxGeometry args={[0.10, 1.10, 2.20]} />
        <meshStandardMaterial color="#26263a" metalness={0.88} roughness={0.18} />
      </mesh>
      {/* Back wall */}
      <mesh position={[0, 0.55, -1.10]}>
        <boxGeometry args={[2.20, 1.10, 0.10]} />
        <meshStandardMaterial color="#26263a" metalness={0.88} roughness={0.18} />
      </mesh>
      {/* Front wall */}
      <mesh position={[0, 0.55, 1.10]}>
        <boxGeometry args={[2.20, 1.10, 0.10]} />
        <meshStandardMaterial color="#26263a" metalness={0.88} roughness={0.18} />
      </mesh>

      {/* Mold rim accent */}
      <mesh position={[0, 1.06, 0]}>
        <boxGeometry args={[2.30, 0.06, 2.30]} />
        <meshStandardMaterial color="#3a3a52" metalness={0.95} roughness={0.1} />
      </mesh>
    </group>
  )
}

/**
 * Thermal press gantry + animated platen.
 * Calls onPressComplete() when the full press→rise animation finishes.
 */
function ThermalPress({ phase, onPressComplete }) {
  const platenRef = useRef()
  // Keep callback ref current to avoid stale closure in GSAP onComplete
  const completeCbRef = useRef(onPressComplete)
  completeCbRef.current = onPressComplete

  useEffect(() => {
    if (phase !== 'pressing') return
    if (!platenRef.current) return

    const tl = gsap.timeline({
      onComplete: () => completeCbRef.current?.(),
    })
    // Slam down to just above mold top (world y ≈ 1.6 = MOLD_Y + 1.15)
    tl.to(platenRef.current.position, {
      y: 1.7,
      duration: 0.85,
      ease: 'power3.in',
    })
    // Brief hold
    tl.to({}, { duration: 0.35 })
    // Rise back up
    tl.to(platenRef.current.position, {
      y: 5.5,
      duration: 0.7,
      ease: 'power2.out',
    })

    return () => tl.kill()
  }, [phase])

  const glowing = phase === 'pressing'

  return (
    <group>
      {/* Frame columns */}
      <mesh position={[-1.5, 4.5, 0]} castShadow>
        <boxGeometry args={[0.24, 9, 0.24]} />
        <meshStandardMaterial color="#1c1c2c" metalness={0.92} roughness={0.12} />
      </mesh>
      <mesh position={[1.5, 4.5, 0]} castShadow>
        <boxGeometry args={[0.24, 9, 0.24]} />
        <meshStandardMaterial color="#1c1c2c" metalness={0.92} roughness={0.12} />
      </mesh>

      {/* Crossbeam */}
      <mesh position={[0, 9, 0]}>
        <boxGeometry args={[3.5, 0.4, 0.9]} />
        <meshStandardMaterial color="#1c1c2c" metalness={0.92} roughness={0.12} />
      </mesh>

      {/* Hydraulic piston */}
      <mesh position={[0, 7.2, 0]}>
        <cylinderGeometry args={[0.19, 0.19, 2.2, 12]} />
        <meshStandardMaterial color="#242440" metalness={0.96} roughness={0.08} />
      </mesh>

      {/* Moving platen */}
      <mesh ref={platenRef} position={[0, 5.5, 0]} castShadow>
        <boxGeometry args={[2.1, 0.28, 2.1]} />
        <meshStandardMaterial
          color="#c84010"
          metalness={0.72}
          roughness={0.28}
          emissive="#ff3300"
          emissiveIntensity={glowing ? 0.9 : 0.12}
        />
      </mesh>

      {/* Heat glow light when pressing */}
      {glowing && (
        <pointLight position={[0, 2, 0]} intensity={3} color="#ff4400" distance={6} />
      )}
    </group>
  )
}

/** Recycled terracotta pot — appears after pressing, scale-in via GSAP */
function RecycledPot({ visible }) {
  const groupRef = useRef()

  useEffect(() => {
    if (!visible || !groupRef.current) return
    groupRef.current.scale.set(0.01, 0.01, 0.01)
    gsap.to(groupRef.current.scale, {
      x: 1, y: 1, z: 1,
      duration: 0.65,
      ease: 'back.out(1.6)',
    })
  }, [visible])

  if (!visible) return null

  return (
    <group ref={groupRef} position={[0, MOLD_Y + 0.05, 0]}>
      {/* Pot body */}
      <mesh castShadow>
        <cylinderGeometry args={[0.58, 0.38, 0.82, 16]} />
        <meshStandardMaterial color="#c27025" roughness={0.85} metalness={0.04} />
      </mesh>
      {/* Rim */}
      <mesh position={[0, 0.44, 0]}>
        <torusGeometry args={[0.59, 0.045, 8, 26]} />
        <meshStandardMaterial color="#9e5418" roughness={0.82} />
      </mesh>
      {/* Soil */}
      <mesh position={[0, 0.40, 0]}>
        <cylinderGeometry args={[0.54, 0.54, 0.10, 16]} />
        <meshStandardMaterial color="#3e2b1e" roughness={1} />
      </mesh>
    </group>
  )
}

/** Sunflower — GSAP scale-in from pot, useFrame wind sway */
function SunflowerPlant({ visible, onGrown }) {
  const groupRef = useRef()
  const { scene } = useGLTF('/models/sunflower002.glb')
  const cloned = useMemo(() => scene.clone(), [scene])

  // Always-current callback ref so GSAP closure never captures stale prop
  const onGrownRef = useRef(onGrown)
  onGrownRef.current = onGrown

  useEffect(() => {
    if (!visible || !groupRef.current) return
    groupRef.current.scale.set(0.01, 0.01, 0.01)
    gsap.to(groupRef.current.scale, {
      x: 1, y: 1, z: 1,
      duration: 2.1,
      ease: 'back.out(1.15)',
      onComplete: () => onGrownRef.current?.(groupRef.current),
    })
  }, [visible])

  // Organic wind: two layered sine waves on Z, one on X — no manual accumulator
  useFrame((state) => {
    if (!visible || !groupRef.current) return
    const t = state.clock.elapsedTime
    groupRef.current.rotation.z =
      Math.sin(t * 1.1)        * 0.06 +
      Math.sin(t * 0.65 + 0.8) * 0.025
    groupRef.current.rotation.x =
      Math.sin(t * 0.8 + 1.5)  * 0.03
  })

  if (!visible) return null

  return (
    <group ref={groupRef} position={[0, -6.12, 0]}>
      <primitive object={cloned} />
      {/* Warm glow from flower */}
      <pointLight position={[0, 2.35, 0]} intensity={2.5} color="#ffd060" distance={6} />
    </group>
  )
}

// ── Main component ────────────────────────────────────────────────────────────
export default function PhysicsMoldingScene({ mfgPellets, mfgPhase, onPhaseChange }) {
  const { camera } = useThree()

  const camOverride    = useRef(false)
  const camLook        = useRef(new THREE.Vector3(0, 1.2, 0))
  const finaleGroupRef = useRef()   // wrapper for pot + sunflower; Box3 target

  // ── Leva: tune the finale product position in-browser ────────────────────
  const { vasePos, vaseScale, vaseRot } = useControls({
    '🌻 Finale Product': folder({
      vasePos:   { value: [0, 1.5, 0], step: 0.05 },
      vaseScale: { value: 1, min: 0.01, max: 5, step: 0.05 },
      vaseRot:   { value: [0, 0, 0], step: 0.05 },
    }, { collapsed: true }),
  })

  // Stable ref so the onGrown closure always reads the latest vasePos
  const vasePosRef = useRef(vasePos)
  vasePosRef.current = vasePos

  const showPellets   = mfgPhase === 'idle' || mfgPhase === 'pressing'
  const showPot       = mfgPhase === 'pot' || mfgPhase === 'sunflower' || mfgPhase === 'done'
  const showSunflower = mfgPhase === 'sunflower' || mfgPhase === 'done'

  // pressing → pot (called by ThermalPress onComplete)
  const handlePressComplete = useCallback(() => {
    onPhaseChange('pot')
  }, [onPhaseChange])

  // pot → sunflower (short delay so pot pops in first)
  useEffect(() => {
    if (mfgPhase !== 'pot') return
    const t = setTimeout(() => onPhaseChange('sunflower'), 850)
    return () => clearTimeout(t)
  }, [mfgPhase, onPhaseChange])

  // Reset camera override when leaving the sunflower/done phase
  useEffect(() => {
    if (mfgPhase !== 'sunflower') camOverride.current = false
  }, [mfgPhase])

  // Camera lookAt override — runs after CameraController (mounted earlier in tree)
  useFrame(() => {
    if (camOverride.current) camera.lookAt(camLook.current)
  })

  /**
   * Called by SunflowerPlant when its GSAP grow animation completes (~2.1 s
   * after entering the sunflower phase).  The grown mesh is passed in so we
   * can compute an accurate THREE.Box3 centre rather than guessing offsets.
   */
  const handleSunflowerGrown = useCallback((grownMesh) => {
    camOverride.current = true

    // Compute the true world-space centre of the finale group
    let center = new THREE.Vector3()
    if (finaleGroupRef.current) {
      const box = new THREE.Box3().setFromObject(finaleGroupRef.current)
      box.getCenter(center)
    } else {
      // Fallback: use vasePos + approximate flower head height
      const p = vasePosRef.current
      center.set(p[0], p[1] + 2.5, p[2])
    }

    // Dramatic close-up: slightly to the side, elevated, looking up at flower
    gsap.killTweensOf(camera.position)
    gsap.killTweensOf(camLook.current)
    gsap.to(camera.position, {
      x: center.x + 0.6,
      y: center.y + 0.4,
      z: center.z + 2.8,
      duration: 3.2,
      ease: 'power2.inOut',
    })
    gsap.to(camLook.current, {
      x: center.x,
      y: center.y,
      z: center.z,
      duration: 3.2,
      ease: 'power2.inOut',
      // Reveal restart button only after the camera has settled
      onComplete: () => onPhaseChange('done'),
    })
  }, [camera, onPhaseChange]) // eslint-disable-line

  return (
    <>
      {/* ── Lighting ── */}
      <ambientLight intensity={0.22} color="#2a2a40" />

      {/* Main overhead spot */}
      <spotLight
        position={[0, 10, 0]}
        angle={0.38}
        penumbra={0.55}
        intensity={3.5}
        castShadow
        color="#ffffff"
      />
      {/* Cool fill from left */}
      <spotLight
        position={[-6, 7, 4]}
        angle={0.32}
        penumbra={0.65}
        intensity={1.1}
        color="#5580ff"
      />
      {/* Warm fill from right */}
      <spotLight
        position={[6, 7, 4]}
        angle={0.32}
        penumbra={0.65}
        intensity={1.0}
        color="#ff7040"
      />
      {/* Subtle rim from back */}
      <pointLight position={[0, 3, -7]} intensity={0.8} color="#ffffff" />

      {/* ── Environment ── */}
      <FactoryEnvironment />
      <WorkPlatform />

      {/* ── Press gantry ── */}
      <ThermalPress phase={mfgPhase} onPressComplete={handlePressComplete} />

      {/* ── Physics world (mold + dynamic pellets) ── */}
      <Physics gravity={[0, -18, 0]}>
        {/* Safety floor so escaped pellets don't fall forever */}
        <RigidBody type="fixed" position={[0, -0.5, 0]}>
          <CuboidCollider args={[25, 0.5, 25]} />
        </RigidBody>

        <MoldBox />

        {/* Dynamic pellets — rendered only while idle/pressing */}
        {showPellets && mfgPellets.map((p) => (
          <RigidBody
            key={p.id}
            type="dynamic"
            colliders="ball"
            position={[p.startX, p.startY, p.startZ]}
            restitution={0.28}
            friction={0.72}
          >
            <mesh castShadow>
              <sphereGeometry args={[0.07, 8, 8]} />
              <meshStandardMaterial
                color={PELLET_HEX[p.color]}
                emissive={PELLET_HEX[p.color]}
                emissiveIntensity={0.45}
                metalness={0.35}
                roughness={0.45}
              />
            </mesh>
          </RigidBody>
        ))}
      </Physics>

      {/* ── Post-press visuals (Leva-positioned wrapper) ── */}
      {/* ref lets handleSunflowerGrown compute a precise Box3 centre */}
      <group
        ref={finaleGroupRef}
        position={vasePos}
        scale={[vaseScale, vaseScale, vaseScale]}
        rotation={vaseRot}
      >
        <RecycledPot    visible={showPot} />
        <SunflowerPlant visible={showSunflower} onGrown={handleSunflowerGrown} />
      </group>
    </>
  )
}

useGLTF.preload('/models/sunflower002.glb')
