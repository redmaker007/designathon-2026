/**
 * UI.jsx — HTML overlay layer
 * ────────────────────────────
 * All panels sit above the WebGL canvas via position:fixed.
 * Framer Motion AnimatePresence drives every entrance / exit.
 *
 * States → panels rendered:
 *   MENU          → TitleBanner
 *   BIN           → scene-hint
 *   ITEM_FOCUS    → ItemInfoCard + StatsRow
 *   BELT          → BeltPanel
 *   BALING        → BalingPanel (truck capacity bar)
 *   MANUFACTURING → MfgPanel (two action buttons)
 *   (all non-MENU) → BackButton
 */
import React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useControls } from 'leva'

// ── Item data ─────────────────────────────────────────────────────────────
const ITEM_INFO = {
  can: {
    name: 'Aluminum Can', emoji: '🥤', accentColor: '#6ab4ff',
    stats: [
      { label: 'Recyclability', value: '100%' },
      { label: 'Energy Saved',  value: '95%'  },
      { label: 'CO₂ Reduced',   value: '9kg'  },
      { label: 'Decompose',     value: '500yr' },
    ],
    description:
      'Aluminum is infinitely recyclable without quality loss. One recycled can saves enough energy to power a TV for 3 hours. The loop takes just 60 days from bin to shelf.',
  },
  bottle: {
    name: 'Glass Bottle', emoji: '🍶', accentColor: '#44ccff',
    stats: [
      { label: 'Recyclability', value: '100%'  },
      { label: 'Energy Saved',  value: '30%'   },
      { label: 'CO₂ Reduced',   value: '315g'  },
      { label: 'Decompose',     value: '1M yr'  },
    ],
    description:
      'Glass can be recycled endlessly with zero quality degradation. Made from natural materials, it keeps harmful waste out of landfills for millennia.',
  },
  paper: {
    name: 'Paper & Cardboard', emoji: '📄', accentColor: '#f0c060',
    stats: [
      { label: 'Recyclability', value: '85%'    },
      { label: 'Energy Saved',  value: '65%'    },
      { label: 'Trees Saved',   value: '17/t'   },
      { label: 'Decompose',     value: '2-6 wk' },
    ],
    description:
      'Recycling one tonne of paper saves 17 trees, 7,000 gallons of water, and 380 gallons of oil. Fibres can be recycled up to 7 times.',
  },
}

const SORT_MODE_LABELS = ['Standard Sort', 'Eco Mode',  'Priority Alert']
const SORT_MODE_ICONS  = ['⊙',            '🌿',        '⚠']

// ── Shared motion presets ─────────────────────────────────────────────────
const fadeUp = {
  initial: { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -16 },
  transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] },
}
const fadeRight = {
  initial: { opacity: 0, x: 48 }, animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: 48 },
  transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] },
}
const fadeLeft = {
  initial: { opacity: 0, x: -24 }, animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -24 },
  transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] },
}
const fadeBottom = {
  initial: { opacity: 0, y: 56 }, animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: 56 },
  transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] },
}

// ── Sub-components ────────────────────────────────────────────────────────

function TitleBanner() {
  // 定义控制面板里的 UI 参数
  const { titleSize, titleTop, titleLeft } = useControls('📝 标题设置 (Title)', {
    titleSize: { value: 3.8, min: 1, max: 8, step: 0.1, label: '大标题字号(rem)' },
    titleTop: { value: 52, min: 0, max: 200, step: 1, label: '距顶端距离(px)' },
    titleLeft: { value: 33, min: 0, max: 100, step: 1, label: '左右偏移(%)' },
  })

  return (
    <motion.div 
      className="title-banner" 
      {...fadeUp}
      // 用内联样式覆盖掉 CSS 里的默认位置
      style={{ top: titleTop, left: `${titleLeft}%` }}
    >
      <div className="title-tag">DESIGNATHON 2026</div>
      {/* 把字号变量塞给标题 */}
      <h1 className="main-title" style={{ fontSize: `${titleSize}rem` }}>
        Sustainable <em>Future</em>
      </h1>
      <p className="main-subtitle">
        Explore our four interactive stations — click any to begin
      </p>
    </motion.div>
  )
}

function BackButton({ onClick }) {
  return (
    <motion.button
      className="back-button" onClick={onClick}
      {...fadeLeft}
      whileHover={{ scale: 1.04, x: 4 }} whileTap={{ scale: 0.96 }}
    >
      <span className="back-arrow">←</span> Back
    </motion.button>
  )
}

function ItemInfoCard({ itemInfo }) {
  return (
    <motion.div className="info-card" {...fadeRight}>
      <div className="info-card__header">
        <span className="info-card__emoji">{itemInfo.emoji}</span>
        <div>
          <div className="info-card__tag">Recyclable Material</div>
          <h2 className="info-card__name" style={{ color: itemInfo.accentColor }}>
            {itemInfo.name}
          </h2>
        </div>
      </div>
      <div className="info-card__divider" />
      <p className="info-card__desc">{itemInfo.description}</p>
    </motion.div>
  )
}

function StatsRow({ itemInfo }) {
  return (
    <motion.div
      className="stats-row"
      initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 32 }}
      transition={{ duration: 0.5, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
    >
      {itemInfo.stats.map((s, i) => (
        <motion.div
          key={s.label} className="stat-chip"
          initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.7 }}
          transition={{ duration: 0.35, delay: 0.2 + i * 0.07 }}
        >
          <span className="stat-chip__value" style={{ color: itemInfo.accentColor }}>
            {s.value}
          </span>
          <span className="stat-chip__label">{s.label}</span>
        </motion.div>
      ))}
    </motion.div>
  )
}

function BeltPanel({ beltPaused, sortMode, beltSpeed, onPauseBelt, onSortMode, onAccelerate }) {
  return (
    <motion.div className="belt-panel" {...fadeBottom}>
      <div className="belt-panel__header">
        <span className="belt-panel__title">Control Panel</span>
        <span className="belt-panel__status">
          <span className={`status-dot ${beltPaused ? 'status-dot--paused' : 'status-dot--live'}`} />
          {beltPaused ? 'Paused' : 'Live'}
        </span>
      </div>
      <div className="belt-panel__controls">
        <motion.button className="glass-btn" onClick={onPauseBelt}
          whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
          <span className="glass-btn__icon">{beltPaused ? '▶' : '⏸'}</span>
          <span className="glass-btn__label">{beltPaused ? 'Resume Belt' : 'Pause Belt'}</span>
        </motion.button>
        <motion.button className="glass-btn glass-btn--blue" onClick={onSortMode}
          whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
          <span className="glass-btn__icon">{SORT_MODE_ICONS[sortMode % 3]}</span>
          <span className="glass-btn__label">{SORT_MODE_LABELS[sortMode % 3]}</span>
          <span className="glass-btn__badge">{sortMode % 3 + 1}/3</span>
        </motion.button>
        <motion.button className="glass-btn glass-btn--gold" onClick={onAccelerate}
          whileHover={beltSpeed < 3 ? { scale: 1.03 } : {}}
          whileTap={beltSpeed < 3 ? { scale: 0.97 } : {}}
          disabled={beltSpeed >= 3}>
          <span className="glass-btn__icon">⚡</span>
          <span className="glass-btn__label">Accelerate</span>
          <span className="glass-btn__badge">{beltSpeed >= 3 ? 'MAX' : `${beltSpeed.toFixed(1)}×`}</span>
        </motion.button>
      </div>
      <div className="speed-bar">
        <span className="speed-bar__label">Belt Speed</span>
        <div className="speed-bar__track">
          <motion.div className="speed-bar__fill"
            animate={{ width: `${(beltSpeed / 3) * 100}%` }}
            transition={{ duration: 0.4, ease: 'easeOut' }} />
        </div>
        <span className="speed-bar__value">{beltSpeed.toFixed(1)}×</span>
      </div>
    </motion.div>
  )
}

// ── Act 4: Baling panel ───────────────────────────────────────────────────
function BalingPanel({ balesInTruck }) {
  const pct = (balesInTruck / 3) * 100
  const isFull = balesInTruck === 3
  const BALE_LABELS = ['Cardboard', 'Plastic', 'Metal']

  return (
    <motion.div className="baling-panel" {...fadeBottom}>
      <div className="baling-panel__header">
        <span className="baling-panel__title">Truck Status</span>
        <span className={`baling-panel__badge ${isFull ? 'baling-panel__badge--full' : ''}`}>
          {isFull ? '🚚 Departing…' : `${balesInTruck} / 3 loaded`}
        </span>
      </div>

      {/* Capacity progress bar */}
      <div className="capacity-bar">
        <div className="capacity-bar__track">
          <motion.div
            className="capacity-bar__fill"
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            style={{
              background: isFull
                ? 'linear-gradient(90deg, #00ff88, #00ccff)'
                : 'linear-gradient(90deg, #4a9eff, #00ff88)',
            }}
          />
        </div>
        <span className="capacity-bar__label">Truck Capacity</span>
      </div>

      {/* Bale slots */}
      <div className="bale-slots">
        {[0, 1, 2].map((i) => (
          <motion.div
            key={i}
            className={`bale-slot ${i < balesInTruck ? 'bale-slot--filled' : ''}`}
            animate={{ scale: i < balesInTruck ? [1, 1.15, 1] : 1 }}
            transition={{ duration: 0.3 }}
          >
            <span className="bale-slot__icon">
              {i < balesInTruck ? '📦' : '▫'}
            </span>
            <span className="bale-slot__label">
              {i < balesInTruck ? BALE_LABELS[i] : 'Empty'}
            </span>
          </motion.div>
        ))}
      </div>

      <p className="baling-panel__hint">
        {isFull
          ? 'All bales loaded — watch the truck go!'
          : 'Drag the coloured bales into the truck bed'}
      </p>
    </motion.div>
  )
}

// ── Act 5: Manufacturing panel ────────────────────────────────────────────
const MFG_PHASE_LABELS = {
  idle:     { step: 1, text: 'Load raw pellets into the mold pipe' },
  filling:  { step: 1, text: 'Dispensing pellets…' },
  filled:   { step: 2, text: 'Pellets ready — activate the thermal press' },
  pressing: { step: 2, text: 'Forming under heat & pressure…' },
  done:     { step: 3, text: 'Bottle formed! Ready to reset.' },
}

function MfgPanel({ mfgPhase, onTriggerFill, onTriggerPress, onMfgReset }) {
  const info = MFG_PHASE_LABELS[mfgPhase] ?? MFG_PHASE_LABELS.idle

  const fillDisabled  = mfgPhase !== 'idle'
  const pressDisabled = mfgPhase !== 'filled'
  const resetVisible  = mfgPhase === 'done'
  const isFilling  = mfgPhase === 'filling'
  const isPressing = mfgPhase === 'pressing'

  return (
    <motion.div className="mfg-panel" {...fadeBottom}>
      {/* Header */}
      <div className="mfg-panel__header">
        <span className="mfg-panel__title">Manufacturing Console</span>
        <span className={`mfg-panel__phase phase--${mfgPhase}`}>
          Step {info.step}/2
        </span>
      </div>

      {/* Status text */}
      <p className="mfg-panel__status">{info.text}</p>

      {/* Step indicators */}
      <div className="mfg-steps">
        {['Pellets', 'Press', 'Done'].map((label, i) => (
          <div
            key={label}
            className={`mfg-step ${info.step > i ? 'mfg-step--done' : info.step === i + 1 ? 'mfg-step--active' : ''}`}
          >
            <span className="mfg-step__num">{info.step > i ? '✓' : i + 1}</span>
            <span className="mfg-step__label">{label}</span>
          </div>
        ))}
      </div>

      {/* Action buttons */}
      <div className="mfg-panel__controls">

        {/* Button A: Dispense Pellets */}
        <motion.button
          className={`glass-btn glass-btn--green ${isFilling ? 'glass-btn--active' : ''}`}
          onClick={onTriggerFill}
          disabled={fillDisabled}
          whileHover={!fillDisabled ? { scale: 1.03 } : {}}
          whileTap={!fillDisabled ? { scale: 0.97 } : {}}
        >
          <span className="glass-btn__icon">{isFilling ? '⟳' : '🌀'}</span>
          <span className="glass-btn__label">
            {isFilling ? 'Dispensing…' : 'Dispense Pellets'}
          </span>
          {!fillDisabled && <span className="glass-btn__badge">A</span>}
        </motion.button>

        {/* Button B: Thermal Press */}
        <motion.button
          className={`glass-btn glass-btn--orange ${isPressing ? 'glass-btn--active' : ''}`}
          onClick={onTriggerPress}
          disabled={pressDisabled}
          whileHover={!pressDisabled ? { scale: 1.03 } : {}}
          whileTap={!pressDisabled ? { scale: 0.97 } : {}}
        >
          <span className="glass-btn__icon">{isPressing ? '⬇' : '🔥'}</span>
          <span className="glass-btn__label">
            {isPressing ? 'Forming…' : 'Thermal Press'}
          </span>
          {!pressDisabled && <span className="glass-btn__badge">B</span>}
        </motion.button>

        {/* Reset (only after done) */}
        <AnimatePresence>
          {resetVisible && (
            <motion.button
              className="glass-btn glass-btn--reset"
              onClick={onMfgReset}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.35, ease: 'backOut' }}
              whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }}
            >
              <span className="glass-btn__icon">↺</span>
              <span className="glass-btn__label">New Cycle</span>
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  )
}

// ── Root ──────────────────────────────────────────────────────────────────
export default function UI({
  sceneState, selectedItem,
  beltPaused, sortMode, beltSpeed,
  balesInTruck,
  mfgPhase,
  onBack,
  onPauseBelt, onSortMode, onAccelerate,
  onTriggerFill, onTriggerPress, onMfgReset,
}) {
  const itemInfo = selectedItem ? ITEM_INFO[selectedItem] : null

  return (
    <div className="ui-root">

      {/* Title — MENU only */}
      <AnimatePresence>
        {sceneState === 'MENU' && <TitleBanner key="title" />}
      </AnimatePresence>

      {/* Back button — all non-MENU states */}
      <AnimatePresence>
        {sceneState !== 'MENU' && <BackButton key="back" onClick={onBack} />}
      </AnimatePresence>

      {/* BIN hint */}
      <AnimatePresence>
        {sceneState === 'BIN' && (
          <motion.div key="binHint" className="scene-hint" {...fadeUp}>
            Click a material to learn about its recyclability
          </motion.div>
        )}
      </AnimatePresence>

      {/* ITEM_FOCUS info card */}
      <AnimatePresence>
        {sceneState === 'ITEM_FOCUS' && itemInfo && (
          <ItemInfoCard key="card" itemInfo={itemInfo} />
        )}
      </AnimatePresence>

      {/* ITEM_FOCUS stats */}
      <AnimatePresence>
        {sceneState === 'ITEM_FOCUS' && itemInfo && (
          <StatsRow key="stats" itemInfo={itemInfo} />
        )}
      </AnimatePresence>

      {/* BELT control panel */}
      <AnimatePresence>
        {sceneState === 'BELT' && (
          <BeltPanel key="belt"
            beltPaused={beltPaused} sortMode={sortMode} beltSpeed={beltSpeed}
            onPauseBelt={onPauseBelt} onSortMode={onSortMode} onAccelerate={onAccelerate}
          />
        )}
      </AnimatePresence>

      {/* BALING panel */}
      <AnimatePresence>
        {sceneState === 'BALING' && (
          <BalingPanel key="baling" balesInTruck={balesInTruck} />
        )}
      </AnimatePresence>

      {/* MANUFACTURING panel */}
      <AnimatePresence>
        {sceneState === 'MANUFACTURING' && (
          <MfgPanel key="mfg"
            mfgPhase={mfgPhase}
            onTriggerFill={onTriggerFill}
            onTriggerPress={onTriggerPress}
            onMfgReset={onMfgReset}
          />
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
