import React from 'react';
import { Bookmark, ArrowRight, Cpu, Layers } from 'lucide-react';
import { ToolDefinition } from '../types/omniforge';
import { STUDIO_INDEX_CODE, STUDIO_MAP, getToolTileTint } from '../data/studios';
import { StudioIcon } from './StudioIcon';

interface Props {
  tool: ToolDefinition;
  index?: number;
  isFavorite: boolean;
  spotlight?: boolean;
  variant?: 'card' | 'row';
  studioAccentOverride?: string;
  onOpenTool: (slug: string) => void;
  onToggleFavorite: (slug: string) => void;
}

function buildMetadataKeys(tool: ToolDefinition): string[] {
  const raw: string[] = [];
  if (tool.isAI) raw.push('AI');
  if (tool.batchSupported) raw.push('BATCH');
  for (const acc of tool.accepts) {
    const clean = acc.replace(/^\./, '').replace(/^application\//, '').toUpperCase();
    if (clean && clean !== 'ANY' && clean.length <= 8 && !raw.includes(clean)) {
      raw.push(clean);
    }
    if (raw.length >= 2) break;
  }
  for (const out of tool.outputs) {
    const clean = out.replace(/^\./, '').toUpperCase();
    if (clean && clean.length <= 8 && !raw.includes(clean)) {
      raw.push(clean);
    }
    if (raw.length >= 3) break;
  }
  if (raw.length === 0) raw.push('LOCAL');
  return raw.slice(0, 3);
}

export const ToolCard: React.FC<Props> = ({
  tool,
  index = 0,
  isFavorite,
  spotlight = false,
  variant = 'card',
  studioAccentOverride,
  onOpenTool,
  onToggleFavorite,
}) => {
  const studio = STUDIO_MAP[tool.studio];
  const studioCode = STUDIO_INDEX_CODE[tool.studio] ?? '00';
  const accent = studioAccentOverride || studio?.signatureAccent || 'var(--tech-blue)';
  const tileTint = getToolTileTint(tool.slug, tool.studio);
  const keys = buildMetadataKeys(tool);
  const indexNumber = String(index + 1).padStart(2, '0');

  if (variant === 'row') {
    return (
      <article
        className="ot-card group flex flex-wrap items-center justify-between gap-3 border-x-0 border-t-0 border-b border-[var(--border-soft)] bg-transparent px-3 py-3 transition-colors hover:bg-[var(--bg-control)]/70 rounded-none first:border-t"
      >
        <button
          type="button"
          onClick={() => onOpenTool(tool.slug)}
          className="flex min-w-0 flex-1 items-center gap-3.5 text-left focus:outline-none"
        >
          <span className="w-6 shrink-0 font-mono text-[11px] font-medium text-[var(--text-dim)] tabular-nums">
            {indexNumber}
          </span>
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[3px] text-[#F4F1E9]"
            style={{ backgroundColor: tileTint }}
          >
            <StudioIcon name={studio?.iconName || 'Layers'} className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h3 className="truncate text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                {tool.name}
              </h3>
              {tool.isAI && (
                <span className="of-key inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px]">
                  <Cpu className="h-2.5 w-2.5 text-[var(--accent)]" />
                  AI
                </span>
              )}
              {tool.batchSupported && (
                <span className="of-key hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px]">
                  <Layers className="h-2.5 w-2.5" />
                  BATCH
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-xs text-[var(--text-muted)]">
              {tool.description}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden md:flex items-center gap-1">
            {keys.map((k) => (
              <span key={k} className="of-key px-1.5 py-0.5 text-[10px]">
                {k}
              </span>
            ))}
          </div>
          <span className="hidden lg:inline font-mono text-[11px] text-[var(--text-dim)] tabular-nums">
            {studioCode}·{studio?.shortName}
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(tool.slug);
            }}
            aria-label={isFavorite ? `Remove ${tool.name} from bookmarks` : `Bookmark ${tool.name}`}
            aria-pressed={isFavorite}
            className={`rounded-[3px] p-1.5 transition-colors ${
              isFavorite
                ? 'text-[var(--accent)]'
                : 'text-[var(--text-dim)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Bookmark className={`h-3.5 w-3.5 ${isFavorite ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => onOpenTool(tool.slug)}
            className="of-link inline-flex items-center gap-1 font-mono text-[11px] font-medium hover:underline"
          >
            <span>Open</span>
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>
      </article>
    );
  }

  return (
    <article
      className={`ot-card ot-card-hover of-card-pad group relative flex flex-col justify-between p-4 ${
        spotlight ? 'border-[var(--border-strong)]' : ''
      }`}
      style={
        studioAccentOverride
          ? ({ '--border-hover': studioAccentOverride } as React.CSSProperties)
          : undefined
      }
    >
      {/* Top index bar */}
      <div>
        <div className="flex items-center justify-between border-b border-[var(--border-soft)] pb-2.5">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-[var(--text-dim)] tabular-nums">
            <span className="inline-block h-2 w-2" style={{ backgroundColor: accent }} />
            <span>
              {studioCode} / {studio?.shortName ?? tool.studio}
            </span>
            {spotlight && (
              <span className="font-semibold text-[var(--accent)]">· FLAGSHIP</span>
            )}
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(tool.slug);
            }}
            aria-label={isFavorite ? `Remove ${tool.name} from bookmarks` : `Bookmark ${tool.name}`}
            aria-pressed={isFavorite}
            className={`rounded-[3px] p-1 transition-colors ${
              isFavorite
                ? 'text-[var(--accent)]'
                : 'text-[var(--text-dim)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Bookmark className={`h-3.5 w-3.5 ${isFavorite ? 'fill-current' : ''}`} />
          </button>
        </div>

        {/* Title & Icon */}
        <button
          type="button"
          onClick={() => onOpenTool(tool.slug)}
          className="mt-3 flex w-full items-start gap-3 text-left focus:outline-none"
        >
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[3px] text-[#F4F1E9]"
            style={{ backgroundColor: tileTint }}
          >
            <StudioIcon name={studio?.iconName || 'Layers'} className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-[14px] font-semibold leading-snug text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
              {tool.name}
            </h3>
            <p className="mt-1 line-clamp-2 text-[12px] leading-[1.45] text-[var(--text-muted)]">
              {tool.description}
            </p>
          </div>
        </button>

        {/* Format Keycaps (square architectural tags, zero pills) */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {keys.map((tag) => (
            <span
              key={tag}
              className="ot-tag inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* Footer row: mono I/O action */}
      <div className="mt-3.5 flex items-center justify-between border-t border-[var(--border-soft)] pt-2.5 text-[11px]">
        <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-dim)] truncate">
          /{tool.slug}
        </span>
        <button
          type="button"
          onClick={() => onOpenTool(tool.slug)}
          className="ot-link inline-flex items-center gap-1 font-mono font-medium hover:underline focus:outline-none shrink-0"
        >
          <span>Open</span>
          <ArrowRight className="h-3 w-3" />
        </button>
      </div>
    </article>
  );
};
