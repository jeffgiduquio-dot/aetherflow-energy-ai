import { useMemo, useState } from 'react';
import { Check, Coins, Copy, Download, GitPullRequest, Layers } from 'lucide-react';
import starterModules from '../data/communityModules.json';
import { PASSIVE_PRICING_TIERS } from '../engine/constants';
import { ExergyGate } from '../engine/exergyGate';
import { calculatePassiveEconomics } from '../engine/gridArbitrage';

interface CommunityModule {
  id: string;
  name: string;
  author: string;
  handle: string;
  category: string;
  targetDomain: string;
  surpriseThreshold: number;
  recycleRatio: number;
  harvestWeight: number;
  estimatedSavingsPct: number;
  description: string;
  license: string;
}

function slugifyId(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `mod-${cleaned || 'custom-exergy'}`;
}

export function CommunityHub() {
  // 1. Enthusiast Module Builder state
  const [name, setName] = useState('Adaptive Frame Entropy Harvester');
  const [author, setAuthor] = useState('Community Researcher');
  const [handle, setHandle] = useState('@open-exergy');
  const [category, setCategory] = useState('Render-Frame Sparsity');
  const [targetDomain, setTargetDomain] = useState('Edge Agents & Browser Inference');
  const [surpriseThreshold, setSurpriseThreshold] = useState(0.24);
  const [recycleRatio, setRecycleRatio] = useState(0.75);
  const [harvestWeight, setHarvestWeight] = useState(0.55);
  const [license, setLicense] = useState('MIT');
  const [description, setDescription] = useState(
    'Routes low-KL state transitions through skew-symmetric momentum recycling while harvesting idle midday grid surplus.',
  );
  const [copiedJson, setCopiedJson] = useState(false);

  // Simulate module's estimatedSavingsPct deterministically via ExergyGate
  const simulatedModule = useMemo<CommunityModule>(() => {
    const gate = new ExergyGate({
      surpriseThreshold,
      recycleGain: Math.min(0.88, recycleRatio),
      harvestGain: Math.min(0.95, harvestWeight),
      idleLeakRatio: 0.03,
    });
    for (let i = 0; i < 60; i++) {
      const surprise = i % 5 === 0 ? 0.95 : 0.05;
      gate.step({ surprise, bits: 1024, ambientFlux: 0.3 });
    }
    const telemetry = gate.getTelemetry();

    return {
      id: slugifyId(name),
      name: name.trim() || 'Custom Exergy Module',
      author: author.trim() || 'Anonymous Contributor',
      handle: handle.trim() || '@contributor',
      category,
      targetDomain: targetDomain.trim() || 'General AI Inference',
      surpriseThreshold: Number(surpriseThreshold.toFixed(2)),
      recycleRatio: Number(recycleRatio.toFixed(2)),
      harvestWeight: Number(harvestWeight.toFixed(2)),
      estimatedSavingsPct: Number(telemetry.savingsPct.toFixed(1)),
      description: description.trim(),
      license,
    };
  }, [
    name,
    author,
    handle,
    category,
    targetDomain,
    surpriseThreshold,
    recycleRatio,
    harvestWeight,
    license,
    description,
  ]);

  const formattedJson = useMemo(() => JSON.stringify(simulatedModule, null, 2), [simulatedModule]);

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(formattedJson);
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      // Ignore if clipboard permission denied
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([formattedJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${simulatedModule.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // 2. Passive Micro-Revenue & Break-Even Calculator state
  const [supporters, setSupporters] = useState(250);
  const [apiMillionCalls, setApiMillionCalls] = useState(400);
  const [manualSales, setManualSales] = useState(35);
  const [hostingCostUsd, setHostingCostUsd] = useState(95);

  const econ = useMemo(
    () =>
      calculatePassiveEconomics({
        supporters,
        apiMillionCalls,
        manualSales,
        hostingCostUsd,
      }),
    [supporters, apiMillionCalls, manualSales, hostingCostUsd],
  );

  const modulesList = starterModules as CommunityModule[];

  return (
    <section id="community-hub" className="af-section" aria-labelledby="community-heading">
      <div className="af-container">
        <div className="af-section-header">
          <div>
            <div className="af-index-tag">
              <GitPullRequest size={13} aria-hidden="true" />
              <span>Open Ecosystem · PR Module Builder &amp; Ultra-Low-Cost Sustainability</span>
            </div>
            <h2 id="community-heading" className="af-section-title">
              Community Modules &amp; Transparent Passive Economics
            </h2>
            <p className="af-section-lead">
              Simulate and export a validated harvesting module matching{' '}
              <code className="af-mono">communityModules.json</code>, or model open-access
              micro-revenue sustainability with zero paywalled science.
            </p>
          </div>
        </div>

        {/* Part A: Module Builder + Existing Registry */}
        <div className="af-grid-equal-2" style={{ marginBottom: '2rem' }}>
          <div className="af-card">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.5rem',
                marginBottom: '1rem',
              }}
            >
              <h3 style={{ margin: 0, fontSize: '1.05rem' }}>
                Enthusiast Exergy Module Builder
              </h3>
              <span className="af-badge af-badge-recycle" aria-live="polite">
                Simulated: {simulatedModule.estimatedSavingsPct}% saved
              </span>
            </div>

            <div style={{ display: 'grid', gap: '0.75rem' }}>
              <div className="af-grid-equal-2">
                <div>
                  <label htmlFor="mod-name" className="af-label">
                    Module Name
                  </label>
                  <input
                    id="mod-name"
                    className="af-input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="mod-category" className="af-label">
                    Category
                  </label>
                  <select
                    id="mod-category"
                    className="af-select"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    <option value="Render-Frame Sparsity">Render-Frame Sparsity</option>
                    <option value="Grid Arbitrage">Grid Arbitrage</option>
                    <option value="Active Inference">Active Inference</option>
                    <option value="Symplectic Memory">Symplectic Memory</option>
                  </select>
                </div>
              </div>

              <div className="af-grid-equal-2">
                <div>
                  <label htmlFor="mod-author" className="af-label">
                    Author
                  </label>
                  <input
                    id="mod-author"
                    className="af-input"
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="mod-handle" className="af-label">
                    GitHub / Social Handle
                  </label>
                  <input
                    id="mod-handle"
                    className="af-input"
                    value={handle}
                    onChange={(e) => setHandle(e.target.value)}
                  />
                </div>
              </div>

              <div className="af-grid-equal-2">
                <div>
                  <label htmlFor="mod-domain" className="af-label">
                    Target Domain
                  </label>
                  <input
                    id="mod-domain"
                    className="af-input"
                    value={targetDomain}
                    onChange={(e) => setTargetDomain(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="mod-license" className="af-label">
                    Open License
                  </label>
                  <select
                    id="mod-license"
                    className="af-select"
                    value={license}
                    onChange={(e) => setLicense(e.target.value)}
                  >
                    <option value="MIT">MIT</option>
                    <option value="Apache-2.0">Apache-2.0</option>
                    <option value="BSD-3-Clause">BSD-3-Clause</option>
                  </select>
                </div>
              </div>

              <div className="af-grid-3">
                <div>
                  <label htmlFor="mod-tau" className="af-label">
                    Threshold tau: <span className="af-mono">{surpriseThreshold.toFixed(2)}</span>
                  </label>
                  <input
                    id="mod-tau"
                    type="range"
                    className="af-range"
                    min={0.08}
                    max={0.6}
                    step={0.01}
                    value={surpriseThreshold}
                    onChange={(e) => setSurpriseThreshold(Number(e.target.value))}
                  />
                </div>
                <div>
                  <label htmlFor="mod-recycle" className="af-label">
                    Recycle Ratio: <span className="af-mono">{recycleRatio.toFixed(2)}</span>
                  </label>
                  <input
                    id="mod-recycle"
                    type="range"
                    className="af-range"
                    min={0.1}
                    max={0.88}
                    step={0.02}
                    value={recycleRatio}
                    onChange={(e) => setRecycleRatio(Number(e.target.value))}
                  />
                </div>
                <div>
                  <label htmlFor="mod-harvest" className="af-label">
                    Harvest Weight: <span className="af-mono">{harvestWeight.toFixed(2)}</span>
                  </label>
                  <input
                    id="mod-harvest"
                    type="range"
                    className="af-range"
                    min={0}
                    max={0.95}
                    step={0.05}
                    value={harvestWeight}
                    onChange={(e) => setHarvestWeight(Number(e.target.value))}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="mod-desc" className="af-label">
                  Strategy Description
                </label>
                <textarea
                  id="mod-desc"
                  className="af-textarea"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
                <button type="button" className="af-btn af-btn-primary" onClick={handleCopyJson}>
                  {copiedJson ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                  <span>{copiedJson ? 'Copied PR JSON' : 'Copy PR JSON'}</span>
                </button>
                <button type="button" className="af-btn" onClick={handleDownloadJson}>
                  <Download size={15} aria-hidden="true" />
                  <span>Download .json</span>
                </button>
              </div>

              <pre className="af-code af-code-wrap" aria-label="Generated GitHub Pull Request JSON">
                <code>{formattedJson}</code>
              </pre>
            </div>
          </div>

          {/* Starter Community Modules List */}
          <div className="af-card">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.45rem',
                marginBottom: '1rem',
              }}
            >
              <Layers size={16} color="var(--accent-exergy)" aria-hidden="true" />
              <h3 style={{ margin: 0, fontSize: '1.05rem' }}>
                Verified Community Registry ({modulesList.length} modules)
              </h3>
            </div>

            <div style={{ display: 'grid', gap: '0.75rem' }}>
              {modulesList.map((mod) => (
                <article key={mod.id} className="af-panel-inset" style={{ padding: '0.85rem' }}>
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      gap: '0.4rem',
                      marginBottom: '0.3rem',
                    }}
                  >
                    <strong style={{ fontSize: '0.94rem' }}>{mod.name}</strong>
                    <span className="af-badge af-badge-recycle">
                      {mod.estimatedSavingsPct}% saved
                    </span>
                  </div>
                  <div className="af-hint" style={{ marginBottom: '0.4rem' }}>
                    {mod.author} ({mod.handle}) · {mod.category} · {mod.license}
                  </div>
                  <p style={{ margin: '0 0 0.5rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                    {mod.description}
                  </p>
                  <div className="af-mono" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    tau={mod.surpriseThreshold} | recycle={mod.recycleRatio} | harvest={mod.harvestWeight}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>

        {/* Part B: Public Open-Access Tiers + Passive Income Calculator */}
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
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <Coins size={17} color="var(--accent-harvest)" aria-hidden="true" />
              <h3 style={{ margin: 0, fontSize: '1.1rem' }}>
                Public Open-Access Tiers &amp; Passive Micro-Revenue Calculator
              </h3>
            </div>
            <span className={`af-badge ${econ.isProfitable ? 'af-badge-recycle' : 'af-badge-heat'}`}>
              {econ.isProfitable ? 'Sustainable Net Positive' : 'Below Hosting Break-Even'}
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
              gap: '0.75rem',
              marginBottom: '1.25rem',
            }}
          >
            <div className="af-panel-inset" style={{ padding: '0.85rem' }}>
              <span className="af-badge af-badge-recycle">Core SDK &amp; Curriculum</span>
              <div className="af-mono" style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: '0.45rem' }}>
                ${PASSIVE_PRICING_TIERS.coreFreeUsd} Free Forever
              </div>
              <p className="af-hint" style={{ margin: '0.3rem 0 0' }}>
                MIT-licensed simulator, TS/Python SDK, all 7 tiers, and interactive lab.
              </p>
            </div>
            <div className="af-panel-inset" style={{ padding: '0.85rem' }}>
              <span className="af-badge af-badge-exergy">Enthusiast Telemetry Pass</span>
              <div className="af-mono" style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: '0.45rem' }}>
                ${PASSIVE_PRICING_TIERS.enthusiastPassMonthlyUsd}/mo
              </div>
              <p className="af-hint" style={{ margin: '0.3rem 0 0' }}>
                Optional supporter tier funding cloud grid feeds and automated research digests.
              </p>
            </div>
            <div className="af-panel-inset" style={{ padding: '0.85rem' }}>
              <span className="af-badge af-badge-harvest">Edge Router API</span>
              <div className="af-mono" style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: '0.45rem' }}>
                ${PASSIVE_PRICING_TIERS.apiPer1kCallsUsd}/1K calls
              </div>
              <p className="af-hint" style={{ margin: '0.3rem 0 0' }}>
                Cloudflare Worker `/v1/route` endpoint ($0.50 per 1M calls).
              </p>
            </div>
            <div className="af-panel-inset" style={{ padding: '0.85rem' }}>
              <span className="af-badge">Field Manual Edition</span>
              <div className="af-mono" style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: '0.45rem' }}>
                ${PASSIVE_PRICING_TIERS.fieldManualUsd} one-time
              </div>
              <p className="af-hint" style={{ margin: '0.3rem 0 0' }}>
                Offline PDF/EPUB synthesis guide with worked derivations and diagrams.
              </p>
            </div>
          </div>

          <div className="af-grid-equal-2" style={{ alignItems: 'center' }}>
            <div className="af-grid-equal-2">
              <div>
                <label htmlFor="econ-supporters" className="af-label">
                  Enthusiast Supporters ({supporters})
                </label>
                <input
                  id="econ-supporters"
                  type="range"
                  className="af-range"
                  min={0}
                  max={2000}
                  step={10}
                  value={supporters}
                  onChange={(e) => setSupporters(Number(e.target.value))}
                />
              </div>
              <div>
                <label htmlFor="econ-api" className="af-label">
                  API Volume ({apiMillionCalls}M calls/mo)
                </label>
                <input
                  id="econ-api"
                  type="range"
                  className="af-range"
                  min={0}
                  max={2500}
                  step={25}
                  value={apiMillionCalls}
                  onChange={(e) => setApiMillionCalls(Number(e.target.value))}
                />
              </div>
              <div>
                <label htmlFor="econ-manuals" className="af-label">
                  Field Manuals Sold ({manualSales}/mo)
                </label>
                <input
                  id="econ-manuals"
                  type="range"
                  className="af-range"
                  min={0}
                  max={250}
                  step={5}
                  value={manualSales}
                  onChange={(e) => setManualSales(Number(e.target.value))}
                />
              </div>
              <div>
                <label htmlFor="econ-hosting" className="af-label">
                  Edge Hosting Cost (${hostingCostUsd}/mo)
                </label>
                <input
                  id="econ-hosting"
                  type="range"
                  className="af-range"
                  min={10}
                  max={500}
                  step={5}
                  value={hostingCostUsd}
                  onChange={(e) => setHostingCostUsd(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="af-metric-grid" aria-live="polite">
              <div className="af-metric-cell">
                <span className="af-metric-label">Gross Monthly Revenue</span>
                <span className="af-metric-value">
                  ${econ.grossMonthlyRevenueUsd.toFixed(2)}
                </span>
              </div>
              <div className="af-metric-cell">
                <span className="af-metric-label">Net Monthly Surplus</span>
                <span
                  className="af-metric-value"
                  style={{
                    color: econ.isProfitable ? 'var(--accent-recycle)' : 'var(--accent-heat)',
                  }}
                >
                  ${econ.netMonthlyProfitUsd.toFixed(2)}
                </span>
              </div>
              <div className="af-metric-cell">
                <span className="af-metric-label">Break-Even Supporters</span>
                <span className="af-metric-value">{econ.breakEvenSupporters}</span>
              </div>
              <div className="af-metric-cell">
                <span className="af-metric-label">Break-Even API Calls</span>
                <span className="af-metric-value">{econ.breakEvenApiMillionCalls}M</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
