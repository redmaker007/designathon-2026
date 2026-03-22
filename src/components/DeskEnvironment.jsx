/**
 * DeskEnvironment.jsx — desk, floor, back wall
 *
 * World convention: y=0 is the desk top surface.
 *
 * TO REPLACE WITH GLB:
 *   const { scene } = useGLTF('/models/desk.glb')
 *   return <primitive object={scene} receiveShadow castShadow />
 */
import React from 'react'

const DESK_W = 14
const DESK_D = 5
const DESK_H = 0.14
const LEG_H  = 1.4
const LEG_W  = 0.14

export default function DeskEnvironment() {
  return (
    <group>
      {/* Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -(DESK_H / 2 + LEG_H), 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <meshPhysicalMaterial color="#080818" roughness={0.85} metalness={0.05} />
      </mesh>

      {/* Desk slab — top surface at y=0 */}
      <mesh position={[0, -DESK_H / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[DESK_W, DESK_H, DESK_D]} />
        <meshPhysicalMaterial
          color="#2c1a0c" roughness={0.35} metalness={0.04}
          clearcoat={0.9} clearcoatRoughness={0.08}
        />
      </mesh>

      {/* Legs */}
      {[
        [-DESK_W / 2 + 0.3,  DESK_D / 2 - 0.3],
        [ DESK_W / 2 - 0.3,  DESK_D / 2 - 0.3],
        [-DESK_W / 2 + 0.3, -DESK_D / 2 + 0.3],
        [ DESK_W / 2 - 0.3, -DESK_D / 2 + 0.3],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, -(DESK_H + LEG_H / 2), z]} castShadow receiveShadow>
          <boxGeometry args={[LEG_W, LEG_H, LEG_W]} />
          <meshPhysicalMaterial color="#1a0e06" roughness={0.55} />
        </mesh>
      ))}

      {/* Cross brace */}
      <mesh position={[0, -(DESK_H + LEG_H * 0.6), 0]} castShadow>
        <boxGeometry args={[DESK_W - 1, LEG_W * 0.6, LEG_W * 0.6]} />
        <meshPhysicalMaterial color="#1a0e06" roughness={0.6} />
      </mesh>

      {/* Front LED accent strip */}
      <mesh position={[0, -DESK_H / 2, DESK_D / 2 + 0.01]}>
        <boxGeometry args={[DESK_W, DESK_H * 0.3, 0.02]} />
        <meshPhysicalMaterial
          color="#00ff88" emissive="#00ff88" emissiveIntensity={0.6}
          roughness={0.1} metalness={0.4}
        />
      </mesh>

      {/* Back wall */}
      <mesh position={[0, 5, -6]} receiveShadow>
        <planeGeometry args={[34, 18]} />
        <meshPhysicalMaterial color="#0b0b1e" roughness={0.95} />
      </mesh>
    </group>
  )
}
