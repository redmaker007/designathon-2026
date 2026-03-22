/**
 * RecyclableItem.jsx — A single recyclable object inside the bin
 *
 * TO REPLACE PRIMITIVE WITH GLB:
 *   const { scene } = useGLTF('/models/can.glb')
 *   Replace <mesh ref={meshRef} ...> + geometry/material with:
 *   <primitive object={scene} ref={meshRef}
 *     onClick={isInBin ? onItemClick : undefined} />
 *   Keep all GSAP / useFrame logic — it attaches to the ref.
 */
import React, { useRef, useEffect, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import gsap from 'gsap'

// Local-space position the item floats to when focused
// (parent group is at BIN_POSITION = [-4, 0, 0])
const FOCUS_LOCAL = { x: 0, y: 0.97, z: 0.6 }
const FOCUS_SCALE = 2.0

export default function RecyclableItem({ config, sceneState, isSelected, onItemClick }) {
  const meshRef  = useRef()
  const [hovered, setHovered] = useState(false)

  const isInBin     = sceneState === 'BIN'
  const isFocused   = sceneState === 'ITEM_FOCUS' && isSelected
  const isOtherItem = sceneState === 'ITEM_FOCUS' && !isSelected

  // Position / scale GSAP transitions
  useEffect(() => {
    if (!meshRef.current) return

    if (isFocused) {
      gsap.to(meshRef.current.position, { ...FOCUS_LOCAL, duration: 1.2, ease: 'power3.out' })
      gsap.to(meshRef.current.scale, { x: FOCUS_SCALE, y: FOCUS_SCALE, z: FOCUS_SCALE, duration: 1.2, ease: 'power3.out' })
    } else {
      gsap.to(meshRef.current.position, {
        x: config.restPosition[0], y: config.restPosition[1], z: config.restPosition[2],
        duration: 1.0, ease: 'power3.inOut',
      })
      gsap.to(meshRef.current.scale, { x: 1, y: 1, z: 1, duration: 1.0, ease: 'power3.inOut' })
    }
  }, [isFocused, config.restPosition])

  // Fade out non-selected items
  useEffect(() => {
    if (!meshRef.current) return
    gsap.to(meshRef.current.material, { opacity: isOtherItem ? 0 : 1, duration: 0.4 })
  }, [isOtherItem])

  useFrame((state) => {
    if (!meshRef.current) return
    const t = state.clock.elapsedTime

    if (isFocused) {
      meshRef.current.rotation.y += 0.008
      meshRef.current.rotation.x = Math.sin(t * 0.6) * 0.06
    } else if (isInBin) {
      const phase = config.restPosition[0] * 3.7
      meshRef.current.position.y = config.restPosition[1] + Math.sin(t * 1.4 + phase) * 0.04
    }
  })

  if (sceneState === 'MENU' || sceneState === 'BELT') return null

  return (
    <mesh
      ref={meshRef} position={config.restPosition}
      castShadow receiveShadow
      onClick={isInBin ? onItemClick : undefined}
      onPointerEnter={(e) => {
        e.stopPropagation()
        if (isInBin) { setHovered(true); document.body.style.cursor = 'pointer' }
      }}
      onPointerLeave={() => { setHovered(false); document.body.style.cursor = 'default' }}
    >
      {config.geometryType === 'cylinder' && <cylinderGeometry args={config.geometryArgs} />}
      {(config.geometryType === 'box' || config.geometryType === 'flatbox') && <boxGeometry args={config.geometryArgs} />}

      <meshPhysicalMaterial
        color={config.material.color}
        metalness={config.material.metalness ?? 0}
        roughness={config.material.roughness ?? 0.5}
        transmission={config.material.transmission ?? 0}
        ior={config.material.ior ?? 1.5}
        thickness={config.material.thickness ?? 0}
        clearcoat={config.material.clearcoat ?? 0}
        clearcoatRoughness={config.material.clearcoatRoughness ?? 0}
        transparent={config.material.transparent ?? false}
        opacity={config.material.opacity ?? 1}
        emissive={
          hovered || isFocused
            ? new THREE.Color(config.material.hoverEmissive ?? '#112211')
            : new THREE.Color('#000000')
        }
        emissiveIntensity={hovered ? 0.4 : isFocused ? 0.15 : 0}
        envMapIntensity={1.5}
      />
    </mesh>
  )
}
