/**
 * UI.jsx — HTML overlay layer (V2)
 * ──────────────────────────────────
 * All panels sit above the WebGL canvas via position:fixed.
 * Framer Motion AnimatePresence drives every entrance / exit.
 *
 * States → panels rendered:
 *   SCENE_GARAGE (no selection)  → GarageHint + ScoreDisplay
 *   SCENE_GARAGE (item selected) → ItemInfoCard + ThrowPanel + BackButton
 *   TRANSITION_*                 → FadeOverlay (full-screen black)
 */
import React from 'react'
import { motion, AnimatePresence } from 'framer-motion'

// ── Garage item data ───────────────────────────────────────────────────────
const GARAGE_ITEM_INFO = {
  can: {
    name: 'Aluminum Can', emoji: '🥤', accentColor: '#6ab4ff', recyclable: true,
    tag: 'Recyclable',
    stats: [
      { label: 'Recyclability', value: '100%'  },
      { label: 'Energy Saved',  value: '95%'   },
      { label: 'CO₂ Reduced',   value: '9 kg'  },
      { label: 'Decompose',     value: '500 yr' },
    ],
    description:
      'Aluminum is infinitely recyclable without quality loss. One recycled can saves enough energy to power a TV for 3 hours — and it loops back to shelf in just 60 days.',
  },
  bottle: {
    name: 'Newspaper / Paper', emoji: '📦', accentColor: '#f0c060', recyclable: true,
    tag: 'Recyclable',
    stats: [
      { label: 'Decompose',     value: '2–6 wk'      },
      { label: 'Carbon Saved',  value: '1.3 kg CO₂e' },
      { label: 'Water Saved',   value: '26 L / kg'   },
      { label: 'Recycle Limit', value: '5–7 times'   },
    ],
    description:
      'Did you know? Paper can be recycled up to 5 to 7 times! Recycling one tonne of waste paper saves 17 trees and 26,000 litres of water.',
  },
  newspaper: {
    name: 'Plastic Bottle', emoji: '🍶', accentColor: '#44ccff', recyclable: true,
    tag: 'Recyclable',
    stats: [
      { label: 'Recyclability', value: '80%'   },
      { label: 'Oil Saved',     value: '75 mL' },
      { label: 'CO₂ Reduced',   value: '60 g'  },
      { label: 'Decompose',     value: '450 yr' },
    ],
    description:
      'PET plastic bottles can be melted down and spun into new bottles or polyester fibre. Recycling one tonne avoids over 1.5 tonnes of CO₂ emissions.',
  },
  wrapper: {
    name: 'Chip Wrapper', emoji: '🍟', accentColor: '#ff9944', recyclable: false,
    tag: 'Non-Recyclable',
    stats: [
      { label: 'Recyclability', value: '~0%'    },
      { label: 'Material',      value: 'Multi'  },
      { label: 'Layers',        value: '5–7'    },
      { label: 'Decompose',     value: '80 yr'  },
    ],
    description:
      'Crisp packets are laminated multi-layer films — metalised plastic bonded to foil. Standard recycling facilities cannot separate these layers, so they end up in landfill.',
  },
  styrofoam: {
    name: 'Styrofoam Cup', emoji: '☕', accentColor: '#ff6b6b', recyclable: false,
    tag: 'Non-Recyclable',
    stats: [
      { label: 'Recyclability', value: '<1%'    },
      { label: 'Material',      value: 'EPS'    },
      { label: 'Density',       value: '98% air' },
      { label: 'Decompose',     value: '500 yr' },
    ],
    description:
      'Expanded polystyrene is 98% air, making it extremely light and bulky — uneconomical to collect and transport. It also breaks into microplastics that contaminate waterways.',
  },
}

// ── Motion presets ─────────────────────────────────────────────────────────
const fadeUp = {
  initial: { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -16 },
  transition: { duration: 0.48, ease: [0.22, 1, 0.36, 1] },
}
const fadeRight = {
  initial: { opacity: 0, x: 48 }, animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: 48 },
  transition: { duration: 0.48, ease: [0.22, 1, 0.36, 1] },
}
const fadeLeft = {
  initial: { opacity: 0, x: -24 }, animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -24 },
  transition: { duration: 0.38, ease: [0.22, 1, 0.36, 1] },
}
const fadeBottom = {
  initial: { opacity: 0, y: 56 }, animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: 56 },
  transition: { duration: 0.48, ease: [0.22, 1, 0.36, 1] },
}

// ── Sub-components ─────────────────────────────────────────────────────────

function BackButton({ onClick }) {
  return (
    <motion.button className="back-button" onClick={onClick}
      {...fadeLeft}
      whileHover={{ scale: 1.04, x: 4 }} whileTap={{ scale: 0.96 }}
    >
      <span className="back-arrow">←</span> Back
    </motion.button>
  )
}

/** Item info card — right side panel */
function ItemInfoCard({ info }) {
  return (
    <motion.div className="info-card" {...fadeRight}>
      <div className="info-card__header">
        <span className="info-card__emoji">{info.emoji}</span>
        <div>
          <div className="info-card__tag" style={{
            color: info.recyclable ? 'var(--c-green)' : 'var(--c-red)',
          }}>
            {info.tag}
          </div>
          <h2 className="info-card__name" style={{ color: info.accentColor }}>
            {info.name}
          </h2>
        </div>
      </div>
      <div className="info-card__divider" />
      <p className="info-card__desc">{info.description}</p>
    </motion.div>
  )
}

/** Stats row — bottom centre under the item card */
function StatsRow({ info }) {
  return (
    <motion.div
      className="stats-row"
      initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 32 }}
      transition={{ duration: 0.48, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
    >
      {info.stats.map((s, i) => (
        <motion.div
          key={s.label} className="stat-chip"
          initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.7 }}
          transition={{ duration: 0.32, delay: 0.18 + i * 0.07 }}
        >
          <span className="stat-chip__value" style={{ color: info.accentColor }}>{s.value}</span>
          <span className="stat-chip__label">{s.label}</span>
        </motion.div>
      ))}
    </motion.div>
  )
}

/**
 * Throw panel — two big buttons that appear when an item is selected.
 * Positioned at the bottom-left so they don't overlap the info card.
 */
function ThrowPanel({ info, onThrowTrash }) {
  return (
    <motion.div className="throw-panel" {...fadeBottom}>
      <p className="throw-panel__prompt">Where does it go?</p>
      <div className="throw-panel__btns">
        <motion.button
          className="glass-btn glass-btn--green throw-btn"
          onClick={() => onThrowTrash('recycle')}
          whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }}
        >
          <span className="glass-btn__icon">♻</span>
          <span className="glass-btn__label">Throw in Recycle</span>
        </motion.button>
        <motion.button
          className="glass-btn glass-btn--red throw-btn"
          onClick={() => onThrowTrash('non-recycle')}
          whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }}
        >
          <span className="glass-btn__icon">✕</span>
          <span className="glass-btn__label">Throw in Non-Recycle</span>
        </motion.button>
      </div>
    </motion.div>
  )
}

/** Score pill — top right, always visible in garage */
function GarageScore({ score }) {
  const allDone = score >= 5
  return (
    <motion.div
      className="garage-score"
      animate={{ borderColor: allDone ? 'rgba(0,255,136,0.7)' : 'rgba(255,255,255,0.11)' }}
      transition={{ duration: 0.5 }}
      {...fadeUp}
    >
      <span className="garage-score__label">Sorted</span>
      <span className="garage-score__value" style={{ color: allDone ? 'var(--c-green)' : 'var(--c-text)' }}>
        {score} / 5
      </span>
      <div className="garage-score__track">
        <motion.div
          className="garage-score__fill"
          animate={{
            width: `${(score / 5) * 100}%`,
            background: allDone
              ? 'linear-gradient(90deg, #00ff88, #00ccff)'
              : 'linear-gradient(90deg, #4a9eff, #00ff88)',
          }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
    </motion.div>
  )
}

/** Sorting game HUD — top centre, visible during SCENE_SORTING */
function SortingHUD({ score }) {
  const pct    = Math.min(score / 15, 1)
  const allDone = score >= 15
  return (
    <motion.div className="sorting-hud" {...fadeUp}>
      <div className="sorting-hud__title">SORTING FACILITY</div>
      <div className="sorting-hud__score" style={{ color: allDone ? 'var(--c-green)' : 'var(--c-text)' }}>
        {score} <span className="sorting-hud__total">/ 15</span>
      </div>
      <div className="sorting-hud__track">
        <motion.div
          className="sorting-hud__fill"
          animate={{
            width: `${pct * 100}%`,
            background: allDone
              ? 'linear-gradient(90deg, #00ff88, #00ccff)'
              : 'linear-gradient(90deg, #4a9eff, #00ff88)',
          }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
      <div className="sorting-hud__lanes">
        <span style={{ color: '#4a9eff' }}>🧴 Plastic → A</span>
        <span style={{ color: '#ffd93d' }}>📄 Paper → B</span>
        <span style={{ color: '#00ff88' }}>🫙 Glass → C</span>
      </div>
    </motion.div>
  )
}

/** Loading scene HUD — bottom centre, visible during SCENE_LOADING */
function LoadingHUD({ loadedBales }) {
  const allLoaded = loadedBales >= 3
  return (
    <motion.div className="loading-hud" {...fadeBottom}>
      <AnimatePresence mode="wait">
        {allLoaded ? (
          <motion.p
            key="departure"
            className="loading-hud__status loading-hud__status--go"
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
          >
            🚛 Truck Departure Imminent
          </motion.p>
        ) : (
          <motion.p
            key="prompt"
            className="loading-hud__status"
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
          >
            Click the recycled bales to load them onto the truck
          </motion.p>
        )}
      </AnimatePresence>
      <div className="loading-hud__bales">
        {[0, 1, 2].map((i) => (
          <motion.div
            key={i}
            className="loading-hud__bale-pip"
            animate={{
              background: i < loadedBales ? 'var(--c-green)' : 'rgba(255,255,255,0.12)',
              boxShadow:  i < loadedBales ? '0 0 10px rgba(0,255,136,0.7)' : 'none',
            }}
            transition={{ duration: 0.4 }}
          />
        ))}
        <span className="loading-hud__count">{loadedBales} / 3</span>
      </div>
    </motion.div>
  )
}

/** Full-screen fade-to-black overlay for cinematic transitions */
function FadeOverlay({ sceneState }) {
  const isTransition = sceneState.startsWith('TRANSITION')
  return (
    <AnimatePresence>
      {isTransition && (
        <motion.div
          key="fade-overlay"
          className="fade-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.75, ease: 'easeInOut' }}
          style={{ pointerEvents: 'none' }}
        >
          <motion.p
            className="fade-overlay__text"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ delay: 0.45, duration: 0.5 }}
          >
            Loading next scene…
          </motion.p>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

// ── Manufacturing control panel ─────────────────────────────────────────────

function MfgPanel({ pelletCount, phase, onDropPellets, onThermalPress }) {
  const canDrop  = phase === 'idle'
  const canPress = phase === 'idle' && pelletCount >= 20
  return (
    <motion.div className="mfg-panel" {...fadeBottom}>
      <p className="mfg-panel__title">THERMAL MOLD CONTROL</p>

      <div className="mfg-panel__pellet-row">
        <motion.button
          className="mfg-drop-btn"
          style={{ '--btn-color': '#00ff88' }}
          onClick={() => onDropPellets('green')}
          disabled={!canDrop}
          whileHover={canDrop ? { scale: 1.06 } : {}}
          whileTap={canDrop ? { scale: 0.94 } : {}}
        >
          <span className="mfg-drop-btn__dot" />
          Plastic
        </motion.button>
      </div>

      <div className="mfg-panel__meter">
        <span className="mfg-panel__meter-label">Pellets in mold</span>
        <div className="mfg-panel__meter-track">
          <motion.div
            className="mfg-panel__meter-fill"
            animate={{
              width: `${Math.min(pelletCount / 30, 1) * 100}%`,
              background: pelletCount >= 20
                ? 'linear-gradient(90deg, #00ff88, #4a9eff)'
                : 'linear-gradient(90deg, #4a9eff, #ffd93d)',
            }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          />
        </div>
        <span className="mfg-panel__meter-count">{pelletCount} / 20</span>
      </div>

      <motion.button
        className={`mfg-press-btn ${canPress ? 'mfg-press-btn--ready' : ''}`}
        onClick={onThermalPress}
        disabled={!canPress}
        whileHover={canPress ? { scale: 1.04 } : {}}
        whileTap={canPress ? { scale: 0.97 } : {}}
      >
        <span className="mfg-press-btn__icon">⚙</span>
        {phase === 'pressing' ? 'PRESSING…' : 'Thermal Press'}
      </motion.button>
    </motion.div>
  )
}

/** Full-screen finale overlay */
function RestartScreen({ onRestart }) {
  return (
    <motion.div
      className="restart-screen"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 1.2 }}
    >
      <motion.div
        className="restart-screen__card"
        initial={{ opacity: 0, y: 32, scale: 0.92 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ delay: 0.5, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="restart-screen__emoji">🌻</div>
        <h1 className="restart-screen__title">Life Restored</h1>
        <p className="restart-screen__body">
          From garage waste to a blooming sunflower — you&apos;ve completed
          the full recycling journey. Every item matters.
        </p>
        <motion.button
          className="restart-screen__btn"
          onClick={onRestart}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.96 }}
        >
          ↺ Restart Experience
        </motion.button>
      </motion.div>
    </motion.div>
  )
}

// ── Root ───────────────────────────────────────────────────────────────────
export default function UI({
  sceneState,
  garageScore,
  selectedTrash,
  sortingScore,
  loadedBales,
  mfgPelletCount,
  mfgPhase,
  onBack,
  onThrowTrash,
  onDropPellets,
  onThermalPress,
  onRestart,
}) {
  const itemInfo      = selectedTrash ? GARAGE_ITEM_INFO[selectedTrash] : null
  const isGarage      = sceneState === 'SCENE_GARAGE'
  const isSorting     = sceneState === 'SCENE_SORTING'
  const isLoading     = sceneState === 'SCENE_LOADING'
  const isMfg         = sceneState === 'SCENE_MANUFACTURING'
  const itemFocused   = isGarage && !!itemInfo

  return (
    <div className="ui-root">

      {/* ── Fade to black (transition states) ──────────────────────── */}
      <FadeOverlay sceneState={sceneState} />

      {/* ── Back / Deselect button (when item is focused) ──────────── */}
      <AnimatePresence>
        {itemFocused && <BackButton key="back" onClick={onBack} />}
      </AnimatePresence>

      {/* ── Garage: score display (always visible in garage) ───────── */}
      <AnimatePresence>
        {isGarage && <GarageScore key="score" score={garageScore} />}
      </AnimatePresence>

      {/* ── Garage: idle hint (no item selected) ───────────────────── */}
      <AnimatePresence>
        {isGarage && !itemFocused && (
          <motion.div key="hint" className="scene-hint" {...fadeUp}>
            Click any trash item to inspect it
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Garage: item info card (right panel) ───────────────────── */}
      <AnimatePresence>
        {itemFocused && (
          <ItemInfoCard key={`card-${selectedTrash}`} info={itemInfo} />
        )}
      </AnimatePresence>

      {/* ── Garage: stats row (bottom centre) ──────────────────────── */}
      <AnimatePresence>
        {itemFocused && (
          <StatsRow key={`stats-${selectedTrash}`} info={itemInfo} />
        )}
      </AnimatePresence>

      {/* ── Garage: throw buttons (bottom left) ────────────────────── */}
      <AnimatePresence>
        {itemFocused && (
          <ThrowPanel key="throw" info={itemInfo} onThrowTrash={onThrowTrash} />
        )}
      </AnimatePresence>

      {/* ── Sorting: HUD (top centre) ───────────────────────────── */}
      <AnimatePresence>
        {isSorting && <SortingHUD key="sorting-hud" score={sortingScore} />}
      </AnimatePresence>

      {/* ── Loading: bale counter (bottom centre) ───────────────── */}
      <AnimatePresence>
        {isLoading && <LoadingHUD key="loading-hud" loadedBales={loadedBales ?? 0} />}
      </AnimatePresence>

      {/* ── Manufacturing: control panel (bottom centre) ─────────── */}
      <AnimatePresence>
        {isMfg && mfgPhase !== 'done' && (
          <MfgPanel
            key="mfg-panel"
            pelletCount={mfgPelletCount ?? 0}
            phase={mfgPhase}
            onDropPellets={onDropPellets}
            onThermalPress={onThermalPress}
          />
        )}
      </AnimatePresence>

      {/* ── Manufacturing: finale restart screen ─────────────────── */}
      <AnimatePresence>
        {isMfg && mfgPhase === 'done' && (
          <RestartScreen key="restart" onRestart={onRestart} />
        )}
      </AnimatePresence>

      {/* Corner brand — always visible */}
      <div className="corner-brand">
        <span className="corner-brand__dot" />
        <span>ECO-SORT 2026</span>
      </div>
    </div>
  )
}
