import { FileText, Terminal, Zap } from 'lucide-react';

export function Footer() {
  return (
    <footer className="af-section" role="contentinfo" style={{ borderBottom: 'none' }}>
      <div className="af-container">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: '1.5rem',
          }}
        >
          <div style={{ maxWidth: '48ch' }}>
            <div className="af-index-tag">
              <Zap size={13} aria-hidden="true" />
              <span>AetherFlow Open Thermodynamic AI Protocol · MIT License</span>
            </div>
            <p
              style={{
                margin: '0.35rem 0 0',
                color: 'var(--text-muted)',
                fontSize: '0.875rem',
              }}
            >
              Open-access exergy computation research, Störmer-Verlet symplectic dynamics,
              browser render-frame synthesis, and the 1-dial{' '}
              <code className="af-mono">ExergyThermostat</code> SDK. Core physics and
              curriculum remain $0 free forever.
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem' }}>
            <a href="./llms.txt" className="af-btn af-btn-sm">
              <FileText size={14} aria-hidden="true" />
              <span>llms.txt (Agent Spec)</span>
            </a>
            <a href="#web-anatomy-lab" className="af-btn af-btn-sm">
              <Terminal size={14} aria-hidden="true" />
              <span>Anatomy Lab</span>
            </a>
            <a href="#community-hub" className="af-btn af-btn-sm">
              <span>PR &amp; Modules</span>
            </a>
          </div>
        </div>

        <div
          className="af-mono"
          style={{
            marginTop: '1.75rem',
            paddingTop: '1rem',
            borderTop: '1px solid var(--border-hairline)',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: '0.75rem',
            fontSize: '0.75rem',
            color: 'var(--text-muted)',
          }}
        >
          <span>Landauer 300K Reference: k_B T ln(2) ≈ 2.8705 × 10⁻²¹ J/bit</span>
          <span>Conservation Law: dE_sys/dt = Harvest − Recycle_Loss − Spend(Surprise)</span>
        </div>
      </div>
    </footer>
  );
}
