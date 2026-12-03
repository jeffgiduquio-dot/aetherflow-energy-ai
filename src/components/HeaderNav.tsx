import { useState } from 'react';
import { Activity, Menu, Moon, Sparkles, Sun, X } from 'lucide-react';
import { ThermostatMode } from '../engine/constants';

export interface HeaderNavProps {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  liveJPerBit: number;
  savingsPct: number;
  thermostatMode: ThermostatMode;
}

const NAV_ITEMS = [
  { href: '#web-anatomy-lab', label: 'Anatomy Lab' },
  { href: '#curriculum-atlas', label: 'Curriculum' },
  { href: '#ask-gemini-oracle', label: 'Oracle' },
  { href: '#research-library', label: 'Library' },
  { href: '#simplicity-lab', label: 'Benchmarks' },
  { href: '#community-hub', label: 'Community' },
] as const;

export function HeaderNav({
  theme,
  onToggleTheme,
  liveJPerBit,
  savingsPct,
  thermostatMode,
}: HeaderNavProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const formattedJ = liveJPerBit.toExponential(2);

  return (
    <header className="af-header" role="banner">
      <div className="af-container af-header-inner">
        <a href="#top" className="af-brand" aria-label="AetherFlow Home">
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <rect
              x="1.5"
              y="1.5"
              width="21"
              height="21"
              rx="4"
              stroke="var(--border-strong)"
              strokeWidth="1.25"
            />
            <path
              d="M4.5 12 C7.5 6.5, 10.5 6.5, 12 12 C13.5 17.5, 16.5 17.5, 19.5 12"
              stroke="var(--accent-exergy)"
              strokeWidth="1.75"
              strokeLinecap="round"
            />
            <circle cx="12" cy="12" r="2.2" fill="var(--accent-harvest)" />
          </svg>
          <span>AetherFlow</span>
        </a>

        <nav className="af-nav-links" aria-label="Primary sections">
          {NAV_ITEMS.map((item) => (
            <a key={item.href} href={item.href} className="af-nav-link">
              {item.label}
            </a>
          ))}
        </nav>

        <div className="af-header-actions">
          <div
            className="af-badge af-badge-exergy"
            style={{ whiteSpace: 'nowrap' }}
            title="Live simulated energy per useful bit and savings vs dense AI baseline"
            aria-live="polite"
          >
            <Activity size={13} aria-hidden="true" />
            <span>
              {formattedJ} J/bit · {savingsPct.toFixed(1)}%
              <span className="af-header-mode-suffix"> ({thermostatMode})</span>
            </span>
          </div>

          <a
            href="#ask-gemini-oracle"
            className="af-btn af-btn-sm af-btn-primary af-btn-nowrap"
            aria-label="Jump to Ask Gemini and Physics Oracle"
          >
            <Sparkles size={14} aria-hidden="true" />
            <span>Ask Gemini</span>
          </a>

          <button
            type="button"
            className="af-btn af-btn-sm af-btn-ghost"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            aria-pressed={theme === 'light'}
          >
            {theme === 'dark' ? (
              <Sun size={15} aria-hidden="true" />
            ) : (
              <Moon size={15} aria-hidden="true" />
            )}
            <span className="sr-only">
              {theme === 'dark' ? 'Light mode' : 'Dark mode'}
            </span>
          </button>

          <button
            type="button"
            className="af-btn af-btn-sm af-btn-ghost af-mobile-nav-toggle"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileMenuOpen ? (
              <X size={16} aria-hidden="true" />
            ) : (
              <Menu size={16} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          id="mobile-nav-drawer"
          aria-label="Mobile navigation"
          className="af-container"
          style={{
            paddingBottom: '0.85rem',
            borderTop: '1px solid var(--border-hairline)',
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.5rem 1rem',
            paddingTop: '0.65rem',
          }}
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="af-nav-link"
              onClick={() => setMobileMenuOpen(false)}
            >
              {item.label}
            </a>
          ))}
        </nav>
      )}
    </header>
  );
}
