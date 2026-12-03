import { useState } from 'react';
import { Cpu, KeyRound, Send, Sparkles } from 'lucide-react';
import { CURRICULUM_TIERS } from '../data/curriculum';
import { RESEARCH_ATLAS } from '../data/researchAtlas';
import {
  BASELINE_JOULES_PER_BIT,
  CMOS_ENERGY_JOULES,
  DEFAULT_TEMP_K,
  LANDAUER_JOULES_PER_BIT,
  PASSIVE_PRICING_TIERS,
  landauerBound,
} from '../engine/constants';
import { createExergyGate } from '../engine/exergyGate';
import { calculatePassiveEconomics, simulateWorkloadShift } from '../engine/gridArbitrage';
import { simulateTrajectory } from '../engine/hamiltonian';

interface OracleCitation {
  title: string;
  url: string;
}

interface OracleAnswer {
  mode: 'deterministic-symbolic' | 'live-gemini';
  summary: string;
  computedMetrics: { label: string; value: string }[];
  citations: OracleCitation[];
  errorNote?: string;
}

const PRESET_QUESTIONS = [
  'How does AetherFlow reduce Landauer dissipation using browser render-pipeline analogies?',
  'What is the Landauer limit at 300 K and how does AetherFlow compare to dense AI?',
  'How does Port-Hamiltonian Störmer-Verlet recycling avoid energy drift?',
  'How much cost and CO2 does negative-LMP midday shifting save?',
  'Show me the 3-line ExergyThermostat SDK and passive sustainability math.',
] as const;

interface TopicSynthesisModule {
  summaryPart: string;
  metrics: { label: string; value: string }[];
  citations: OracleCitation[];
}

function solveDeterministicPhysics(question: string): OracleAnswer {
  const q = question.toLowerCase();

  const tempMatch = q.match(/(\d+(?:\.\d+)?)\s*k\b/);
  const tempK = tempMatch ? Math.max(1, Number(tempMatch[1])) : DEFAULT_TEMP_K;
  const boundAtT = landauerBound(tempK);

  const matchedModules: TopicSynthesisModule[] = [];

  if (
    q.includes('landauer') ||
    q.includes('300') ||
    q.includes('j/bit') ||
    q.includes('dissipat') ||
    q.includes('erasure') ||
    q.includes('dense')
  ) {
    const gate = createExergyGate({ mode: 'balanced' });
    for (let i = 0; i < 100; i++) {
      gate.step({ surprise: i % 5 === 0 ? 1.1 : 0.04, bits: 1024, ambientFlux: 0.25 });
    }
    const tel = gate.getTelemetry();
    const netJPerBit = tel.netEnergyJoules / tel.usefulBits;
    const baselineRatio = BASELINE_JOULES_PER_BIT / LANDAUER_JOULES_PER_BIT;

    matchedModules.push({
      summaryPart: `Landauer Bound & Dissipation Floor (T = ${tempK} K): k_B * T * ln(2) = ${boundAtT.toExponential(4)} J/bit. Dense AI silicon burns ~${BASELINE_JOULES_PER_BIT.toExponential(1)} J/bit (${baselineRatio.toExponential(2)}x Landauer) by erasing activations each step. AetherFlow cuts net energy by ${tel.savingsPct.toFixed(1)}% (${netJPerBit.toExponential(2)} J/bit) by gating dissipation strictly on surprise.`,
      metrics: [
        { label: `Landauer Bound (${tempK} K)`, value: `${boundAtT.toExponential(4)} J/bit` },
        { label: 'Dense Baseline J/bit', value: `${BASELINE_JOULES_PER_BIT.toExponential(2)} J/bit` },
        { label: 'AetherFlow Balanced J/bit', value: `${netJPerBit.toExponential(2)} J/bit` },
        { label: 'Simulated Savings', value: `${tel.savingsPct.toFixed(1)}%` },
      ],
      citations: [
        { title: 'Landauer (1961) — Irreversibility and Heat Generation', url: 'https://doi.org/10.1147/rd.53.0183' },
        { title: 'Horowitz (2014) — Computing’s Energy Problem', url: 'https://doi.org/10.1109/ISSCC.2014.6757323' },
      ],
    });
  }

  if (
    q.includes('browser') ||
    q.includes('web') ||
    q.includes('compositor') ||
    q.includes('dom') ||
    q.includes('reflow') ||
    q.includes('render') ||
    q.includes('pipeline') ||
    q.includes('analog')
  ) {
    matchedModules.push({
      summaryPart:
        'Browser Render-Pipeline Correspondence: DOM Reactive Diffing maps to Surprise-Gated Bit Allocation (skipping unchanged context), CSS Containment (`contain: layout paint style`) maps to Friston Markov Blankets, Layout Reflow Avoidance maps to keeping hot state in on-chip SRAM (5 pJ) instead of spilling to DRAM (640 pJ, 128x higher), and Compositor-Only updates (`JS -> Style -> Composite`) mirror lossless symplectic J-channel rotation within a 16.66 ms frame budget (10 ms app budget, INP <= 200 ms).',
      metrics: [
        { label: '60Hz Frame Budget', value: '16.66 ms (10 ms app)' },
        { label: 'SRAM vs DRAM Read', value: '5 pJ vs 640 pJ (128x)' },
        { label: 'INT8 MAC Reference', value: '0.2 pJ (45nm CMOS)' },
        { label: 'Compositor Repaint Cost', value: '0 layout / 0 paint' },
      ],
      citations: [
        { title: 'web.dev — Rendering Performance & Critical Path', url: 'https://web.dev/articles/rendering-performance' },
        { title: 'web.dev — Compositor-Only Properties', url: 'https://web.dev/articles/stick-to-compositor-only-properties-and-manage-layer-count' },
        { title: 'MDN — CSS Containment', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_containment' },
      ],
    });
  }

  if (
    q.includes('hamilton') ||
    q.includes('verlet') ||
    q.includes('symplectic') ||
    q.includes('drift') ||
    q.includes('recycl')
  ) {
    const sim = simulateTrajectory({ q: 1.25, p: 0.75 }, 500, {
      dt: 0.02,
      damping: 0,
      uExergy: 0,
    });
    matchedModules.push({
      summaryPart:
        'Port-Hamiltonian Symplectic Recycling: State evolution obeys dz/dt = (J - R) * gradH(z) + G * u_exergy. The skew-symmetric matrix J (J^T = -J) rotates momentum losslessly via Störmer-Verlet integration, keeping 500-step relative drift below 1e-3 when R = 0 while gating dissipation R(S) strictly on surprise.',
      metrics: [
        { label: '500-Step Relative Drift', value: sim.relativeEnergyDrift.toExponential(2) },
        { label: 'Initial / Final H(q,p)', value: `${sim.initialEnergy.toFixed(4)} / ${sim.finalEnergy.toFixed(4)}` },
        { label: 'CMOS DRAM / MAC Ratio', value: `${CMOS_ENERGY_JOULES.DRAM_READ_32B / CMOS_ENERGY_JOULES.INT8_MAC}x` },
      ],
      citations: [
        { title: 'Desai et al. (2021) — Port-Hamiltonian Neural Networks', url: 'https://arxiv.org/abs/2107.08024' },
        { title: 'van der Schaft & Jeltsema (2014) — Port-Hamiltonian Systems Theory', url: 'https://doi.org/10.1561/2600000002' },
        { title: 'Bennett (1973) — Logical Reversibility of Computation', url: 'https://doi.org/10.1147/rd.176.0525' },
      ],
    });
  }

  if (q.includes('grid') || q.includes('lmp') || q.includes('co2') || q.includes('solar') || q.includes('arbitrage')) {
    const shifted = simulateWorkloadShift(1.0, 0.6, 1000);
    matchedModules.push({
      summaryPart:
        'Grid-Interactive Negative-LMP Arbitrage: Midday solar curtailment drives CAISO-style Locational Marginal Prices negative (-$12 to -$18/MWh at 11:00–14:00) with ~65–82 gCO2/kWh. Shifting 60% flexible compute out of evening peaks ($118/MWh, 465 gCO2/kWh) harvests surplus renewable exergy.',
      metrics: [
        { label: 'Daily Cost Saved (1 MWh)', value: `$${shifted.costSavingsUsd.toFixed(2)} (${shifted.costSavingsPct.toFixed(1)}%)` },
        { label: 'Daily CO2 Avoided', value: `${shifted.co2SavedKg.toFixed(1)} kg (${shifted.co2SavedPct.toFixed(1)}%)` },
        { label: 'Negative-LMP Harvested', value: `${shifted.harvestedExergyKwh.toFixed(1)} kWh` },
      ],
      citations: [
        { title: 'Radovanovic et al. (2021) — Carbon-Aware Computing for Datacenters', url: 'https://arxiv.org/abs/2106.11750' },
        { title: 'Green Software Foundation — Carbon-Aware SDK', url: 'https://github.com/Green-Software-Foundation/carbon-aware-sdk' },
      ],
    });
  }

  if (q.includes('eqprop') || q.includes('equilibrium') || q.includes('langevin') || q.includes('fep') || q.includes('free energy')) {
    matchedModules.push({
      summaryPart:
        'Equilibrium Propagation & Active Inference: Scellier & Bengio (2017) replace global backpropagation activation tapes with local relaxation between free and nudged equilibria. Combined with Friston’s Free Energy Principle and Normal Computing’s Langevin Thermodynamic Linear Algebra, thermal noise acts as compute inside Markov blankets.',
      metrics: [
        { label: 'Thermal Scale k_B*T', value: `${(1.380649e-23 * tempK).toExponential(3)} J` },
        { label: 'Surprise Gating Rule', value: 'R(S) active iff S > tau' },
      ],
      citations: [
        { title: 'Scellier & Bengio (2017) — Equilibrium Propagation', url: 'https://arxiv.org/abs/1602.05179' },
        { title: 'Normal Computing (2023) — Thermodynamic Linear Algebra', url: 'https://arxiv.org/abs/2308.05660' },
        { title: 'Friston (2010) — The Free-Energy Principle', url: 'https://doi.org/10.1038/nrn2787' },
        { title: 'infer-actively/pymdp — Active Inference MDP Library', url: 'https://github.com/infer-actively/pymdp' },
      ],
    });
  }

  if (q.includes('sdk') || q.includes('code') || q.includes('passive') || q.includes('price') || q.includes('revenue') || q.includes('dial') || q.includes('thermostat')) {
    const gate = createExergyGate({ mode: 'balanced' });
    for (let i = 0; i < 60; i++) {
      gate.step({ surprise: i % 5 === 0 ? 1.05 : 0.04, bits: 1024, ambientFlux: 0.25 });
    }
    const tel = gate.getTelemetry();
    const econ = calculatePassiveEconomics({
      supporters: 200,
      apiMillionCalls: 400,
      manualSales: 30,
      hostingCostUsd: 120,
    });
    matchedModules.push({
      summaryPart:
        '1-Dial ExergyThermostat & Open Economics: Iteration 2 collapses 12 manual physics parameters into `createExergyGate({ mode: "balanced" })`, achieving >= 65% savings automatically. Core SDK & curriculum remain $0 MIT free forever, supported by $1.99/mo Enthusiast Pass, $0.0005/1K Edge API calls, and a $9 Field Manual.',
      metrics: [
        { label: 'Balanced Mode Savings', value: `${tel.savingsPct.toFixed(1)}% vs Dense AI` },
        { label: 'Core SDK Price', value: `$${PASSIVE_PRICING_TIERS.coreFreeUsd} MIT Free Forever` },
        { label: 'Sample Net Profit (200 pass)', value: `$${econ.netMonthlyProfitUsd.toFixed(2)}/mo` },
        { label: 'Break-Even Supporters', value: `${econ.breakEvenSupporters} @ $1.99/mo` },
      ],
      citations: [
        { title: 'Curriculum Tier 7 — 1-Dial ExergyThermostat Synthesis', url: '#curriculum-atlas' },
        { title: 'Hugging Face AI Energy Score Leaderboard', url: 'https://huggingface.co/spaces/AIEnergyScore/AI-Energy-Score' },
      ],
    });
  }

  // Fallback if no keywords matched
  if (matchedModules.length === 0) {
    const gate = createExergyGate({ mode: 'balanced' });
    for (let i = 0; i < 100; i++) {
      gate.step({ surprise: i % 5 === 0 ? 1.1 : 0.04, bits: 1024, ambientFlux: 0.25 });
    }
    const tel = gate.getTelemetry();
    const netJPerBit = tel.netEnergyJoules / tel.usefulBits;
    matchedModules.push({
      summaryPart: `At T = ${tempK} K, Landauer's erasure floor is k_B * T * ln(2) = ${boundAtT.toExponential(4)} J/bit, whereas naive dense AI burns ~${BASELINE_JOULES_PER_BIT.toExponential(1)} J/bit. AetherFlow's 1-dial ExergyThermostat cuts net energy by ${tel.savingsPct.toFixed(1)}% (${netJPerBit.toExponential(2)} J/bit) via surprise gating, symplectic J recycling, and negative-LMP harvesting.`,
      metrics: [
        { label: `Landauer Bound (${tempK} K)`, value: `${boundAtT.toExponential(4)} J/bit` },
        { label: 'Dense Baseline J/bit', value: `${BASELINE_JOULES_PER_BIT.toExponential(2)} J/bit` },
        { label: 'AetherFlow Balanced J/bit', value: `${netJPerBit.toExponential(2)} J/bit` },
        { label: 'Simulated Savings', value: `${tel.savingsPct.toFixed(1)}%` },
      ],
      citations: [
        { title: 'Landauer (1961) — Irreversibility and Heat Generation', url: 'https://doi.org/10.1147/rd.53.0183' },
        { title: 'Feynman Lectures on Computation (1996)', url: 'https://archive.org/details/feynmanlectureso0000feyn' },
      ],
    });
  }

  // Deduplicate metrics & citations across all matched topic modules
  const metricsMap = new Map<string, { label: string; value: string }>();
  const citationsMap = new Map<string, OracleCitation>();
  for (const mod of matchedModules) {
    for (const m of mod.metrics) {
      if (!metricsMap.has(m.label)) metricsMap.set(m.label, m);
    }
    for (const c of mod.citations) {
      if (!citationsMap.has(c.url)) citationsMap.set(c.url, c);
    }
  }

  return {
    mode: 'deterministic-symbolic',
    summary: matchedModules.map((m) => m.summaryPart).join('\n\n'),
    computedMetrics: Array.from(metricsMap.values()).slice(0, 6),
    citations: Array.from(citationsMap.values()),
  };
}

export function AskGeminiOracle() {
  const [question, setQuestion] = useState<string>(PRESET_QUESTIONS[0]);
  const [apiKey, setApiKey] = useState(''); // Strictly session-only React state — never persisted
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [answer, setAnswer] = useState<OracleAnswer>(() =>
    solveDeterministicPhysics(PRESET_QUESTIONS[0]),
  );

  const runQuery = async (targetQuestion: string, forceLocal = false) => {
    const trimmed = targetQuestion.trim();
    if (!trimmed) return;

    const deterministic = solveDeterministicPhysics(trimmed);
    const trimmedKey = apiKey.trim();

    if (forceLocal || !trimmedKey) {
      setAnswer(deterministic);
      return;
    }

    setIsLoading(true);
    try {
      const groundingContext = [
        `Landauer 300K: ${LANDAUER_JOULES_PER_BIT.toExponential(4)} J/bit.`,
        `Baseline Dense AI: ${BASELINE_JOULES_PER_BIT.toExponential(2)} J/bit.`,
        `Curriculum Tiers: ${CURRICULUM_TIERS.map((t) => `T${t.tierNumber}:${t.title}`).join('; ')}.`,
        `Verified Research: ${RESEARCH_ATLAS.slice(0, 8).map((r) => `${r.title} (${r.url})`).join('; ')}.`,
      ].join('\n');

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(trimmedKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: `You are the AetherFlow Thermodynamic AI & Web-Architecture Oracle. Answer concisely with real physical quantities and citations from the context below.\n\nContext:\n${groundingContext}\n\nQuestion: ${trimmed}`,
                  },
                ],
              },
            ],
          }),
        },
      );

      if (!response.ok) {
        throw new Error(`Gemini API returned HTTP ${response.status}`);
      }

      const payload = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = payload.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (!text) {
        throw new Error('Gemini API returned an empty candidate response');
      }

      setAnswer({
        mode: 'live-gemini',
        summary: text,
        computedMetrics: deterministic.computedMetrics,
        citations: deterministic.citations,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network or key error';
      setAnswer({
        ...deterministic,
        errorNote: `Live Gemini call fell back to deterministic local physics solver (${msg}).`,
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section id="ask-gemini-oracle" className="af-section" aria-labelledby="oracle-heading">
      <div className="af-container">
        <div className="af-section-header">
          <div>
            <div className="af-index-tag">
              <Sparkles size={13} aria-hidden="true" />
              <span>Zero-Config Physics Solver + Optional Live Gemini 2.5 Flash</span>
            </div>
            <h2 id="oracle-heading" className="af-section-title">
              Ask Gemini &amp; Physics Symbolic Oracle
            </h2>
            <p className="af-section-lead">
              Runs immediately at zero API cost using AetherFlow&apos;s multi-topic physics
              and citation synthesizer—or connect your own session-only Gemini key in memory.
            </p>
          </div>

          <button
            type="button"
            className="af-btn af-btn-sm"
            onClick={() => setShowKeyInput((prev) => !prev)}
            aria-expanded={showKeyInput}
          >
            <KeyRound size={14} aria-hidden="true" />
            <span>
              {apiKey.trim()
                ? 'Live Gemini Key Connected (RAM only)'
                : 'Connect Live Gemini API Key'}
            </span>
          </button>
        </div>

        {showKeyInput && (
          <div className="af-card" style={{ marginBottom: '1.25rem' }}>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '0.75rem',
                alignItems: 'flex-end',
              }}
            >
              <div style={{ flex: '1 1 280px' }}>
                <label htmlFor="gemini-session-key" className="af-label">
                  Session-Only Gemini API Key (never stored to disk or localStorage)
                </label>
                <input
                  id="gemini-session-key"
                  type="password"
                  autoComplete="off"
                  className="af-input"
                  placeholder="AIza..."
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                />
              </div>
              {apiKey && (
                <button
                  type="button"
                  className="af-btn af-btn-sm"
                  onClick={() => setApiKey('')}
                >
                  Clear Key
                </button>
              )}
            </div>
          </div>
        )}

        <div className="af-card">
          {/* 1-Click Presets */}
          <div style={{ marginBottom: '1rem' }}>
            <span className="af-label">1-Click Research &amp; Physics Presets</span>
            <div className="af-pill-row">
              {PRESET_QUESTIONS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className="af-btn af-btn-sm"
                  onClick={() => {
                    setQuestion(preset);
                    void runQuery(preset);
                  }}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runQuery(question);
            }}
            style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', marginBottom: '1.25rem' }}
          >
            <label htmlFor="oracle-question-input" className="sr-only">
              Ask a thermodynamic AI, physics, or web-architecture question
            </label>
            <input
              id="oracle-question-input"
              type="text"
              className="af-input"
              style={{ flex: '1 1 280px' }}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about Landauer 350 K, Störmer-Verlet drift, EqProp, or grid LMP..."
            />
            <button
              type="submit"
              className="af-btn af-btn-primary"
              disabled={isLoading}
            >
              <Send size={15} aria-hidden="true" />
              <span>{isLoading ? 'Querying Gemini...' : apiKey.trim() ? 'Ask Gemini' : 'Solve Locally'}</span>
            </button>
          </form>

          {/* Answer Panel */}
          <div className="af-panel-inset" style={{ padding: '1rem' }} aria-live="polite">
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
              <span className="af-badge af-badge-exergy">
                <Cpu size={12} aria-hidden="true" />
                {answer.mode === 'live-gemini'
                  ? 'Live Gemini 2.5 Flash + Symbolic Grounding'
                  : 'Deterministic Physics & Citation Solver (0 Cloud Tokens)'}
              </span>
              {answer.errorNote && (
                <span className="af-badge af-badge-harvest">{answer.errorNote}</span>
              )}
            </div>

            <p
              style={{
                margin: '0 0 1rem',
                color: 'var(--text-primary)',
                whiteSpace: 'pre-line',
                maxWidth: '75ch',
              }}
            >
              {answer.summary}
            </p>

            <div className="af-metric-grid" style={{ marginBottom: '1rem' }}>
              {answer.computedMetrics.map((m) => (
                <div key={m.label} className="af-metric-cell">
                  <span className="af-metric-label">{m.label}</span>
                  <span className="af-metric-value">{m.value}</span>
                </div>
              ))}
            </div>

            <div>
              <span className="af-label">Verified Citations</span>
              <ul
                style={{
                  margin: 0,
                  paddingLeft: '1.1rem',
                  display: 'grid',
                  gap: '0.25rem',
                  fontSize: '0.84rem',
                }}
              >
                {answer.citations.map((c) => (
                  <li key={c.url}>
                    <a
                      href={c.url}
                      target={c.url.startsWith('#') ? undefined : '_blank'}
                      rel={c.url.startsWith('#') ? undefined : 'noopener noreferrer'}
                      style={{ color: 'var(--accent-exergy)' }}
                    >
                      {c.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
