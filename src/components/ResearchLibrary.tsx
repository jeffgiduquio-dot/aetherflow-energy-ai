import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink, Library, Search } from 'lucide-react';
import { RESEARCH_ATLAS, ResearchCategory } from '../data/researchAtlas';

type FilterCategory = 'all' | ResearchCategory;

const CATEGORY_LABELS: { id: FilterCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'study', label: 'Studies' },
  { id: 'book', label: 'Books' },
  { id: 'library', label: 'Open Libraries' },
  { id: 'platform', label: 'Web Platforms' },
];

const INITIAL_VISIBLE_COUNT = 6;

export function ResearchLibrary() {
  const [category, setCategory] = useState<FilterCategory>('all');
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return RESEARCH_ATLAS.filter((entry) => {
      if (category !== 'all' && entry.category !== category) return false;
      if (!q) return true;
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.authorsOrOrg.toLowerCase().includes(q) ||
        entry.summary.toLowerCase().includes(q) ||
        entry.aetherflowLinkage.toLowerCase().includes(q) ||
        entry.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    });
  }, [category, query]);

  const isSearching = query.trim().length > 0;
  const canToggle = !isSearching && filteredEntries.length > INITIAL_VISIBLE_COUNT;
  const visibleEntries =
    isSearching || showAll
      ? filteredEntries
      : filteredEntries.slice(0, INITIAL_VISIBLE_COUNT);

  return (
    <section id="research-library" className="af-section" aria-labelledby="library-heading">
      <div className="af-container">
        <div className="af-section-header">
          <div>
            <div className="af-index-tag">
              <Library size={13} aria-hidden="true" />
              <span>Verified Bibliography · DOIs, arXiv, Books &amp; Open Repos</span>
            </div>
            <h2 id="library-heading" className="af-section-title">
              Primary Research &amp; Open-Source Library
            </h2>
            <p className="af-section-lead">
              Every equation and browser analogy in AetherFlow maps back to peer-reviewed
              physics papers, textbooks, open repositories, and web performance standards.
            </p>
          </div>
          <span className="af-badge af-badge-exergy" aria-live="polite">
            Showing {visibleEntries.length} of {filteredEntries.length} matching ({RESEARCH_ATLAS.length} total)
          </span>
        </div>

        {/* Search & Category Filter */}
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
          <div className="af-tablist" role="group" aria-label="Filter library by category">
            {CATEGORY_LABELS.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className="af-tab"
                aria-pressed={category === cat.id}
                onClick={() => {
                  setCategory(cat.id);
                  setShowAll(false);
                }}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div style={{ position: 'relative', minWidth: '240px', flex: '0 1 320px' }}>
            <label htmlFor="library-search" className="sr-only">
              Search studies, books, libraries, or tags
            </label>
            <Search
              size={15}
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: '0.75rem',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
            />
            <input
              id="library-search"
              type="search"
              className="af-input"
              style={{ paddingLeft: '2.2rem' }}
              placeholder="Search Landauer, pymdp, compositor..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        {visibleEntries.length === 0 ? (
          <div className="af-card" role="status" style={{ textAlign: 'center', padding: '2.5rem' }}>
            <h3 style={{ margin: '0 0 0.4rem' }}>No matching research entries</h3>
            <p className="af-hint" style={{ margin: '0 0 1rem' }}>
              Try clearing your search filter or switching back to All categories.
            </p>
            <button
              type="button"
              className="af-btn af-btn-sm"
              onClick={() => {
                setCategory('all');
                setQuery('');
              }}
            >
              Reset filters
            </button>
          </div>
        ) : (
          <>
            <div className="af-grid-3">
              {visibleEntries.map((entry) => (
                <article
                  key={entry.id}
                  className="af-card"
                  style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.85rem' }}
                >
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '0.5rem',
                        marginBottom: '0.5rem',
                      }}
                    >
                      <span className="af-badge af-badge-exergy">{entry.category}</span>
                      <span className="af-mono" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {entry.year}
                      </span>
                    </div>

                    <h3 style={{ margin: '0 0 0.25rem', fontSize: '1.05rem', lineHeight: 1.35 }}>
                      {entry.title}
                    </h3>
                    <p className="af-hint" style={{ margin: '0 0 0.65rem' }}>
                      {entry.authorsOrOrg}
                    </p>
                    <p style={{ margin: '0 0 0.75rem', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                      {entry.summary}
                    </p>

                    <div className="af-panel-inset" style={{ padding: '0.6rem 0.75rem', fontSize: '0.8125rem' }}>
                      <strong style={{ color: 'var(--accent-recycle)' }}>AetherFlow Link:</strong>{' '}
                      <span style={{ color: 'var(--text-secondary)' }}>{entry.aetherflowLinkage}</span>
                    </div>
                  </div>

                  <div>
                    <div className="af-pill-row" style={{ marginBottom: '0.75rem' }}>
                      {entry.tags.slice(0, 3).map((tag) => (
                        <span key={tag} className="af-badge">
                          #{tag}
                        </span>
                      ))}
                    </div>
                    <a
                      href={entry.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="af-btn af-btn-sm"
                      style={{ width: '100%' }}
                    >
                      <span>Open Primary Source</span>
                      <ExternalLink size={14} aria-hidden="true" />
                    </a>
                  </div>
                </article>
              ))}
            </div>

            {canToggle && (
              <div style={{ display: 'flex', justifyContent: 'center', marginTop: '1.35rem' }}>
                <button
                  type="button"
                  className="af-btn af-btn-primary"
                  aria-expanded={showAll}
                  onClick={() => setShowAll((prev) => !prev)}
                >
                  {showAll ? (
                    <>
                      <ChevronUp size={16} aria-hidden="true" />
                      <span>Show top {INITIAL_VISIBLE_COUNT} sources</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown size={16} aria-hidden="true" />
                      <span>Show all {filteredEntries.length} sources</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
