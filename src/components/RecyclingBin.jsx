/**
 * RecyclingBin.jsx — Act 2: recycling bin station (left side of desk)
 *
 * TO REPLACE BIN MESH WITH GLB:
 *   const { scene } = useGLTF('/models/recycling_bin.glb')
 *   <primitive object={scene} castShadow receiveShadow
 *     onClick={isClickable ? onBinClick : undefined} />
 */
import React, { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import RecyclableItem from './RecyclableItem'
import { useControls } from 'leva'

export const BIN_POSITION = [-4, 0, 0]

const BIN_RADIUS_TOP = 0.62
const BIN_RADIUS_BOT = 0.52
const BIN_HEIGHT     = 1.2

export const ITEMS_CONFIG = [
  {
    id: 'can', label: 'Aluminum Can',
    restPosition: [-0.22, 0.42, 0.1],
    geometryType: 'cylinder',
    geometryArgs: [0.14, 0.14, 0.55, 20],
    material: {
      color: '#c8d4e4', metalness: 1.0, roughness: 0.08,
      clearcoat: 1.0, clearcoatRoughness: 0.05, hoverEmissive: '#2244aa',
    },
  },
  {
    id: 'bottle', label: 'Glass Bottle',
    restPosition: [0.05, 0.5, 0.22],
    geometryType: 'box',
    geometryArgs: [0.17, 0.68, 0.17],
    material: {
      color: '#88ccee', metalness: 0.0, roughness: 0.03,
      transmission: 0.92, ior: 1.5, thickness: 0.5,
      transparent: true, opacity: 0.75, hoverEmissive: '#003366',
    },
  },
  {
    id: 'paper', label: 'Paper Stack',
    restPosition: [0.28, 0.25, -0.15],
    geometryType: 'flatbox',
    geometryArgs: [0.42, 0.06, 0.32],
    material: {
      color: '#f2ede0', metalness: 0.0, roughness: 0.88, hoverEmissive: '#887733',
    },
  },
]

export default function RecyclingBin({ sceneState, selectedItem, onBinClick, onItemClick }) {
  const { binX, binZ } = useControls('📍 站点位置 (Positions)', {
    binX: { value: -5.6, min: -8, max: 8, step: 0.1, label: '回收箱 X' },
    binZ: { value: 0.0, min: -4, max: 4, step: 0.1, label: '回收箱 Z' },
  })
  const glowRef = useRef()

  useFrame((state) => {
    if (!glowRef.current) return
    const isActive = sceneState === 'BIN' || sceneState === 'ITEM_FOCUS'
    glowRef.current.intensity = isActive
      ? 0.5 + Math.sin(state.clock.elapsedTime * 2.2) * 0.15
      : 0.12
  })

  const isClickable = sceneState === 'MENU'
  const isActive    = sceneState === 'BIN' || sceneState === 'ITEM_FOCUS'

  return (
    <group position={[binX, 0, binZ]}>
      {/* Bin body */}
      <mesh
        castShadow receiveShadow
        position={[0, BIN_HEIGHT / 2, 0]}
        onClick={isClickable ? (e) => { e.stopPropagation(); onBinClick() } : undefined}
        onPointerEnter={() => { if (isClickable) document.body.style.cursor = 'pointer' }}
        onPointerLeave={() => { document.body.style.cursor = 'default' }}
      >
        <cylinderGeometry args={[BIN_RADIUS_TOP, BIN_RADIUS_BOT, BIN_HEIGHT, 14, 1, false]} />
        <meshPhysicalMaterial
          color="#1a4d30" roughness={0.28} metalness={0.55}
          clearcoat={0.9} clearcoatRoughness={0.08}
          emissive="#004418" emissiveIntensity={isActive ? 0.25 : 0.05}
        />
      </mesh>

      {/* Rim */}
      <mesh position={[0, BIN_HEIGHT + 0.02, 0]} castShadow>
        <torusGeometry args={[BIN_RADIUS_TOP + 0.01, 0.038, 8, 26]} />
        <meshPhysicalMaterial
          color="#2e7d4f" metalness={0.85} roughness={0.15}
          emissive="#00ff88" emissiveIntensity={isActive ? 0.5 : 0.1}
        />
      </mesh>

      {/* Bottom cap */}
      <mesh position={[0, 0.02, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[BIN_RADIUS_BOT, BIN_RADIUS_BOT, 0.04, 14]} />
        <meshPhysicalMaterial color="#122a1e" roughness={0.5} metalness={0.3} />
      </mesh>

      {/* Recycling symbol disc */}
      <mesh position={[0, BIN_HEIGHT * 0.55, BIN_RADIUS_TOP - 0.01]}>
        <circleGeometry args={[0.26, 32]} />
        <meshPhysicalMaterial
          color="#00ff88" emissive="#00ff88"
          emissiveIntensity={isActive ? 1.0 : 0.35}
          roughness={0.1}
        />
      </mesh>

      {/* Symbol arrows */}
      {[0, 1, 2].map((i) => (
        <mesh key={i}
          position={[
            Math.sin((i / 3) * Math.PI * 2) * 0.14,
            BIN_HEIGHT * 0.55 + Math.cos((i / 3) * Math.PI * 2) * 0.14,
            BIN_RADIUS_TOP - 0.005,
          ]}
          rotation={[0, 0, (i / 3) * Math.PI * 2]}
        >
          <torusGeometry args={[0.05, 0.012, 6, 8, Math.PI * 1.3]} />
          <meshPhysicalMaterial color="#003322" emissive="#003322" emissiveIntensity={0.2} />
        </mesh>
      ))}

      {/* Inner glow */}
      <pointLight ref={glowRef}
        position={[0, BIN_HEIGHT * 0.4, 0]}
        color="#00ff88" intensity={0.12} distance={3} decay={2}
      />

      {/* Labels */}
      {sceneState === 'MENU' && (
        <Html position={[0, BIN_HEIGHT + 0.6, 0]} center distanceFactor={8}>
          <div className="scene-label">♻ Recycling Bin</div>
        </Html>
      )}
      {sceneState === 'BIN' && (
        <Html position={[0, BIN_HEIGHT + 0.85, 0]} center distanceFactor={8}>
          <div className="scene-subtitle">Click an item to inspect it</div>
        </Html>
      )}

      {/* Items */}
      {ITEMS_CONFIG.map((config) => (
        <RecyclableItem
          key={config.id} config={config}
          sceneState={sceneState}
          isSelected={selectedItem === config.id}
          onItemClick={() => onItemClick(config.id)}
        />
      ))}
    </group>
  )
}
