/**
 * ConveyorBelt.jsx — Act 3: sorting conveyor belt (right side of desk)
 *
 * TO REPLACE WITH GLB:
 *   const { scene } = useGLTF('/models/conveyor_belt.glb')
 *   <primitive object={scene} castShadow receiveShadow
 *     onClick={isClickable ? onBeltClick : undefined} />
 *   Keep BeltItem children for moving objects.
 */
import React, { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { useControls } from 'leva'

export const BELT_POSITION = [3.5, 0, 0]
const BELT_LEN = 4.2
const BELT_W   = 1.1
const BELT_TH  = 0.09

export const SORT_MODE_COLORS = {
  belt:   ['#1c1c1c', '#0c2216', '#2c0c0c'],
  stripe: ['#303030', '#134d2e', '#4d1313'],
}

const BELT_ITEMS = [
  { id: 0, phaseOffset: 0.00, geo: 'box',      color: '#4a9eff', scale: [0.28, 0.28, 0.28] },
  { id: 1, phaseOffset: 0.25, geo: 'sphere',   color: '#ff6b6b', scale: [0.20, 0.20, 0.20] },
  { id: 2, phaseOffset: 0.50, geo: 'cylinder', color: '#ffd93d', scale: [0.13, 0.22, 0.13] },
  { id: 3, phaseOffset: 0.75, geo: 'box',      color: '#6bcb77', scale: [0.24, 0.18, 0.24] },
]

function BeltItem({ item, beltPaused, beltSpeed }) {
  const meshRef  = useRef()
  const phaseRef = useRef(item.phaseOffset)

  useFrame((_, delta) => {
    if (!meshRef.current || beltPaused) return
    phaseRef.current = (phaseRef.current + delta * beltSpeed * 0.22) % 1
    meshRef.current.position.z = (phaseRef.current - 0.5) * BELT_LEN
    meshRef.current.rotation.y += delta * beltSpeed * 0.4
  })

  const halfH = item.scale[1] / 2

  return (
    <mesh ref={meshRef}
      position={[0, BELT_TH / 2 + halfH + 0.005, (item.phaseOffset - 0.5) * BELT_LEN]}
      castShadow
    >
      {item.geo === 'box'      && <boxGeometry args={item.scale} />}
      {item.geo === 'sphere'   && <sphereGeometry args={[item.scale[0], 18, 18]} />}
      {item.geo === 'cylinder' && <cylinderGeometry args={[item.scale[0], item.scale[0], item.scale[1], 14]} />}
      <meshPhysicalMaterial
        color={item.color} roughness={0.28} metalness={0.35}
        clearcoat={0.6} clearcoatRoughness={0.1} envMapIntensity={1.2}
      />
    </mesh>
  )
}

export default function ConveyorBelt({ sceneState, beltPaused, sortMode, beltSpeed, onBeltClick }) {
  const { beltX, beltZ } = useControls('📍 站点位置 (Positions)', {
    beltX: { value: 3.5, min: -8, max: 8, step: 0.1, label: '履带 X' },
    beltZ: { value: 0, min: -4, max: 4, step: 0.1, label: '履带 Z' },
  })
  const beltMatRef  = useRef()
  const uvOffsetRef = useRef(0)
  const isClickable = sceneState === 'MENU'
  const isActive    = sceneState === 'BELT'

  const stripeTexture = useMemo(() => {
    const size = 128
    const canvas = document.createElement('canvas')
    canvas.width = size; canvas.height = size
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#1c1c1c'; ctx.fillRect(0, 0, size, size)
    ctx.strokeStyle = '#383838'; ctx.lineWidth = 6
    for (let i = -size; i < size * 2; i += 22) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + size, size); ctx.stroke()
    }
    const tex = new THREE.CanvasTexture(canvas)
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(2, BELT_LEN)
    return tex
  }, [])

  useFrame((_, delta) => {
    if (!beltMatRef.current || beltPaused) return
    uvOffsetRef.current -= delta * beltSpeed * 0.35
    beltMatRef.current.map.offset.y = uvOffsetRef.current
  })

  const beltColor = SORT_MODE_COLORS.belt[sortMode % 3]

  return (
    <group position={[beltX, 0, beltZ]}>
      {/* Belt surface */}
      <mesh position={[0, 0, 0]} receiveShadow castShadow
        onClick={isClickable ? (e) => { e.stopPropagation(); onBeltClick() } : undefined}
        onPointerEnter={() => { if (isClickable) document.body.style.cursor = 'pointer' }}
        onPointerLeave={() => { document.body.style.cursor = 'default' }}
      >
        <boxGeometry args={[BELT_W, BELT_TH, BELT_LEN]} />
        <meshPhysicalMaterial
          ref={beltMatRef} color={beltColor} map={stripeTexture}
          roughness={0.75} metalness={0.2}
          emissive={beltColor} emissiveIntensity={isActive ? 0.08 : 0.02}
        />
      </mesh>

      {/* Side rails */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * (BELT_W / 2 + 0.06), 0.1, 0]} castShadow>
          <boxGeometry args={[0.06, 0.17, BELT_LEN]} />
          <meshPhysicalMaterial color="#2a2a2a" metalness={0.85} roughness={0.2} />
        </mesh>
      ))}

      {/* End rollers */}
      {[-1, 1].map((end) => (
        <mesh key={end} position={[0, 0, end * (BELT_LEN / 2)]}
          rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.1, 0.1, BELT_W + 0.14, 14]} />
          <meshPhysicalMaterial color="#404040" metalness={0.9} roughness={0.12} />
        </mesh>
      ))}

      {/* Support legs */}
      {[-BELT_LEN / 2 + 0.4, BELT_LEN / 2 - 0.4].map((z) =>
        [-1, 1].map((side) => (
          <mesh key={`${z}-${side}`} position={[side * (BELT_W / 2 - 0.05), -0.65, z]}
            castShadow receiveShadow>
            <boxGeometry args={[0.07, 1.3, 0.07]} />
            <meshPhysicalMaterial color="#333" metalness={0.7} roughness={0.3} />
          </mesh>
        ))
      )}

      {/* Moving items */}
      {BELT_ITEMS.map((item) => (
        <BeltItem key={item.id} item={item} beltPaused={beltPaused} beltSpeed={beltSpeed} />
      ))}

      {sceneState === 'MENU' && (
        <Html position={[0, 1.0, 0]} center distanceFactor={8}>
          <div className="scene-label">⚙ Conveyor Belt</div>
        </Html>
      )}
      {sceneState === 'BELT' && (
        <Html position={[0, 1.1, BELT_LEN / 2 + 0.3]} center distanceFactor={6}>
          <div className="scene-subtitle">Smart Sorting System</div>
        </Html>
      )}
    </group>
  )
}
