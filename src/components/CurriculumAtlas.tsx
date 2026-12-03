import { useMemo, useState } from 'react';
import { BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Circle, Copy } from 'lucide-react';
import { CURRICULUM_TIERS, CurriculumTier } from '../data/curriculum';

type DepthMode = 'intuition' | 'equations' | 'code';
type CodeLang = 'ts' | 'py';

export function CurriculumAtlas() {
  const [selectedDomain, setSelectedDomain] = useState<string>('all');
  const [depth, setDepth] = useState<DepthMode>('intuition');
  const [codeLang, setCodeLang] = useState<CodeLang>('ts');
  const [masteredIds, setMasteredIds] = useState<string[]>(['tier-1-silicon-cmos']);
  const [expandedTierIds, setExpandedTierIds] = useState<string[]>(['tier-1-silicon-cmos']);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const domains = useMemo(() => {
    const uniq = Array.from(new Set(CURRICULUM_TIERS.map((t) => t.domain)));
    return ['all', ...uniq];
  }, []);

  const filteredTiers = useMemo(() => {
    if (selectedDomain === 'all') return CURRICULUM_TIERS;
    return CURRICULUM_TIERS.filter((t) => t.domain === selectedDomain);
  }, [selectedDomain]);

  const toggleMastered = (id: string) => {
    setMasteredIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleExpanded = (id: string) => {
    setExpandedTierIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const allExpanded =
    filteredTiers.length > 0 && filteredTiers.every((t) => expandedTierIds.includes(t.id));

  const toggleAllExpanded = () => {
    if (allExpanded) {
      setExpandedTierIds([]);
    } else {
      setExpandedTierIds(filteredTiers.map((t) => t.id));
    }
  };

  const handleCopyCode = async (tier: CurriculumTier) => {
    const text = codeLang === 'ts' ? tier.tsCode : tier.pyCode;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(tier.id);
      window.setTimeout(() => setCopiedId((cur) => (cur === tier.id ? null : cur)), 1800);
    } catch {
      // Clipboard fallback ignored silently if blocked in headless sandbox
    }
  };

  const masteryPct = Math.round((masteredIds.length / CURRICULUM_TIERS.length) * 100);

  return (
    <section id="curriculum-atlas" className="af-section" aria-labelledby="curriculum-heading">
      <div className="af-container">
        <div className="af-section-header">
          <div>
            <div className="af-index-tag">
              <BookOpen size={13} aria-hidden="true" />
              <span>7-Tier Mastery Atlas · Silicon to Render-Frame Exergy</span>
            </div>
            <h2 id="curriculum-heading" className="af-section-title">
              From 0.2 pJ CMOS Gates to 1-Dial Exergy Control
            </h2>
            <p className="af-section-lead">
              Tier 1 opens by default; expand any subsequent tier to inspect its intuition,
              exact thermodynamic equations, and TypeScript or Python implementation.
            </p>
          </div>

          <div className="af-card" style={{ minWidth: '240px', padding: '0.85rem 1rem' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '0.8125rem',
                marginBottom: '0.4rem',
              }}
            >
              <span>Mastery Progress</span>
              <span className="af-mono">
                {masteredIds.length}/{CURRICULUM_TIERS.length} ({masteryPct}%)
              </span>
            </div>
            <div
              className="af-bar-track"
              role="progressbar"
              aria-valuenow={masteryPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Curriculum tier mastery progress"
            >
              <div
                className="af-bar-fill"
                style={{ width: `${masteryPct}%`, background: 'var(--accent-recycle)' }}
              />
            </div>
          </div>
        </div>

        {/* Controls Bar */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.85rem',
            marginBottom: '1.5rem',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
            <label htmlFor="curriculum-domain-filter" className="af-label" style={{ margin: 0 }}>
              Domain
            </label>
            <select
              id="curriculum-domain-filter"
              className="af-select"
              style={{ width: 'auto', minWidth: '210px' }}
              value={selectedDomain}
              onChange={(e) => setSelectedDomain(e.target.value)}
            >
              {domains.map((d) => (
                <option key={d} value={d}>
                  {d === 'all' ? 'All 7 Curriculum Tiers' : d}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="af-btn af-btn-sm"
              onClick={toggleAllExpanded}
            >
              {allExpanded ? 'Collapse All Tiers' : 'Expand All 7 Tiers'}
            </button>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', alignItems: 'center' }}>
            <div className="af-tablist" role="group" aria-label="Curriculum depth view">
              {(['intuition', 'equations', 'code'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className="af-tab"
                  aria-pressed={depth === mode}
                  onClick={() => setDepth(mode)}
                >
                  {mode === 'intuition'
                    ? 'Intuition'
                    : mode === 'equations'
                      ? 'Equations'
                      : 'Code'}
                </button>
              ))}
            </div>

            {depth === 'code' && (
              <div className="af-tablist" role="group" aria-label="Code snippet language">
                <button
                  type="button"
                  className="af-tab"
                  aria-pressed={codeLang === 'ts'}
                  onClick={() => setCodeLang('ts')}
                >
                  TypeScript
                </button>
                <button
                  type="button"
                  className="af-tab"
                  aria-pressed={codeLang === 'py'}
                  onClick={() => setCodeLang('py')}
                >
                  Python
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Tier List (ordered progression 1..7, progressive disclosure) */}
        <ol
          style={{
            listStyle: 'none',
            padding: 0,
            margin: 0,
            display: 'grid',
            gap: '0.85rem',
          }}
        >
          {filteredTiers.map((tier) => {
            const isMastered = masteredIds.includes(tier.id);
            const isExpanded = expandedTierIds.includes(tier.id);
            const activeCode = codeLang === 'ts' ? tier.tsCode : tier.pyCode;

            return (
              <li key={tier.id} className="af-card">
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.75rem',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => toggleExpanded(tier.id)}
                    aria-expanded={isExpanded}
                    aria-controls={`tier-body-${tier.id}`}
                    style={{
                      flex: '1 1 280px',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '0.6rem',
                      background: 'transparent',
                      border: 'none',
                      padding: 0,
                      color: 'inherit',
                      textAlign: 'left',
                      cursor: 'pointer',
                    }}
                  >
                    <span style={{ marginTop: '0.2rem', color: 'var(--accent-exergy)' }}>
                      {isExpanded ? (
                        <ChevronDown size={18} aria-hidden="true" />
                      ) : (
                        <ChevronRight size={18} aria-hidden="true" />
                      )}
                    </span>
                    <div>
                      <div className="af-pill-row" style={{ marginBottom: '0.3rem' }}>
                        <span className="af-badge af-badge-exergy">
                          Tier {tier.tierNumber}
                        </span>
                        <span className="af-badge">{tier.domain}</span>
                        <span className="af-badge af-badge-harvest">{tier.energyScale}</span>
                      </div>
                      <h3 style={{ margin: 0, fontSize: '1.14rem' }}>{tier.title}</h3>
                    </div>
                  </button>

                  <button
                    type="button"
                    className={`af-btn af-btn-sm ${isMastered ? 'af-btn-primary' : ''}`}
                    onClick={() => toggleMastered(tier.id)}
                    aria-pressed={isMastered}
                  >
                    {isMastered ? (
                      <CheckCircle2 size={15} aria-hidden="true" />
                    ) : (
                      <Circle size={15} aria-hidden="true" />
                    )}
                    <span>{isMastered ? 'Mastered' : 'Mark Mastered'}</span>
                  </button>
                </div>

                {isExpanded && (
                  <div id={`tier-body-${tier.id}`} style={{ marginTop: '0.95rem' }}>
                    {depth === 'intuition' && (
                      <div style={{ display: 'grid', gap: '0.65rem' }}>
                        <p style={{ margin: 0, maxWidth: '75ch', color: 'var(--text-secondary)' }}>
                          {tier.intuition}
                        </p>
                        <div className="af-panel-inset" style={{ padding: '0.75rem 0.9rem' }}>
                          <strong style={{ fontSize: '0.82rem', color: 'var(--accent-exergy)' }}>
                            Web-Architecture Correspondence:
                          </strong>{' '}
                          <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                            {tier.webAnalogy}
                          </span>
                        </div>
                      </div>
                    )}

                    {depth === 'equations' && (
                      <div style={{ display: 'grid', gap: '0.65rem' }}>
                        <ul
                          style={{
                            listStyle: 'none',
                            padding: 0,
                            margin: 0,
                            display: 'grid',
                            gap: '0.45rem',
                          }}
                        >
                          {tier.equations.map((eq, idx) => (
                            <li
                              key={idx}
                              className="af-panel-inset af-mono"
                              style={{ padding: '0.6rem 0.85rem', fontSize: '0.85rem' }}
                            >
                              {eq}
                            </li>
                          ))}
                        </ul>
                        <p className="af-hint" style={{ margin: 0 }}>
                          Agent Directive: {tier.aiAgentDirective}
                        </p>
                      </div>
                    )}

                    {depth === 'code' && (
                      <div>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginBottom: '0.45rem',
                          }}
                        >
                          <span className="af-mono" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            {codeLang === 'ts' ? 'TypeScript Reference' : 'Python Reference'}
                          </span>
                          <button
                            type="button"
                            className="af-btn af-btn-sm"
                            onClick={() => handleCopyCode(tier)}
                          >
                            {copiedId === tier.id ? (
                              <Check size={14} aria-hidden="true" />
                            ) : (
                              <Copy size={14} aria-hidden="true" />
                            )}
                            <span>{copiedId === tier.id ? 'Copied' : 'Copy snippet'}</span>
                          </button>
                        </div>
                        <pre className="af-code">
                          <code>{activeCode}</code>
                        </pre>
                      </div>
                    )}

                    <p
                      style={{
                        margin: '0.85rem 0 0',
                        paddingTop: '0.75rem',
                        borderTop: '1px solid var(--border-hairline)',
                        fontSize: '0.84rem',
                        color: 'var(--text-muted)',
                      }}
                    >
                      <strong style={{ color: 'var(--text-primary)' }}>Key takeaway:</strong>{' '}
                      {tier.keyInsight}
                    </p>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
