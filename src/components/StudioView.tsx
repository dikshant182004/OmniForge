import React, { useMemo, useState } from 'react';
import {
  Search, ArrowRight, LayoutList, LayoutGrid, ShieldCheck, Layers, Cpu
} from 'lucide-react';
import { StudioMeta, ToolDefinition } from '../types/omniforge';
import { STUDIO_INDEX_CODE } from '../data/studios';
import { StudioHero } from './StudioHero';
import { ToolCard } from './ToolCard';
import { EmptyState } from './ui/WorkshopPrimitives';

interface Props {
  studio: StudioMeta;
  allTools: ToolDefinition[];
  favorites: string[];
  onOpenTool: (slug: string) => void;
  onToggleFavorite: (slug: string) => void;
  renderPagination: (page: number, total: number, onChange: (p: number) => void) => React.ReactNode;
}

const STUDIO_SPEC_BAR: Record<string, { label: string; specs: string[]; defaultLayout: 'row' | 'card' }> = {
  document: {
    label: 'Folio Intake & Page Worker',
    specs: ['PDF/A Compliant', 'OCR Text Layer', 'Page Reordering', 'Zero Upload'],
    defaultLayout: 'row',
  },
  image: {
    label: 'Contact Sheet & Optical Pipeline',
    specs: ['Canvas 2D / WebGL', 'On-Device Cutout', 'SVG Vectorize', 'Lossless PNG'],
    defaultLayout: 'card',
  },
  video: {
    label: 'Timecode & Frame Transport',
    specs: ['WebM / MP4', 'Frame Trim', 'Subtitle Cues', 'GIF Quantizer'],
    defaultLayout: 'row',
  },
  audio: {
    label: 'Web Audio DSP Bench',
    specs: ['48kHz PCM', 'Noise Gate', 'Waveform Trim', 'Speech Recognition'],
    defaultLayout: 'row',
  },
  data: {
    label: 'Tabular & Schema Engine',
    specs: ['RFC-4180 CSV', 'JSON / YAML', 'SQL DDL/INSERT', 'TypeScript Types'],
    defaultLayout: 'row',
  },
  developer: {
    label: 'Offline Engineering Console',
    specs: ['AST / Regex', 'JWT Decode', 'Web Crypto Hash', 'HTTP / CIDR'],
    defaultLayout: 'row',
  },
  design: {
    label: 'Specimen & Token Workshop',
    specs: ['OKLCH / HSL', 'WCAG Contrast', 'CSS Mesh', 'SVG Optimizer'],
    defaultLayout: 'card',
  },
  text: {
    label: 'Editorial Prose & Diff Bench',
    specs: ['Sanitized MD', 'Line Diff', 'Entity Extract', 'PII Redaction'],
    defaultLayout: 'row',
  },
  business: {
    label: 'Commercial Ledger & Billing',
    specs: ['GST / VAT PDF', 'POS Receipts', 'Margin / ROI', 'E-Sign Contracts'],
    defaultLayout: 'row',
  },
  social: {
    label: 'Aspect Safe-Area Composer',
    specs: ['1:1 / 9:16 / 16:9', 'YouTube Thumb', 'Thread Split', 'Char Limits'],
    defaultLayout: 'card',
  },
  utilities: {
    label: 'Precision Reference & Calculators',
    specs: ['Scientific Math', 'SI Units', 'QR / Barcode', 'Finance / Dates'],
    defaultLayout: 'row',
  },
  security: {
    label: 'Zero-Knowledge Cryptographic Vault',
    specs: ['AES-256-GCM', 'PBKDF2 SHA-256', 'Ed25519 / RSA', 'EXIF Purge'],
    defaultLayout: 'row',
  },
  product: {
    label: 'Packaging, Capture & Peer Transfer',
    specs: ['DTLS WebRTC', 'ZIP Archives', 'Screen Capture', 'Magic Bytes'],
    defaultLayout: 'card',
  },
};

export const StudioView: React.FC<Props> = ({
  studio,
  allTools,
  favorites,
  onOpenTool,
  onToggleFavorite,
  renderPagination,
}) => {
  const spec = STUDIO_SPEC_BAR[studio.id] ?? {
    label: 'Local Studio Bench',
    specs: ['Client-Side', 'Zero Upload'],
    defaultLayout: 'row' as const,
  };

  const [query, setQuery] = useState('');
  const [chip, setChip] = useState<'all' | 'flagship' | 'ai' | 'batch'>('all');
  const [selectedShelf, setSelectedShelf] = useState<string>('all');
  const [layoutMode, setLayoutMode] = useState<'row' | 'card'>(spec.defaultLayout);
  const [page, setPage] = useState(1);

  const shelves = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of allTools) {
      map.set(t.shelf, (map.get(t.shelf) ?? 0) + 1);
    }
    return Array.from(map.entries());
  }, [allTools]);

  const filteredTools = useMemo(() => {
    let list = allTools;
    if (chip === 'flagship') list = list.filter((t) => t.isFlagship);
    if (chip === 'ai') list = list.filter((t) => t.isAI);
    if (chip === 'batch') list = list.filter((t) => t.batchSupported);
    if (selectedShelf !== 'all') list = list.filter((t) => t.shelf === selectedShelf);
    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.shelf.toLowerCase().includes(q) ||
          t.slug.toLowerCase().includes(q)
      );
    }
    return list;
  }, [allTools, chip, selectedShelf, query]);

  const spotlights = useMemo(() => {
    const map = new Map(allTools.map((t) => [t.slug, t]));
    return studio.flagshipTools
      .map((s) => map.get(s))
      .filter((t): t is ToolDefinition => Boolean(t))
      .slice(0, 3);
  }, [studio.flagshipTools, allTools]);

  const pageSize = layoutMode === 'row' ? 24 : 18;
  const totalPages = Math.max(1, Math.ceil(filteredTools.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedTools = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredTools.slice(start, start + pageSize);
  }, [filteredTools, safePage, pageSize]);

  const aiCount = useMemo(() => allTools.filter((t) => t.isAI).length, [allTools]);
  const batchCount = useMemo(() => allTools.filter((t) => t.batchSupported).length, [allTools]);
  const studioCode = STUDIO_INDEX_CODE[studio.id] ?? '00';

  return (
    <div
      className="space-y-6"
      style={{ '--studio-accent': studio.signatureAccent } as React.CSSProperties}
    >
      <StudioHero
        studio={studio}
        toolCount={allTools.length}
        aiCount={aiCount}
        batchCount={batchCount}
      />

      {/* Domain-Specific Studio Telemetry / Specification Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-y border-[var(--border)] bg-[var(--bg-control)]/55 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[var(--text-primary)]">
          <span className="font-semibold uppercase tracking-wider" style={{ color: studio.signatureAccent }}>
            {spec.label}
          </span>
          <span className="text-[var(--text-dim)]">·</span>
          {spec.specs.map((item, idx) => (
            <React.Fragment key={item}>
              {idx > 0 && <span className="text-[var(--text-dim)]">/</span>}
              <span className="text-[var(--text-muted)]">{item}</span>
            </React.Fragment>
          ))}
        </div>
        <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-[var(--status-ok)]">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Local Browser Runtime</span>
        </div>
      </div>

      {/* Studio Flagship Featured Composition (tailored per studio archetype, no 3-col clone stamp) */}
      {!query && chip === 'all' && selectedShelf === 'all' && spotlights.length > 0 && (
        <section className="space-y-3" aria-label={`Flagship instruments in ${studio.name}`}>
          <div className="flex items-center justify-between border-b border-[var(--border-soft)] pb-2">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-dim)]">
              {studioCode}.A — Flagship Benches
            </span>
            <span className="font-mono text-[10px] text-[var(--text-dim)]">
              DIRECT LAUNCH
            </span>
          </div>

          {/* Asymmetric 1 lead + 2 secondary composition */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {spotlights[0] && (
              <div className="of-sheet flex flex-col justify-between border-[var(--border-strong)] p-5 lg:col-span-6">
                <div>
                  <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[var(--text-dim)]">
                    <span style={{ color: studio.signatureAccent }}>PRIMARY INSTRUMENT</span>
                    <span>/{spotlights[0].slug}</span>
                  </div>
                  <h2 className="mt-2 font-display text-2xl font-semibold text-[var(--text-primary)]">
                    {spotlights[0].name}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                    {spotlights[0].description}
                  </p>
                </div>
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-soft)] pt-3">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] text-[var(--text-dim)]">
                    <span>IN: {spotlights[0].accepts.slice(0, 2).join(', ')}</span>
                    <span>→</span>
                    <span>OUT: {spotlights[0].outputs.slice(0, 2).join(', ')}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenTool(spotlights[0].slug)}
                    className="of-cta inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
                  >
                    <span>Open {spotlights[0].name}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-6">
              {spotlights.slice(1).map((t, idx) => (
                <ToolCard
                  key={`spot-${t.slug}`}
                  tool={t}
                  index={idx + 1}
                  spotlight
                  studioAccentOverride={studio.signatureAccent}
                  isFavorite={favorites.includes(t.slug)}
                  onOpenTool={onOpenTool}
                  onToggleFavorite={onToggleFavorite}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Filter & Shelf Workbench Controls */}
      <div className="of-sheet p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-dim)]" />
            <input
              type="search"
              aria-label={`Filter tools inside ${studio.name}`}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder={`Search ${allTools.length} tools in ${studio.shortName}…`}
              className="of-control w-full py-2 pl-9 pr-3 text-xs focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'flagship', label: 'Flagship' },
                { id: 'ai', label: 'AI', icon: <Cpu className="h-3 w-3" /> },
                { id: 'batch', label: 'Batch', icon: <Layers className="h-3 w-3" /> },
              ] as const
            ).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setChip(c.id);
                  setPage(1);
                }}
                className={`inline-flex items-center gap-1 rounded-[3px] border px-2.5 py-1.5 font-mono text-[11px] font-medium transition ${
                  chip === c.id
                    ? 'border-[var(--accent)] bg-[var(--bg-control)] text-[var(--text-primary)]'
                    : 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {'icon' in c && c.icon}
                <span>{c.label}</span>
              </button>
            ))}

            <div className="ml-1 flex border border-[var(--border)] bg-[var(--bg-card)]">
              <button
                type="button"
                onClick={() => setLayoutMode('row')}
                aria-label="Index row view"
                className={`p-1.5 ${layoutMode === 'row' ? 'bg-[var(--bg-control)] text-[var(--accent)]' : 'text-[var(--text-muted)]'}`}
              >
                <LayoutList className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode('card')}
                aria-label="Grid plate view"
                className={`border-l border-[var(--border)] p-1.5 ${layoutMode === 'card' ? 'bg-[var(--bg-control)] text-[var(--accent)]' : 'text-[var(--text-muted)]'}`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Shelf Filter Tabs */}
        {shelves.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border-soft)] pt-2.5">
            <span className="mr-1 font-mono text-[10px] uppercase tracking-wider text-[var(--text-dim)]">
              Shelf:
            </span>
            <button
              type="button"
              onClick={() => {
                setSelectedShelf('all');
                setPage(1);
              }}
              className={`px-2 py-1 font-mono text-[11px] border ${
                selectedShelf === 'all'
                  ? 'border-[var(--text-primary)] bg-[var(--bg-control)] font-semibold text-[var(--text-primary)]'
                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              All ({allTools.length})
            </button>
            {shelves.map(([shelfName, count]) => (
              <button
                key={shelfName}
                type="button"
                onClick={() => {
                  setSelectedShelf(shelfName);
                  setPage(1);
                }}
                className={`px-2 py-1 font-mono text-[11px] border ${
                  selectedShelf === shelfName
                    ? 'border-[var(--text-primary)] bg-[var(--bg-control)] font-semibold text-[var(--text-primary)]'
                    : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {shelfName} ({count})
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Studio Catalog Output */}
      <section className="of-sheet p-5 space-y-4">
        {pagedTools.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No matching instruments in this shelf"
            description="Adjust your keyword or reset shelf filters to browse the full studio directory."
            action={
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setChip('all');
                  setSelectedShelf('all');
                  setPage(1);
                }}
                className="of-control px-3.5 py-2 text-xs font-medium"
              >
                Reset studio filters
              </button>
            }
          />
        ) : layoutMode === 'row' ? (
          <div className="divide-y divide-[var(--border-soft)]">
            {pagedTools.map((t, idx) => (
              <ToolCard
                key={t.slug}
                tool={t}
                variant="row"
                index={(safePage - 1) * pageSize + idx}
                studioAccentOverride={studio.signatureAccent}
                isFavorite={favorites.includes(t.slug)}
                onOpenTool={onOpenTool}
                onToggleFavorite={onToggleFavorite}
              />
            ))}
          </div>
        ) : (
          <div className="of-grid-gap grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
            {pagedTools.map((t, idx) => (
              <ToolCard
                key={t.slug}
                tool={t}
                variant="card"
                index={(safePage - 1) * pageSize + idx}
                studioAccentOverride={studio.signatureAccent}
                isFavorite={favorites.includes(t.slug)}
                onOpenTool={onOpenTool}
                onToggleFavorite={onToggleFavorite}
              />
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
          <div className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
            {filteredTools.length} instruments · Page {safePage} of {totalPages}
          </div>
          {renderPagination(safePage, totalPages, setPage)}
        </div>
      </section>
    </div>
  );
};
