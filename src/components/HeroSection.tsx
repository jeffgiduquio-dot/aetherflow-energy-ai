import { ArrowDownRight, FileText, Flame, Leaf, RefreshCw, Sliders } from 'lucide-react';
import {
  BASELINE_JOULES_PER_BIT,
  LANDAUER_JOULES_PER_BIT,
  ThermostatMode,
} from '../engine/constants';
import { ExergyTelemetry, ThermostatAutoParameters } from '../engine/exergyGate';

export interface SharedThermostatSnapshot {
  telemetry: ExergyTelemetry;
  params: ThermostatAutoParameters;
  harvestPct: number;
  recyclePct: number;
  spendPct: number;
  jPerBit: number;
}

export interface HeroSectionProps {
  mode: ThermostatMode;
  onModeChange: (mode: ThermostatMode) => void;
  surpriseLevel: number;
  onSurpriseChange: (value: number) => void;
  ambientFlux: number;
  onAmbientFluxChange: (value: number) => void;
  snapshot: SharedThermostatSnapshot;
}

const MODE_DESCRIPTIONS: Record<ThermostatMode, { title: string; summary: string }> = {
  harvest: {
    title: 'Harvest',
    summary: 'High surprise gate (tau=0.38) + peak solar/negative-LMP exergy intake.',
  },
  balanced: {
    title: 'Balanced',
    summary: 'PI-Lyapunov auto-tuning across 16.6ms frames with >= 65% savings.',
  },
  surge: {
    title: 'Surge',
    summary: 'Low surprise threshold (tau=0.14) for sudden bursts while still recycling J.',
  },
};

export function HeroSection({
  mode,
  onModeChange,
  surpriseLevel,
  onSurpriseChange,
  ambientFlux,
  onAmbientFluxChange,
  snapshot,
}: HeroSectionProps) {
  return (
    <section id="top" className="af-section" aria-labelledby="hero-heading">
      <div className="af-container">
        <div className="af-grid-2" style={{ alignItems: 'start' }}>
          <div>
            <div className="af-index-tag">
              <span>Render-Frame Exergy Architecture · 300 K Reference</span>
            </div>
            <h1 id="hero-heading" className="af-hero-title">
              Compute on what surprises the world. Recycle the rest.
            </h1>
            <p className="af-section-lead">
              Standard AI treats every token and activation as irreversible erasure, burning
              billions of times the Landauer bound ({LANDAUER_JOULES_PER_BIT.toExponential(2)} J/bit).
              AetherFlow applies browser compositor architecture and Port-Hamiltonian physics
              behind a single self-tuning <code className="af-mono">ExergyThermostat</code> dial.
            </p>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '0.75rem',
                marginTop: '1.5rem',
              }}
            >
              <a href="#web-anatomy-lab" className="af-btn af-btn-primary">
                <span>Open Web-Anatomy Lab</span>
                <ArrowDownRight size={16} aria-hidden="true" />
              </a>
              <a href="./llms.txt" className="af-btn">
                <FileText size={15} aria-hidden="true" />
                <span>Read llms.txt Spec</span>
              </a>
            </div>

            {/* Interactive 3-Term Conservation Bar */}
            <div className="af-card" style={{ marginTop: '1.75rem' }}>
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
                <span className="af-mono" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                  3-Term Frame Conservation Bar
                </span>
                <span className="af-mono" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  dE_sys/dt = Harvest + Recycle − Spend(Surprise)
                </span>
              </div>

              <div
                className="af-conservation-bar"
                role="img"
                aria-label={`Conservation split: ${snapshot.harvestPct.toFixed(0)}% Harvest, ${snapshot.recyclePct.toFixed(0)}% Recycle, ${snapshot.spendPct.toFixed(0)}% Spend on Surprise`}
              >
                <div
                  style={{
                    width: `${snapshot.harvestPct}%`,
                    background: 'var(--accent-harvest)',
                  }}
                />
                <div
                  style={{
                    width: `${snapshot.recyclePct}%`,
                    background: 'var(--accent-recycle)',
                  }}
                />
                <div
                  style={{
                    width: `${snapshot.spendPct}%`,
                    background: 'var(--accent-heat)',
                  }}
                />
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '0.75rem 1.25rem',
                  marginTop: '0.75rem',
                  fontSize: '0.8rem',
                }}
              >
                <span className="af-badge af-badge-harvest">
                  <Leaf size={12} aria-hidden="true" />
                  Harvest: {snapshot.harvestPct.toFixed(1)}%
                </span>
                <span className="af-badge af-badge-recycle">
                  <RefreshCw size={12} aria-hidden="true" />
                  Recycle (J): {snapshot.recyclePct.toFixed(1)}%
                </span>
                <span className="af-badge af-badge-heat">
                  <Flame size={12} aria-hidden="true" />
                  Spend on Surprise (R): {snapshot.spendPct.toFixed(1)}%
                </span>
              </div>

              <div className="af-grid-equal-2" style={{ marginTop: '1rem' }}>
                <div>
                  <label htmlFor="hero-surprise-slider" className="af-label">
                    Stream Surprise S:{' '}
                    <span className="af-mono">{surpriseLevel.toFixed(2)} nats</span>
                  </label>
                  <input
                    id="hero-surprise-slider"
                    type="range"
                    className="af-range"
                    min={0.02}
                    max={0.95}
                    step={0.01}
                    value={surpriseLevel}
                    onChange={(e) => onSurpriseChange(Number(e.target.value))}
                  />
                </div>
                <div>
                  <label htmlFor="hero-flux-slider" className="af-label">
                    Ambient / Surplus Flux Phi:{' '}
                    <span className="af-mono">{(ambientFlux * 100).toFixed(0)}%</span>
                  </label>
                  <input
                    id="hero-flux-slider"
                    type="range"
                    className="af-range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={ambientFlux}
                    onChange={(e) => onAmbientFluxChange(Number(e.target.value))}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Instant 1-Dial ExergyThermostat Instrument */}
          <aside className="af-card" aria-label="1-Dial ExergyThermostat control panel">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.5rem',
                marginBottom: '0.85rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <Sliders size={16} color="var(--accent-exergy)" aria-hidden="true" />
                <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 600 }}>
                  1-Dial ExergyThermostat
                </h2>
              </div>
              <span className="af-badge af-badge-exergy">12 knobs -&gt; 1 dial</span>
            </div>

            <p className="af-hint" style={{ marginTop: 0 }}>
              Select one operating regime; internal PI-Lyapunov feedback tunes{' '}
              <code className="af-mono">tau</code>, <code className="af-mono">J</code>, and{' '}
              <code className="af-mono">Phi</code> automatically.
            </p>

            <div className="af-tablist" role="group" aria-label="ExergyThermostat Mode">
              {(['harvest', 'balanced', 'surge'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  className="af-tab"
                  aria-pressed={mode === m}
                  onClick={() => onModeChange(m)}
                  style={{ flex: '1 1 0', justifyContent: 'center' }}
                >
                  <span>{MODE_DESCRIPTIONS[m].title}</span>
                </button>
              ))}
            </div>

            <p
              style={{
                marginTop: '0.8rem',
                marginBottom: '1rem',
                fontSize: '0.85rem',
                color: 'var(--text-secondary)',
              }}
              aria-live="polite"
            >
              {MODE_DESCRIPTIONS[mode].summary}
            </p>

            <div className="af-metric-grid" aria-live="polite">
              <div className="af-metric-cell">
                <span className="af-metric-label">Energy Saved vs Dense AI</span>
                <span
                  className="af-metric-value"
                  style={{ color: 'var(--accent-recycle)' }}
                >
                  {snapshot.telemetry.savingsPct.toFixed(1)}%
                </span>
              </div>
              <div className="af-metric-cell">
                <span className="af-metric-label">Net J / Useful Bit</span>
                <span
                  className="af-metric-value"
                  style={{ color: 'var(--accent-exergy)' }}
                >
                  {snapshot.jPerBit.toExponential(2)}
                </span>
              </div>
              <div className="af-metric-cell">
                <span className="af-metric-label">Dense Baseline J/bit</span>
                <span className="af-metric-value">
                  {BASELINE_JOULES_PER_BIT.toExponential(1)}
                </span>
              </div>
              <div className="af-metric-cell">
                <span className="af-metric-label">Auto-Tuned Tau / J</span>
                <span className="af-metric-value">
                  {snapshot.params.surpriseThreshold.toFixed(2)} /{' '}
                  {snapshot.params.recycleGain.toFixed(2)}
                </span>
              </div>
            </div>

            <hr className="af-divider" />

            <pre className="af-code af-code-wrap" aria-label="3-line ExergyThermostat code snippet">
              <code>{`import { createExergyGate } from './engine/exergyGate';
const gate = createExergyGate({ mode: '${mode}' });
const frame = gate.step({ surprise: ${surpriseLevel.toFixed(2)}, bits: 1024, ambientFlux: ${ambientFlux.toFixed(2)} });`}</code>
            </pre>
          </aside>
        </div>
      </div>
    </section>
  );
}
