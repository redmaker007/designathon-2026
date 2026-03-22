import React from 'react'
import { useControls } from 'leva'

const SORT_PALETTES = [
  { ambient: '#d6e0ff', key: '#fff8ec', fill: '#c8e0ff' },
  { ambient: '#c0ffd4', key: '#a8ffcc', fill: '#003a18' },
  { ambient: '#ffe0cc', key: '#ff9944', fill: '#330008' },
]

export default function Lighting({ sortMode = 0, sceneState }) {
  const p = SORT_PALETTES[sortMode % SORT_PALETTES.length]

  // 我帮你把所有灯光参数都暴露出来了，并且默认值调暗了！
  const { ambientInt, keyInt, fillInt, backLightInt, pointInt } = useControls('☀️ 光影设置 (Lighting)', {
    ambientInt: { value: 0.15, min: 0, max: 2, step: 0.05, label: '全局环境光' },
    keyInt: { value: 5.0, min: 0, max: 5, step: 0.1, label: '主光源 (Key)' },
    fillInt: { value: 3.0, min: 0, max: 3, step: 0.1, label: '侧补光 (Fill)' },
    backLightInt: { value: 2.0, min: 0, max: 2, step: 0.05, label: '蓝色轮廓光' },
    pointInt: { value: 0.5, min: 0, max: 2, step: 0.1, label: '局部点光源' },
  })

  return (
    <>
      <ambientLight intensity={ambientInt} color={p.ambient} />
      
      {/* 主光源 */}
      <directionalLight
        position={[-6, 9, 5]} intensity={keyInt} color={p.key}
        castShadow
        shadow-mapSize-width={2048} shadow-mapSize-height={2048}
        shadow-bias={-0.0008} shadow-radius={3}
      />
      
      {/* 侧面补光 */}
      <directionalLight position={[7, 5, -2]} intensity={fillInt} color={p.fill} />
      
      {/* 背后打过来的冷色轮廓光（用来勾勒边缘，Apple 最爱用） */}
      <directionalLight position={[0, 2, -10]} intensity={backLightInt} color="#8899ff" />
      
      {/* 照亮垃圾桶的点光源 */}
      <pointLight
        position={[-4, 2.5, 2]} color="#00ff88" distance={7} decay={2}
        intensity={sceneState === 'BIN' || sceneState === 'ITEM_FOCUS' ? pointInt : pointInt * 0.3}
      />
      
      {/* 照亮履带的点光源 */}
      <pointLight
        position={[3.5, 2, 2]} color="#4a9eff" distance={6} decay={2}
        intensity={sceneState === 'BELT' ? pointInt : pointInt * 0.2}
      />
    </>
  )
}