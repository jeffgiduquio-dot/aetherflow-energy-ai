import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Box,
  ChevronDown,
  ChevronRight,
  Pause,
  Play,
  Sliders,
  SunMedium,
  Workflow,
  Zap,
} from 'lucide-react';
import { WEB_ANALOGIES, WEB_PIPELINE_PATHWAYS } from '../data/webDesignAnalogies';
import {
  BASELINE_JOULES_PER_BIT,
  LANDAUER_JOULES_PER_BIT,
  ThermostatMode,
} from '../engine/constants';
import { createExergyGate } from '../engine/exergyGate';
import { get24HourGridProfile, simulateWorkloadShift } from '../engine/gridArbitrage';
import {
  computeHamiltonian,
  naiveEulerStep,
  samplePhaseField,
  stormerVerletStep,
} from '../engine/hamiltonian';

export interface WebAnatomyLabProps {
  mode: ThermostatMode;
  onModeChange: (mode: ThermostatMode) => void;
}

type LabTabId = 'inspector' | 'phase' | 'pipeline' | 'grid';

const LAB_TABS: { id: LabTabId; label: string; icon: typeof Box }[] = [
  { id: 'inspector', label: '1. Exergy Box-Model Inspector', icon: Box },
  { id: 'phase', label: '2. Symplectic Phase-Space (60fps)', icon: Activity },
  { id: 'pipeline', label: '3. Web-Pipeline Morph Blueprint', icon: Workflow },
  { id: 'grid', label: '4. 24h Grid-Exergy Arbitrage', icon: SunMedium },
];

interface BoxRingSpec {
  id: 'margin' | 'border' | 'padding' | 'content';
  label: string;
  sublabel: string;
  energyRole: string;
  colorVar: string;
  joulesLabel: string;
}

export function WebAnatomyLab({ mode, onModeChange }: WebAnatomyLabProps) {
  const [activeTab, setActiveTab] = useState<LabTabId>('inspector');

  return (
    <section id="web-anatomy-lab" className="af-section" aria-labelledby="lab-heading">
      <div className="af-container">
        <div className="af-section-header">
          <div>
            <div className="af-index-tag">
              <span>Interactive Oscilloscope &amp; Web-Anatomy Bench</span>
            </div>
            <h2 id="lab-heading" className="af-section-title">
              Web-Anatomy &amp; Thermodynamic Visualization Lab
            </h2>
            <p className="af-section-lead">
              Explore four live instruments translating browser DevTools containment,
              60fps compositor pipelines, Störmer-Verlet symplectic orbits, and negative-LMP
              electricity arbitrage into executable physics.
            </p>
          </div>
        </div>

        {/* WAI-ARIA Tablist */}
        <div
          className="af-tablist"
          role="tablist"
          aria-label="Web-Anatomy Lab visualization modes"
          style={{ marginBottom: '1.25rem' }}
        >
          {LAB_TABS.map((tab, idx) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`tab-${tab.id}`}
                type="button"
                role="tab"
                tabIndex={selected ? 0 : -1}
                aria-selected={selected}
                aria-controls={`panel-${tab.id}`}
                className="af-tab"
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => {
                  let nextIdx: number | null = null;
                  if (e.key === 'ArrowRight') nextIdx = (idx + 1) % LAB_TABS.length;
                  else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + LAB_TABS.length) % LAB_TABS.length;
                  else if (e.key === 'Home') nextIdx = 0;
                  else if (e.key === 'End') nextIdx = LAB_TABS.length - 1;
                  if (nextIdx !== null) {
                    e.preventDefault();
                    const nextTab = LAB_TABS[nextIdx];
                    setActiveTab(nextTab.id);
                    document.getElementById(`tab-${nextTab.id}`)?.focus();
                  }
                }}
              >
                <Icon size={15} aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {activeTab === 'inspector' && (
          <div id="panel-inspector" role="tabpanel" aria-labelledby="tab-inspector">
            <BoxModelInspector mode={mode} />
          </div>
        )}
        {activeTab === 'phase' && (
          <div id="panel-phase" role="tabpanel" aria-labelledby="tab-phase">
            <PhaseSpaceOscilloscope mode={mode} onModeChange={onModeChange} />
          </div>
        )}
        {activeTab === 'pipeline' && (
          <div id="panel-pipeline" role="tabpanel" aria-labelledby="tab-pipeline">
            <PipelineMorphBlueprint />
          </div>
        )}
        {activeTab === 'grid' && (
          <div id="panel-grid" role="tabpanel" aria-labelledby="tab-grid">
            <GridArbitrageStudio />
          </div>
        )}
      </div>
    </section>
  );
}

/* ============================================================================
 * Mode 1: DevTools Exergy Box-Model Inspector
 * ========================================================================== */
function BoxModelInspector({ mode }: { mode: ThermostatMode }) {
  const [selectedLayerIndex, setSelectedLayerIndex] = useState(0);
  const [activeRing, setActiveRing] = useState<'margin' | 'border' | 'padding' | 'content'>('border');

  const liveSnapshot = useMemo(() => {
    const gate = createExergyGate({ mode });
    for (let i = 0; i < 30; i++) {
      gate.step({ surprise: i % 5 === 0 ? 0.9 : 0.05, bits: 1024, ambientFlux: 0.3 });
    }
    return gate.getTelemetry();
  }, [mode]);

  const layers = useMemo(() => {
    const landauerLayer = {
      id: 'landauer-floor',
      order: 7,
      webPrimitive: 'Terminal Commit / Frame Buffer Flip',
      browserStage: 'Composite' as const,
      pipelinePathway: 'Compositor-Only (JS -> Style -> Composite)' as const,
      aetherPrimitive: 'Landauer Erasure Floor (k_B * T * ln(2))',
      colorHex: '#22d3ee',
      cssRoleToken: 'phosphor-cyan',
      inspectedProperties: {
        'landauer-300k': `${LANDAUER_JOULES_PER_BIT.toExponential(4)} J/bit`,
        'baseline-dense': `${BASELINE_JOULES_PER_BIT.toExponential(2)} J/bit`,
        'current-multiple': `${liveSnapshot.landauerMultiple.toExponential(2)}x`,
        'net-savings': `${liveSnapshot.savingsPct.toFixed(1)}%`,
      },
      energySavingsMechanism:
        'Only irreversible logical bit erasures pay the mandatory k_B * T * ln(2) heat tax. Every preceding layer defers, contains, or recycles state.',
      typicalWasteAvoided: 'Physical lower-bound reference across all 6 software layers.',
      sourceUrl: 'https://doi.org/10.1147/rd.53.0183',
    };
    return [...WEB_ANALOGIES, landauerLayer];
  }, [liveSnapshot]);

  const activeLayer = layers[selectedLayerIndex] ?? layers[0];

  const rings: BoxRingSpec[] = [
    {
      id: 'margin',
      label: 'Ambient Exergy Margin',
      sublabel: 'G * u_exergy / Negative-LMP Harvest',
      energyRole: 'Harvested surplus energy outside system boundary',
      colorVar: 'var(--accent-harvest)',
      joulesLabel: `+${liveSnapshot.harvestedJoules.toExponential(2)} J`,
    },
    {
      id: 'border',
      label: 'Reversible Momentum Border',
      sublabel: 'Skew-Symmetric J * gradH(z) / Compositor',
      energyRole: 'Lossless phase-space circulation & Markov Blanket',
      colorVar: 'var(--accent-recycle)',
      joulesLabel: `${liveSnapshot.recycledJoules.toExponential(2)} J recycled`,
    },
    {
      id: 'padding',
      label: 'Silicon Allocation Padding',
      sublabel: 'On-Chip SRAM (5 pJ) vs DRAM Spill (640 pJ)',
      energyRole: 'Containment & DVFS slack isolating hot activations',
      colorVar: 'var(--accent-exergy)',
      joulesLabel: `${liveSnapshot.dissipatedJoules.toExponential(2)} J spent`,
    },
    {
      id: 'content',
      label: 'Useful Information Content',
      sublabel: 'Surprise-Gated Bits (S > tau)',
      energyRole: 'Irreducible semantic bits committed per frame',
      colorVar: 'var(--accent-heat)',
      joulesLabel: `${liveSnapshot.usefulBits.toLocaleString()} bits`,
    },
  ];

  const ringSpec = rings.find((r) => r.id === activeRing) ?? rings[0];

  return (
    <div className="af-grid-equal-2">
      {/* Left: Concentric DevTools Box Model */}
      <div className="af-card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.5rem',
            marginBottom: '0.85rem',
          }}
        >
          <h3 style={{ margin: 0, fontSize: '1.05rem' }}>
            Concentric Exergy Box Model
          </h3>
          <span className="af-badge af-badge-exergy">Mode: {mode}</span>
        </div>

        {/* Ring Quick Selectors for Keyboard Accessibility */}
        <div className="af-pill-row" style={{ marginBottom: '0.85rem' }}>
          {rings.map((r) => (
            <button
              key={r.id}
              type="button"
              className="af-btn af-btn-sm"
              aria-pressed={activeRing === r.id}
              onClick={() => setActiveRing(r.id)}
              style={{
                borderColor: activeRing === r.id ? r.colorVar : undefined,
              }}
            >
              {r.label.split(' ')[0]}
            </button>
          ))}
        </div>

        {/* Nested DevTools Concentric Frames */}
        <div
          className={`af-box-layer ${activeRing === 'margin' ? 'is-active' : ''}`}
          style={{ background: 'var(--accent-harvest-soft)' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: '0.45rem' }}>
            <strong style={{ color: 'var(--accent-harvest)' }}>margin · Ambient Exergy</strong>
            <span className="af-mono">{rings[0].joulesLabel}</span>
          </div>

          <div
            className={`af-box-layer ${activeRing === 'border' ? 'is-active' : ''}`}
            style={{ background: 'var(--accent-recycle-soft)' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: '0.45rem' }}>
              <strong style={{ color: 'var(--accent-recycle)' }}>border · Symplectic Recycle (J)</strong>
              <span className="af-mono">{rings[1].joulesLabel}</span>
            </div>

            <div
              className={`af-box-layer ${activeRing === 'padding' ? 'is-active' : ''}`}
              style={{ background: 'var(--accent-exergy-soft)' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: '0.45rem' }}>
                <strong style={{ color: 'var(--accent-exergy)' }}>padding · SRAM Containment</strong>
                <span className="af-mono">{rings[2].joulesLabel}</span>
              </div>

              <div
                className={`af-box-layer ${activeRing === 'content' ? 'is-active' : ''}`}
                style={{ background: 'var(--accent-heat-soft)', textAlign: 'center' }}
              >
                <strong style={{ fontSize: '0.84rem', color: 'var(--accent-heat)' }}>
                  content · Useful Bits ({liveSnapshot.usefulBits.toLocaleString()})
                </strong>
                <div className="af-mono" style={{ fontSize: '0.75rem', marginTop: '0.2rem' }}>
                  {(liveSnapshot.netEnergyJoules / liveSnapshot.usefulBits).toExponential(2)} J/bit net
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="af-panel-inset" style={{ padding: '0.75rem', marginTop: '0.85rem' }}>
          <strong style={{ fontSize: '0.86rem', color: ringSpec.colorVar }}>
            {ringSpec.label}
          </strong>
          <div className="af-mono" style={{ fontSize: '0.78rem', marginTop: '0.2rem' }}>
            {ringSpec.sublabel}
          </div>
          <p className="af-hint" style={{ margin: '0.3rem 0 0' }}>
            {ringSpec.energyRole}
          </p>
        </div>
      </div>

      {/* Right: 7-Layer Architecture Tree & Computed CSS Properties */}
      <div className="af-card">
        <h3 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>
          7-Layer Web-to-Thermodynamic Architecture Tree
        </h3>

        <ul
          style={{
            listStyle: 'none',
            padding: 0,
            margin: '0 0 1rem',
            display: 'grid',
            gap: '0.4rem',
          }}
          aria-label="7-layer architecture tree"
        >
          {layers.map((layer, idx) => {
            const isSelected = idx === selectedLayerIndex;
            return (
              <li key={layer.id}>
                <button
                  type="button"
                  onClick={() => setSelectedLayerIndex(idx)}
                  aria-pressed={isSelected}
                  className="af-btn af-btn-sm"
                  style={{
                    width: '100%',
                    justifyContent: 'space-between',
                    borderColor: isSelected ? 'var(--accent-exergy)' : undefined,
                    background: isSelected ? 'var(--bg-elevated)' : 'var(--bg-inset)',
                  }}
                >
                  <span style={{ textAlign: 'left' }}>
                    <span className="af-mono" style={{ color: 'var(--accent-exergy)', marginRight: '0.45rem' }}>
                      L{layer.order}
                    </span>
                    {layer.webPrimitive}
                  </span>
                  <span className="af-mono" style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                    {layer.browserStage}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <div className="af-panel-inset" style={{ padding: '0.85rem' }} aria-live="polite">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
            <strong style={{ fontSize: '0.94rem' }}>{activeLayer.aetherPrimitive}</strong>
            <span className="af-badge af-badge-exergy">{activeLayer.browserStage}</span>
          </div>
          <p style={{ margin: '0.45rem 0 0.75rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            {activeLayer.energySavingsMechanism}
          </p>

          <div className="af-mono" style={{ fontSize: '0.78rem', display: 'grid', gap: '0.3rem' }}>
            {Object.entries(activeLayer.inspectedProperties).map(([prop, val]) => (
              <div
                key={prop}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  borderBottom: '1px solid var(--border-hairline)',
                  paddingBottom: '0.2rem',
                }}
              >
                <span style={{ color: 'var(--accent-exergy)' }}>{prop}:</span>
                <span style={{ color: 'var(--text-primary)', textAlign: 'right' }}>{val}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * Mode 2: Symplectic Phase-Space Flow Field (60fps HTML5 Canvas)
 * ========================================================================== */
const MODE_PHYSICS: Record<ThermostatMode, { j: number; r: number; tau: number; phi: number }> = {
  harvest: { j: 1.25, r: 0.04, tau: 0.38, phi: 0.42 },
  balanced: { j: 1.0, r: 0.12, tau: 0.28, phi: 0.28 },
  surge: { j: 0.85, r: 0.32, tau: 0.14, phi: 0.12 },
};

function PhaseSpaceOscilloscope({
  mode,
  onModeChange,
}: {
  mode: ThermostatMode;
  onModeChange: (m: ThermostatMode) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [jGain, setJGain] = useState(MODE_PHYSICS[mode].j);
  const [dampingR, setDampingR] = useState(MODE_PHYSICS[mode].r);
  const [tau, setTau] = useState(MODE_PHYSICS[mode].tau);
  const [phi, setPhi] = useState(MODE_PHYSICS[mode].phi);
  const [impulsePending, setImpulsePending] = useState(0);

  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [isPlaying, setIsPlaying] = useState(!prefersReduced);

  // Sync manual physics defaults when the 1-Dial changes
  useEffect(() => {
    const preset = MODE_PHYSICS[mode];
    setJGain(preset.j);
    setDampingR(preset.r);
    setTau(preset.tau);
    setPhi(preset.phi);
  }, [mode]);

  // Mutable particle trajectories for 60fps canvas animation
  const simRef = useRef({
    verlet: { q: 1.25, p: 0.55, t: 0 },
    euler: { q: 1.25, p: 0.55, t: 0 },
    trail: [] as { q: number; p: number }[],
    vEnergies: [] as number[],
    eEnergies: [] as number[],
  });

  const [energySeries, setEnergySeries] = useState<{ verlet: number[]; euler: number[] }>({
    verlet: [],
    euler: [],
  });

  const injectImpulse = (deltaP = 0.85) => {
    simRef.current.verlet.p = Math.max(-2.2, Math.min(2.2, simRef.current.verlet.p + deltaP));
    simRef.current.euler.p = Math.max(-2.2, Math.min(2.2, simRef.current.euler.p + deltaP));
    setImpulsePending((c) => c + 1);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let frameCount = 0;

    const field = samplePhaseField(11, { qMin: -2.2, qMax: 2.2, pMin: -2.2, pMax: 2.2 }, {
      jGain,
      damping: dampingR,
      uExergy: phi * 0.25,
    });

    const drawFrame = () => {
      const w = canvas.width;
      const h = canvas.height;
      const toX = (q: number) => ((q + 2.4) / 4.8) * w;
      const toY = (p: number) => h - ((p + 2.4) / 4.8) * h;

      // Clear oscilloscope surface
      ctx.fillStyle = '#06090f';
      ctx.fillRect(0, 0, w, h);

      // Graticule axes
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w / 2, h);
      ctx.stroke();

      // Vector field arrows
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
      ctx.lineWidth = 1.1;
      for (const pt of field) {
        const x = toX(pt.q);
        const y = toY(pt.p);
        const scale = pt.magnitude > 1e-6 ? 12 / Math.max(1, pt.magnitude) : 0;
        const dx = pt.dq * scale;
        const dy = -pt.dp * scale;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + dx, y + dy);
        ctx.stroke();
      }

      if (isPlaying) {
        const uExt = frameCount % 90 === 0 ? phi * 0.35 : 0;
        const vNext = stormerVerletStep(simRef.current.verlet, {
          dt: 0.035,
          jGain,
          damping: dampingR,
          uExergy: uExt,
        });
        const eNext = naiveEulerStep(simRef.current.euler, {
          dt: 0.035,
          jGain,
          damping: 0,
          uExergy: 0,
        });

        // Keep Euler bounded visually if it explodes
        simRef.current.verlet = { q: vNext.q, p: vNext.p, t: vNext.t };
        simRef.current.euler = {
          q: Math.max(-2.3, Math.min(2.3, eNext.q)),
          p: Math.max(-2.3, Math.min(2.3, eNext.p)),
          t: eNext.t,
        };
        simRef.current.trail.push({ q: vNext.q, p: vNext.p });
        if (simRef.current.trail.length > 90) simRef.current.trail.shift();

        simRef.current.vEnergies.push(computeHamiltonian(vNext.q, vNext.p));
        simRef.current.eEnergies.push(eNext.energy);
        if (simRef.current.vEnergies.length > 80) simRef.current.vEnergies.shift();
        if (simRef.current.eEnergies.length > 80) simRef.current.eEnergies.shift();

        frameCount += 1;
        if (frameCount % 6 === 0) {
          setEnergySeries({
            verlet: [...simRef.current.vEnergies],
            euler: [...simRef.current.eEnergies],
          });
        }
      }

      // Draw symplectic orbit trail
      const trail = simRef.current.trail;
      if (trail.length > 1) {
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 2;
        ctx.beginPath();
        trail.forEach((pt, i) => {
          const px = toX(pt.q);
          const py = toY(pt.p);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
      }

      // Draw Euler comparison dot (drift)
      const ePt = simRef.current.euler;
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.arc(toX(ePt.q), toY(ePt.p), 5, 0, Math.PI * 2);
      ctx.fill();

      // Draw Symplectic Verlet dot
      const vPt = simRef.current.verlet;
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(toX(vPt.q), toY(vPt.p), 6, 0, Math.PI * 2);
      ctx.fill();

      if (isPlaying) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isPlaying, jGain, dampingR, phi, impulsePending]);

  // SVG sparkline paths for Hamiltonian energy comparison
  const sparkData = useMemo(() => {
    const v = energySeries.verlet.length ? energySeries.verlet : [1.0];
    const e = energySeries.euler.length ? energySeries.euler : [1.0];
    const maxVal = Math.max(2.5, ...v, ...e);
    const toPath = (arr: number[]) =>
      arr
        .map((val, idx) => {
          const x = arr.length <= 1 ? 0 : (idx / (arr.length - 1)) * 280;
          const y = 70 - Math.min(66, (val / maxVal) * 64);
          return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(' ');
    return { vPath: toPath(v), ePath: toPath(e), latestV: v[v.length - 1], latestE: e[e.length - 1] };
  }, [energySeries]);

  return (
    <div className="af-grid-2">
      <div className="af-card">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.5rem',
            marginBottom: '0.75rem',
          }}
        >
          <h3 style={{ margin: 0, fontSize: '1.05rem' }}>
            Port-Hamiltonian Phase Portrait (q vs p)
          </h3>
          <div style={{ display: 'flex', gap: '0.45rem' }}>
            <button
              type="button"
              className="af-btn af-btn-sm"
              onClick={() => setIsPlaying((p) => !p)}
            >
              {isPlaying ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
              <span>{isPlaying ? 'Pause' : 'Run 60fps'}</span>
            </button>
            <button
              type="button"
              className="af-btn af-btn-sm af-btn-primary"
              onClick={() => injectImpulse(0.75)}
            >
              <Zap size={14} aria-hidden="true" />
              <span>Inject Surprise Impulse</span>
            </button>
          </div>
        </div>

        <div className="af-canvas-frame">
          <canvas
            ref={canvasRef}
            width={560}
            height={330}
            onClick={() => injectImpulse(0.75)}
            aria-label="Interactive phase-space flow field canvas. Click or use the Inject Surprise Impulse button to perturb momentum."
            style={{ width: '100%', height: 'auto', display: 'block', cursor: 'crosshair' }}
          />
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: '0.5rem',
            marginTop: '0.65rem',
            fontSize: '0.78rem',
          }}
        >
          <span className="af-badge af-badge-exergy">Cyan Orb: Störmer-Verlet Symplectic</span>
          <span className="af-badge af-badge-heat">Coral Orb: Naive Forward Euler (Drifts)</span>
          <span className="af-hint">Click canvas to inject a surprise impulse u_exergy</span>
        </div>
      </div>

      {/* Right: 1-Dial + Progressive Disclosure Advanced Controls + Energy Sparkline */}
      <div className="af-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.65rem' }}>
          <Sliders size={16} color="var(--accent-exergy)" aria-hidden="true" />
          <h3 style={{ margin: 0, fontSize: '1.05rem' }}>
            ExergyThermostat &amp; Energy Drift Telemetry
          </h3>
        </div>

        <div className="af-tablist" role="group" aria-label="Phase space thermostat mode">
          {(['harvest', 'balanced', 'surge'] as const).map((m) => (
            <button
              key={m}
              type="button"
              className="af-tab"
              aria-pressed={mode === m}
              onClick={() => onModeChange(m)}
              style={{ flex: '1 1 0', justifyContent: 'center' }}
            >
              {m}
            </button>
          ))}
        </div>

        {/* Energy Conservation Sparkline */}
        <div className="af-panel-inset" style={{ padding: '0.75rem', marginTop: '0.9rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: '0.35rem' }}>
            <span>Hamiltonian Energy H(q,p) vs Naive Euler</span>
            <span className="af-mono">
              Verlet: {sparkData.latestV.toFixed(2)} | Euler: {sparkData.latestE.toFixed(2)}
            </span>
          </div>
          <svg
            viewBox="0 0 280 72"
            width="100%"
            height="72"
            role="img"
            aria-label="Energy conservation sparkline comparing Störmer-Verlet stability to naive Euler drift"
          >
            <path d={sparkData.ePath} fill="none" stroke="var(--accent-heat)" strokeWidth="1.75" strokeDasharray="3 2" />
            <path d={sparkData.vPath} fill="none" stroke="var(--accent-recycle)" strokeWidth="2" />
          </svg>
        </div>

        {/* Progressive Disclosure Toggle */}
        <button
          type="button"
          className="af-btn af-btn-sm"
          style={{ width: '100%', justifyContent: 'space-between', marginTop: '0.9rem' }}
          aria-expanded={showAdvanced}
          onClick={() => setShowAdvanced((s) => !s)}
        >
          <span>Reveal Advanced Physics Controls (J, R, tau, Phi)</span>
          {showAdvanced ? (
            <ChevronDown size={15} aria-hidden="true" />
          ) : (
            <ChevronRight size={15} aria-hidden="true" />
          )}
        </button>

        {showAdvanced && (
          <div
            className="af-panel-inset"
            style={{ padding: '0.85rem', marginTop: '0.75rem', display: 'grid', gap: '0.75rem' }}
          >
            <div>
              <label htmlFor="adv-j" className="af-label">
                Symplectic Gain J: <span className="af-mono">{jGain.toFixed(2)}</span>
              </label>
              <input
                id="adv-j"
                type="range"
                className="af-range"
                min={0.4}
                max={1.8}
                step={0.05}
                value={jGain}
                onChange={(e) => setJGain(Number(e.target.value))}
              />
            </div>
            <div>
              <label htmlFor="adv-r" className="af-label">
                Dissipation R: <span className="af-mono">{dampingR.toFixed(2)}</span>
              </label>
              <input
                id="adv-r"
                type="range"
                className="af-range"
                min={0}
                max={0.6}
                step={0.02}
                value={dampingR}
                onChange={(e) => setDampingR(Number(e.target.value))}
              />
            </div>
            <div>
              <label htmlFor="adv-tau" className="af-label">
                Surprise Threshold tau: <span className="af-mono">{tau.toFixed(2)}</span>
              </label>
              <input
                id="adv-tau"
                type="range"
                className="af-range"
                min={0.08}
                max={0.6}
                step={0.02}
                value={tau}
                onChange={(e) => setTau(Number(e.target.value))}
              />
            </div>
            <div>
              <label htmlFor="adv-phi" className="af-label">
                Ambient Harvest Phi: <span className="af-mono">{phi.toFixed(2)}</span>
              </label>
              <input
                id="adv-phi"
                type="range"
                className="af-range"
                min={0}
                max={0.8}
                step={0.02}
                value={phi}
                onChange={(e) => setPhi(Number(e.target.value))}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * Mode 3: Web-Pipeline -> AI-Energy Morph Blueprint (Animated SVG)
 * ========================================================================== */
const AI_STAGES = [
  'Exergy Harvest',
  'Surprise-Diff',
  'Symplectic-Recycle',
  'Equilibrium-Relax',
  'Emit',
] as const;

const DIRTY_CELLS = Array.from({ length: 36 }, (_, i) => i === 7 || i === 8 || i === 14 || i === 27);

function PipelineMorphBlueprint() {
  const [pathwayId, setPathwayId] = useState<'full-reflow' | 'layout-free' | 'compositor-only'>(
    'compositor-only',
  );
  const [dirtyRectSkip, setDirtyRectSkip] = useState(true);

  const selectedPathway =
    WEB_PIPELINE_PATHWAYS.pathways.find((p) => p.id === pathwayId) ??
    WEB_PIPELINE_PATHWAYS.pathways[2];

  const activeSet = new Set<string>(selectedPathway.stages);
  const skippedCells = dirtyRectSkip ? DIRTY_CELLS.filter((d) => !d).length : 0;
  const computedCells = 36 - skippedCells;

  return (
    <div className="af-card">
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.75rem',
          marginBottom: '1rem',
        }}
      >
        <div>
          <h3 style={{ margin: 0, fontSize: '1.08rem' }}>
            5-Stage Browser Pixel Pipeline &lt;-&gt; AetherFlow Exergy Correspondence
          </h3>
          <p className="af-hint" style={{ margin: '0.25rem 0 0' }}>
            &ldquo;{WEB_PIPELINE_PATHWAYS.quote}&rdquo; — {WEB_PIPELINE_PATHWAYS.quoteAuthor}
          </p>
        </div>

        <button
          type="button"
          className={`af-btn af-btn-sm ${dirtyRectSkip ? 'af-btn-primary' : ''}`}
          aria-pressed={dirtyRectSkip}
          onClick={() => setDirtyRectSkip((v) => !v)}
        >
          Dirty-Rect Skip Simulation: {dirtyRectSkip ? 'ON' : 'OFF'}
        </button>
      </div>

      {/* Pathway Selector */}
      <div
        className="af-tablist"
        role="group"
        aria-label="Browser rendering pathway"
        style={{ marginBottom: '1.1rem' }}
      >
        {WEB_PIPELINE_PATHWAYS.pathways.map((p) => (
          <button
            key={p.id}
            type="button"
            className="af-tab"
            aria-pressed={pathwayId === p.id}
            onClick={() => setPathwayId(p.id)}
          >
            {p.label} ({p.relativeCostPct}% cost)
          </button>
        ))}
      </div>

      {/* Morph Blueprint SVG */}
      <div className="af-panel-inset" style={{ padding: '0.85rem', overflowX: 'auto' }}>
        <svg
          viewBox="0 0 860 215"
          width="100%"
          style={{ minWidth: '620px', display: 'block' }}
          role="img"
          aria-label={`5-stage correspondence diagram highlighting ${selectedPathway.label}`}
        >
          {WEB_PIPELINE_PATHWAYS.stages.map((stage, idx) => {
            const x = 16 + idx * 170;
            const isActive = activeSet.has(stage);
            const aiLabel = AI_STAGES[idx];
            const stroke = isActive ? 'var(--accent-exergy)' : 'var(--border-hairline)';
            const aiStroke = isActive ? 'var(--accent-recycle)' : 'var(--border-hairline)';

            return (
              <g key={stage}>
                {idx < 4 && (
                  <line
                    x1={x + 148}
                    y1={44}
                    x2={x + 170}
                    y2={44}
                    stroke={isActive ? 'var(--accent-exergy)' : 'var(--border-hairline)'}
                    strokeWidth="2"
                    strokeDasharray={isActive ? undefined : '4 4'}
                  />
                )}
                {/* Top Browser Stage */}
                <rect
                  x={x}
                  y={16}
                  width="148"
                  height="56"
                  rx="4"
                  fill={isActive ? 'var(--bg-elevated)' : 'var(--bg-canvas)'}
                  stroke={stroke}
                  strokeWidth={isActive ? '1.8' : '1'}
                />
                <text
                  x={x + 74}
                  y={39}
                  textAnchor="middle"
                  fill="var(--text-primary)"
                  fontSize="12"
                  fontWeight="600"
                >
                  {stage}
                </text>
                <text
                  x={x + 74}
                  y={57}
                  textAnchor="middle"
                  fill={isActive ? 'var(--accent-exergy)' : 'var(--text-muted)'}
                  fontSize="10"
                >
                  {isActive ? 'ACTIVE STAGE' : 'SKIPPED (CACHED)'}
                </text>

                {/* Vertical Correspondence Morph Connector */}
                <line
                  x1={x + 74}
                  y1={72}
                  x2={x + 74}
                  y2={132}
                  stroke={isActive ? 'var(--accent-harvest)' : 'var(--border-hairline)'}
                  strokeWidth="1.5"
                  strokeDasharray="3 3"
                />

                {/* Bottom AetherFlow Thermodynamic Primitive */}
                <rect
                  x={x}
                  y={132}
                  width="148"
                  height="58"
                  rx="4"
                  fill={isActive ? 'var(--bg-elevated)' : 'var(--bg-canvas)'}
                  stroke={aiStroke}
                  strokeWidth={isActive ? '1.8' : '1'}
                />
                <text
                  x={x + 74}
                  y={156}
                  textAnchor="middle"
                  fill="var(--text-primary)"
                  fontSize="12"
                  fontWeight="600"
                >
                  {aiLabel}
                </text>
                <text
                  x={x + 74}
                  y={174}
                  textAnchor="middle"
                  fill={isActive ? 'var(--accent-recycle)' : 'var(--text-muted)'}
                  fontSize="10"
                >
                  {idx === 2 || idx === 3
                    ? isActive
                      ? 'Dissipative / Reflow'
                      : '0-Cost Bypass'
                    : 'Envelope Stage'}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Dirty-Rect Tile Grid + Frame Budget Readout */}
      <div className="af-grid-equal-2" style={{ marginTop: '1rem', alignItems: 'center' }}>
        <div className="af-panel-inset" style={{ padding: '0.85rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
            <strong style={{ fontSize: '0.88rem' }}>Dirty-Rect Token / Patch Grid (36 cells)</strong>
            <span className="af-mono" style={{ fontSize: '0.78rem' }}>
              {computedCells} computed / {skippedCells} recycled
            </span>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(12, 1fr)',
              gap: '4px',
            }}
            role="img"
            aria-label={`36-cell activation map: ${computedCells} cells computed, ${skippedCells} cells skipped via dirty-rect recycling`}
          >
            {DIRTY_CELLS.map((isDirty, idx) => {
              const mustCompute = !dirtyRectSkip || isDirty;
              return (
                <div
                  key={idx}
                  style={{
                    height: '20px',
                    borderRadius: '2px',
                    border: '1px solid var(--border-hairline)',
                    background: mustCompute
                      ? 'var(--accent-heat)'
                      : 'var(--accent-recycle-soft)',
                  }}
                />
              );
            })}
          </div>
        </div>

        <div className="af-metric-grid">
          <div className="af-metric-cell">
            <span className="af-metric-label">Active Pathway Mapping</span>
            <span className="af-metric-value" style={{ fontSize: '0.88rem' }}>
              {selectedPathway.aetherEquivalent}
            </span>
          </div>
          <div className="af-metric-cell">
            <span className="af-metric-label">Frame / App / INP Budget</span>
            <span className="af-metric-value" style={{ fontSize: '0.88rem' }}>
              {WEB_PIPELINE_PATHWAYS.frameBudgetMs}ms / {WEB_PIPELINE_PATHWAYS.appBudgetMs}ms /{' '}
              &lt;={WEB_PIPELINE_PATHWAYS.inpTargetMs}ms
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * Mode 4: 24h Grid-Exergy & Negative-Price Arbitrage Studio
 * ========================================================================== */
function GridArbitrageStudio() {
  const [shiftRatio, setShiftRatio] = useState(0.85);
  const [flexibleShare, setFlexibleShare] = useState(0.6);
  const [selectedHour, setSelectedHour] = useState(12);

  const profile = useMemo(() => get24HourGridProfile(), []);
  const sim = useMemo(
    () => simulateWorkloadShift(shiftRatio, flexibleShare, 1000),
    [shiftRatio, flexibleShare],
  );

  const hourDetail = profile[selectedHour] ?? profile[12];
  const dispatchDetail = sim.hourlyDispatch[selectedHour] ?? sim.hourlyDispatch[12];

  const maxKwh = Math.max(1, ...sim.hourlyDispatch.map((d) => Math.max(d.baselineKwh, d.shiftedKwh)));

  return (
    <div className="af-card">
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.75rem',
          marginBottom: '1rem',
        }}
      >
        <div>
          <h3 style={{ margin: 0, fontSize: '1.08rem' }}>
            24-Hour Grid LMP &amp; Negative-Price Surplus Arbitrage (1,000 kWh/day)
          </h3>
          <p className="af-hint" style={{ margin: '0.2rem 0 0' }}>
            Midday solar curtailment drives LMP negative (-$12 to -$18/MWh at 11:00–14:00). Shift
            flexible AI jobs out of the evening peak ($118/MWh, 465 gCO2/kWh).
          </p>
        </div>
        <span className="af-badge af-badge-harvest">
          Negative-LMP Window: 11:00–14:00
        </span>
      </div>

      {/* Controls */}
      <div className="af-grid-equal-2" style={{ marginBottom: '1rem' }}>
        <div>
          <label htmlFor="grid-shift-ratio" className="af-label">
            Temporal Shift Ratio: <span className="af-mono">{(shiftRatio * 100).toFixed(0)}%</span>
          </label>
          <input
            id="grid-shift-ratio"
            type="range"
            className="af-range"
            min={0}
            max={1}
            step={0.05}
            value={shiftRatio}
            onChange={(e) => setShiftRatio(Number(e.target.value))}
          />
        </div>
        <div>
          <label htmlFor="grid-flex-share" className="af-label">
            Flexible Compute Share:{' '}
            <span className="af-mono">{(flexibleShare * 100).toFixed(0)}%</span>
          </label>
          <input
            id="grid-flex-share"
            type="range"
            className="af-range"
            min={0.1}
            max={0.9}
            step={0.05}
            value={flexibleShare}
            onChange={(e) => setFlexibleShare(Number(e.target.value))}
          />
        </div>
      </div>

      {/* 24-Hour Interactive SVG Chart (Fluid 100% width for 390px mobile + desktop) */}
      <div className="af-panel-inset" style={{ padding: '0.75rem' }}>
        <svg
          viewBox="0 0 640 280"
          width="100%"
          style={{ width: '100%', height: 'auto', display: 'block' }}
          role="img"
          aria-label="24-hour electricity LMP price and shifted compute dispatch chart"
        >
          {/* Negative-LMP Highlight Band (hours 11..14) */}
          <rect
            x={20 + 11 * 25}
            y={18}
            width={4 * 25}
            height={224}
            fill="var(--accent-harvest-soft)"
            stroke="var(--accent-harvest)"
            strokeDasharray="3 3"
          />
          <text
            x={20 + 13 * 25}
            y={34}
            textAnchor="middle"
            fill="var(--accent-harvest)"
            fontSize="11"
            fontWeight="600"
          >
            NEGATIVE LMP (-$18/MWh)
          </text>

          {sim.hourlyDispatch.map((pt, idx) => {
            const x = 22 + idx * 25;
            const barH = (pt.shiftedKwh / maxKwh) * 182;
            const y = 238 - barH;
            const gridHr = profile[idx];
            const isSelected = idx === selectedHour;
            const fill = gridHr.isNegativePrice
              ? 'var(--accent-harvest)'
              : gridHr.lmpUsdPerMwh >= 65
                ? 'var(--accent-heat)'
                : 'var(--accent-exergy)';

            return (
              <g
                key={pt.hour}
                style={{ cursor: 'pointer' }}
                onClick={() => setSelectedHour(idx)}
              >
                <rect
                  x={x}
                  y={y}
                  width="19"
                  height={Math.max(5, barH)}
                  rx="2"
                  fill={fill}
                  opacity={isSelected ? 1 : 0.74}
                  stroke={isSelected ? 'var(--text-primary)' : 'none'}
                  strokeWidth={isSelected ? '1.5' : '0'}
                />
                {idx % 4 === 0 && (
                  <text
                    x={x + 9.5}
                    y={260}
                    textAnchor="middle"
                    fill="var(--text-muted)"
                    fontSize="11"
                  >
                    {pt.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {/* Accessible Hour Selector */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            marginTop: '0.65rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <label htmlFor="grid-hour-select" className="af-label" style={{ margin: 0 }}>
              Inspect Hour
            </label>
            <select
              id="grid-hour-select"
              className="af-select"
              style={{ width: 'auto' }}
              value={selectedHour}
              onChange={(e) => setSelectedHour(Number(e.target.value))}
            >
              {profile.map((h) => (
                <option key={h.hour} value={h.hour}>
                  {h.label} ({h.lmpUsdPerMwh >= 0 ? `$${h.lmpUsdPerMwh}` : `-$${Math.abs(h.lmpUsdPerMwh)}`}/MWh)
                </option>
              ))}
            </select>
          </div>

          <div className="af-mono" style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
            {hourDetail.label}: LMP ${hourDetail.lmpUsdPerMwh}/MWh | Carbon {hourDetail.carbonIntensityGPerKwh} g/kWh |
            Dispatch {dispatchDetail.shiftedKwh.toFixed(1)} kWh | Mode: {hourDetail.recommendedMode}
          </div>
        </div>
      </div>

      {/* Savings Readout */}
      <div className="af-metric-grid" style={{ marginTop: '1rem' }} aria-live="polite">
        <div className="af-metric-cell">
          <span className="af-metric-label">Daily Cost Saved</span>
          <span className="af-metric-value" style={{ color: 'var(--accent-recycle)' }}>
            ${sim.costSavingsUsd.toFixed(2)} ({sim.costSavingsPct.toFixed(1)}%)
          </span>
        </div>
        <div className="af-metric-cell">
          <span className="af-metric-label">Daily CO2 Avoided</span>
          <span className="af-metric-value" style={{ color: 'var(--accent-exergy)' }}>
            {sim.co2SavedKg.toFixed(1)} kg ({sim.co2SavedPct.toFixed(1)}%)
          </span>
        </div>
        <div className="af-metric-cell">
          <span className="af-metric-label">Negative-LMP Harvested</span>
          <span className="af-metric-value" style={{ color: 'var(--accent-harvest)' }}>
            {sim.harvestedExergyKwh.toFixed(1)} kWh
          </span>
        </div>
        <div className="af-metric-cell">
          <span className="af-metric-label">Shifted vs Baseline Cost</span>
          <span className="af-metric-value">
            ${sim.shiftedCostUsd.toFixed(2)} vs ${sim.baselineCostUsd.toFixed(2)}
          </span>
        </div>
      </div>
    </div>
  );
}
