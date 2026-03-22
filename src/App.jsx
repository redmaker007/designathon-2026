/**
 * App.jsx — Root component & global state machine (V2)
 * ─────────────────────────────────────────────────────
 * Scene States (game progress):
 *   SCENE_GARAGE        → Act 1: garage trash sorting
 *   TRANSITION_1        → Cinematic: fade to black + truck cutscene
 *   SCENE_SORTING       → Act 2: Overcooked belt game  [Stage 2]
 *   TRANSITION_2        → Cinematic: fade to back alley
 *   SCENE_LOADING       → Act 3: back alley truck load  [Stage 2]
 *   TRANSITION_3        → Cinematic: drive to factory
 *   SCENE_MANUFACTURING → Act 4: physics molding        [Stage 2]
 *   SCENE_SUNFLOWER     → Finale: sunflower bloom        [Stage 2]
 */
import React, { useState, useCallback, useEffect } from 'react'
import Scene from './Scene'
import UI    from './UI'
import './styles.css'

export const SCENE_STATES = {
  SCENE_GARAGE:        'SCENE_GARAGE',
  TRANSITION_1:        'TRANSITION_1',
  SCENE_SORTING:       'SCENE_SORTING',
  TRANSITION_2:        'TRANSITION_2',
  SCENE_LOADING:       'SCENE_LOADING',
  TRANSITION_3:        'TRANSITION_3',
  SCENE_MANUFACTURING: 'SCENE_MANUFACTURING',
  SCENE_SUNFLOWER:     'SCENE_SUNFLOWER',
}

// Recyclability truth table — App.jsx is the authority for game logic.
// GarageScene owns the visual definitions; this owns correctness.
const TRASH_RECYCLABLE = {
  can:       true,
  bottle:    true,
  newspaper: true,
  wrapper:   false,
  styrofoam: false,
}

function App() {
  // ── Core state ───────────────────────────────────────────────────────────
  const [sceneState,    setSceneState]    = useState(SCENE_STATES.SCENE_GARAGE)
  const [garageScore,   setGarageScore]   = useState(0)
  const [selectedTrash, setSelectedTrash] = useState(null)
  const [clearedTrash,  setClearedTrash]  = useState([])  // correctly sorted IDs
  const [sortingScore,  setSortingScore]  = useState(0)
  const [loadedBales,   setLoadedBales]   = useState(0)
  // pendingThrow: { id, bin } — staged while the fly-to-bin GSAP plays
  const [pendingThrow,  setPendingThrow]  = useState(null)

  // ── Manufacturing state ──────────────────────────────────────────────────
  // Each pellet: { id, color, startX, startY, startZ }
  const [mfgPellets, setMfgPellets] = useState([])
  const [mfgPhase,   setMfgPhase]   = useState('idle') // idle|pressing|pot|sunflower|done

  // ── Garage handlers ──────────────────────────────────────────────────────

  /** Player clicks a trash item on the floor — opens info card */
  const handleTrashClick = useCallback((id) => {
    setSelectedTrash(id)
  }, [])

  /**
   * Player presses a throw button.
   * bin: 'recycle' | 'non-recycle'
   *
   * Correct throw → stage a pendingThrow so GarageScene plays the fly
   *                 animation; score/cleared are applied in handleThrowAnimComplete.
   * Wrong throw   → just deselect; GarageScene snaps the item back to floor.
   */
  const handleThrowTrash = useCallback((bin) => {
    if (!selectedTrash) return
    const isRecyclable = TRASH_RECYCLABLE[selectedTrash] ?? false
    const correct = (bin === 'recycle') === isRecyclable
    if (correct) {
      // Stage the animation — scoring happens after GSAP onComplete
      setPendingThrow({ id: selectedTrash, bin })
    }
    // Always deselect so the UI panel disappears immediately
    setSelectedTrash(null)
  }, [selectedTrash])

  /**
   * Called by GarageScene when the fly-to-bin GSAP animation finishes.
   * Now it is safe to remove the item and credit the score.
   */
  const handleThrowAnimComplete = useCallback((id) => {
    setClearedTrash((prev) => [...prev, id])
    setGarageScore((s) => s + 1)
    setPendingThrow(null)
  }, [])

  /**
   * Deselect current item (Back button while item is focused).
   * No scene navigation back — garage is the first scene.
   */
  const handleBack = useCallback(() => {
    setSelectedTrash(null)
  }, [])

  /**
   * Called by OvercookedBeltScene on each item exit.
   * delta: 1 (correct) or 0 (wrong — score unchanged but callback still fires)
   */
  const handleItemScored = useCallback((delta) => {
    if (delta > 0) setSortingScore((s) => s + delta)
  }, [])

  /** Called by AlleyLoadingScene each time a bale lands in the truck */
  const handleBaleLoaded = useCallback(() => {
    setLoadedBales((n) => n + 1)
  }, [])

  // ── Manufacturing handlers ────────────────────────────────────────────────

  /** Drop 10 pellets of a given colour into the mold */
  const handleDropPellets = useCallback((color) => {
    if (mfgPhase !== 'idle') return
    setMfgPellets((prev) => [
      ...prev,
      ...Array.from({ length: 10 }, (_, i) => ({
        id:     `${color}-${Date.now()}-${i}`,
        color,
        startX: (Math.random() - 0.5) * 1.4,   // -0.7 … 0.7
        startY: 2.8 + Math.random() * 2.0,       // 2.8 … 4.8
        startZ: (Math.random() - 0.5) * 1.4,
      })),
    ])
  }, [mfgPhase])

  /** Activate the thermal press (requires 20+ pellets) */
  const handleThermalPress = useCallback(() => {
    if (mfgPellets.length < 20 || mfgPhase !== 'idle') return
    setMfgPhase('pressing')
  }, [mfgPellets.length, mfgPhase])

  /** Phase advancement driven by PhysicsMoldingScene */
  const handleMfgPhaseChange = useCallback((phase) => {
    setMfgPhase(phase)
  }, [])

  /** Full game restart — returns to Act 1 */
  const handleRestart = useCallback(() => {
    setSceneState(SCENE_STATES.SCENE_GARAGE)
    setGarageScore(0)
    setSelectedTrash(null)
    setClearedTrash([])
    setSortingScore(0)
    setLoadedBales(0)
    setPendingThrow(null)
    setMfgPellets([])
    setMfgPhase('idle')
  }, [])

  // ── Transition auto-advance ──────────────────────────────────────────────
  // Each TRANSITION_N state fades to black for 2.5 s then moves to the next scene.
  useEffect(() => {
    const ADVANCE = {
      TRANSITION_1: 'SCENE_SORTING',
      TRANSITION_2: 'SCENE_LOADING',
      TRANSITION_3: 'SCENE_MANUFACTURING',
    }
    const next = ADVANCE[sceneState]
    if (!next) return
    const timer = setTimeout(() => setSceneState(next), 2500)
    return () => clearTimeout(timer)
  }, [sceneState])

  /** Called by GarageScene after the win fireworks finish */
  const handleSceneComplete = useCallback((nextState) => {
    setSceneState(nextState)
  }, [])

  return (
    <div className="app">
      {/* ── 3D WebGL canvas ─────────────────────────────────────────── */}
      <Scene
        sceneState={sceneState}
        garageScore={garageScore}
        selectedTrash={selectedTrash}
        clearedTrash={clearedTrash}
        pendingThrow={pendingThrow}
        sortingScore={sortingScore}
        mfgPellets={mfgPellets}
        mfgPhase={mfgPhase}
        onTrashClick={handleTrashClick}
        onThrowAnimComplete={handleThrowAnimComplete}
        onItemScored={handleItemScored}
        onBaleLoaded={handleBaleLoaded}
        onMfgPhaseChange={handleMfgPhaseChange}
        onSceneComplete={handleSceneComplete}
      />

      {/* ── HTML overlay UI ─────────────────────────────────────────── */}
      <UI
        sceneState={sceneState}
        garageScore={garageScore}
        selectedTrash={selectedTrash}
        sortingScore={sortingScore}
        loadedBales={loadedBales}
        mfgPelletCount={mfgPellets.length}
        mfgPhase={mfgPhase}
        onBack={handleBack}
        onThrowTrash={handleThrowTrash}
        onDropPellets={handleDropPellets}
        onThermalPress={handleThermalPress}
        onRestart={handleRestart}
      />
    </div>
  )
}

export default App
