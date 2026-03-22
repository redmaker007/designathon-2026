/**
 * App.jsx — Root component & global state machine
 * ─────────────────────────────────────────────────
 * Scene States:
 *   MENU          → Act 1: wide desk overview (4 stations visible)
 *   BIN           → Act 2: recycling bin
 *   ITEM_FOCUS    → Act 2 sub-state: single recyclable item in focus
 *   BELT          → Act 3: conveyor belt control panel
 *   BALING        → Act 4: baling & shipping — drag bales into truck
 *   MANUFACTURING → Act 5: thermal forming — fill pellets + press bottle
 */
import React, { useState, useCallback } from 'react'
import Scene from './Scene'
import UI from './UI'
import './styles.css'

// ─── Scene state constants ─────────────────────────────────────────────────
export const SCENE_STATES = {
  MENU:          'MENU',
  BIN:           'BIN',
  BELT:          'BELT',
  ITEM_FOCUS:    'ITEM_FOCUS',
  BALING:        'BALING',
  MANUFACTURING: 'MANUFACTURING',
}

export const ITEM_IDS = { CAN: 'can', BOTTLE: 'bottle', PAPER: 'paper' }

function App() {
  // ── Scene navigation ───────────────────────────────────────────────────
  const [sceneState, setSceneState] = useState(SCENE_STATES.MENU)
  const [selectedItem, setSelectedItem] = useState(null)

  // ── Act 3 — Belt controls ──────────────────────────────────────────────
  const [beltPaused, setBeltPaused] = useState(false)
  const [sortMode,   setSortMode]   = useState(0)
  const [beltSpeed,  setBeltSpeed]  = useState(1)

  // ── Act 4 — Baling ────────────────────────────────────────────────────
  // balesInTruck is the authoritative counter; BalingStation reads it to
  // know when to trigger the truck departure animation, and UI reads it
  // to show the capacity bar.
  const [balesInTruck, setBalesInTruck] = useState(0)

  // ── Act 5 — Manufacturing ─────────────────────────────────────────────
  // mfgPhase drives both 3D animations (ManufacturingStation) and
  // the HTML button enable/disable states (UI).
  // 'idle' | 'filling' | 'filled' | 'pressing' | 'done'
  const [mfgPhase, setMfgPhase] = useState('idle')

  // ── Navigation ────────────────────────────────────────────────────────
  const handleBinClick = useCallback(() => setSceneState(SCENE_STATES.BIN), [])

  const handleBeltClick = useCallback(() => {
    setSceneState(SCENE_STATES.BELT)
    setBeltPaused(false)
    setBeltSpeed(1)
    setSortMode(0)
  }, [])

  const handleItemClick = useCallback((itemId) => {
    setSelectedItem(itemId)
    setSceneState(SCENE_STATES.ITEM_FOCUS)
  }, [])

  const handleBalingClick = useCallback(() => {
    setSceneState(SCENE_STATES.BALING)
    setBalesInTruck(0)
  }, [])

  const handleManufacturingClick = useCallback(() => {
    setSceneState(SCENE_STATES.MANUFACTURING)
    setMfgPhase('idle')
  }, [])

  /**
   * Universal Back — steps through the state hierarchy:
   *   ITEM_FOCUS → BIN → MENU
   *   all others → MENU
   */
  const handleBack = useCallback(() => {
    if (sceneState === SCENE_STATES.ITEM_FOCUS) {
      setSceneState(SCENE_STATES.BIN)
      setSelectedItem(null)
    } else {
      setSceneState(SCENE_STATES.MENU)
    }
  }, [sceneState])

  // ── Act 3 handlers ────────────────────────────────────────────────────
  const handlePauseBelt  = useCallback(() => setBeltPaused((p) => !p), [])
  const handleSortMode   = useCallback(() => setSortMode((m) => (m + 1) % 3), [])
  const handleAccelerate = useCallback(
    () => setBeltSpeed((s) => Math.min(+(s + 0.5).toFixed(1), 3)),
    []
  )

  // ── Act 4 handlers ────────────────────────────────────────────────────
  /** Called by BalingStation each time a bale snaps into the truck */
  const handleBaleSnapped = useCallback(
    () => setBalesInTruck((n) => Math.min(n + 1, 3)),
    []
  )
  /** Called by BalingStation after truck drives away and resets */
  const handleBaleReset   = useCallback(() => setBalesInTruck(0), [])

  // ── Act 5 handlers ────────────────────────────────────────────────────
  /** ManufacturingStation calls this when a GSAP animation finishes */
  const handleMfgPhaseComplete = useCallback(
    (nextPhase) => setMfgPhase(nextPhase),
    []
  )
  /** "Dispense Pellets" button in UI */
  const handleTriggerFill = useCallback(() => {
    if (mfgPhase === 'idle') setMfgPhase('filling')
  }, [mfgPhase])

  /** "Thermal Press" button in UI */
  const handleTriggerPress = useCallback(() => {
    if (mfgPhase === 'filled') setMfgPhase('pressing')
  }, [mfgPhase])

  /** "Reset" button in UI (after 'done') */
  const handleMfgReset = useCallback(() => setMfgPhase('idle'), [])

  return (
    <div className="app">
      {/* ── 3D WebGL canvas ───────────────────────────────────────── */}
      <Scene
        sceneState={sceneState}
        selectedItem={selectedItem}
        beltPaused={beltPaused}
        sortMode={sortMode}
        beltSpeed={beltSpeed}
        balesInTruck={balesInTruck}
        mfgPhase={mfgPhase}
        onBinClick={handleBinClick}
        onBeltClick={handleBeltClick}
        onItemClick={handleItemClick}
        onBalingClick={handleBalingClick}
        onManufacturingClick={handleManufacturingClick}
        onBaleSnapped={handleBaleSnapped}
        onBaleReset={handleBaleReset}
        onMfgPhaseComplete={handleMfgPhaseComplete}
      />

      {/* ── HTML overlay UI ───────────────────────────────────────── */}
      <UI
        sceneState={sceneState}
        selectedItem={selectedItem}
        beltPaused={beltPaused}
        sortMode={sortMode}
        beltSpeed={beltSpeed}
        balesInTruck={balesInTruck}
        mfgPhase={mfgPhase}
        onBack={handleBack}
        onPauseBelt={handlePauseBelt}
        onSortMode={handleSortMode}
        onAccelerate={handleAccelerate}
        onTriggerFill={handleTriggerFill}
        onTriggerPress={handleTriggerPress}
        onMfgReset={handleMfgReset}
      />
    </div>
  )
}

export default App
