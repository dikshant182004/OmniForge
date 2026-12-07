import React from 'react';
import { Bookmark, Star, Sparkles } from 'lucide-react';
import { ToolDefinition } from '../types/omniforge';
import { STUDIO_MAP, getToolRating, getToolTileTint } from '../data/studios';
import { StudioIcon } from './StudioIcon';

interface Props {
  tool: ToolDefinition;
  index?: number;
  isFavorite: boolean;
  spotlight?: boolean;
  studioAccentOverride?: string;
  onOpenTool: (slug: string) => void;
  onToggleFavorite: (slug: string) => void;
}

function buildCardTags(tool: ToolDefinition): string[] {
  const raw: string[] = [];
  if (tool.isAI) raw.push('On-Device AI');
  for (const acc of tool.accepts) {
    const clean = acc.replace(/^\./, '').replace(/^application\//, '').toUpperCase();
    if (clean && clean !== 'ANY' && clean.length <= 10 && !raw.includes(clean)) {
      raw.push(clean);
    }
    if (raw.length >= 2) break;
  }
  for (const out of tool.outputs) {
    const clean = out.replace(/^\./, '').toUpperCase();
    if (clean && clean.length <= 10 && !raw.includes(clean)) {
      raw.push(clean);
    }
    if (raw.length >= 3) break;
  }
  for (const kw of tool.keywords) {
    const clean = kw.trim();
    if (clean && clean.length <= 12 && !raw.some((r) => r.toLowerCase() === clean.toLowerCase())) {
      raw.push(clean);
    }
    if (raw.length >= 4) break;
  }
  if (raw.length < 2) raw.push('Local-First', 'Offline');
  return raw.slice(0, 3);
}

export const ToolCard: React.FC<Props> = ({
  tool,
  index = 0,
  isFavorite,
  spotlight = false,
  studioAccentOverride,
  onOpenTool,
  onToggleFavorite,
}) => {
  const studio = STUDIO_MAP[tool.studio];
  const tileTint = getToolTileTint(tool.slug, tool.studio);
  const rating = getToolRating(tool.slug);
  const tags = buildCardTags(tool);
  const staggerMs = Math.min(index * 30, 600);

  return (
    <article
      className={`ot-card ot-card-hover ot-stagger-item of-card-pad group relative flex flex-col justify-between p-4 ${
        spotlight ? 'ring-1 ring-[var(--studio-accent,var(--accent))]/35' : ''
      }`}
      style={{
        animationDelay: `${staggerMs}ms`,
        ...(studioAccentOverride
          ? ({ '--border-hover': studioAccentOverride } as React.CSSProperties)
          : {}),
      }}
    >
      {/* Top row: 44px tinted tile + title + studio sub-label + bookmark */}
      <div>
        <div className="flex items-start justify-between gap-2.5">
          <button
            type="button"
            onClick={() => onOpenTool(tool.slug)}
            className="flex min-w-0 flex-1 items-center gap-3 text-left focus:outline-none"
          >
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-white/10 text-[#F2F5F5]"
              style={{
                backgroundColor: tileTint,
                ...(spotlight && studioAccentOverride
                  ? { boxShadow: `0 0 0 1px ${studioAccentOverride}55 inset` }
                  : {}),
              }}
            >
              <StudioIcon name={studio?.iconName || 'Layers'} className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-[15px] font-semibold leading-snug text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                {tool.name}
              </h3>
              <div className="mt-0.5 flex items-center gap-1.5 truncate text-[12px] text-[var(--text-muted)]">
                <span className="truncate">{studio?.shortName ?? tool.studio}</span>
                {spotlight && (
                  <span
                    className="inline-flex items-center gap-0.5 text-[11px] font-medium"
                    style={{ color: studioAccentOverride || 'var(--accent)' }}
                  >
                    · Spotlight
                  </span>
                )}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(tool.slug);
            }}
            aria-label={isFavorite ? `Remove ${tool.name} from bookmarks` : `Bookmark ${tool.name}`}
            aria-pressed={isFavorite}
            className={`shrink-0 rounded-lg p-1.5 transition-colors ${
              isFavorite
                ? 'text-[var(--rating)]'
                : 'text-[var(--text-dim)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Bookmark className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} />
          </button>
        </div>

        {/* 2-line muted description */}
        <p
          onClick={() => onOpenTool(tool.slug)}
          className="mt-3 line-clamp-2 cursor-pointer text-[13px] leading-[1.45] text-[var(--text-muted)]"
        >
          {tool.description}
        </p>

        {/* Format & keyword tags */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <span
              key={tag}
              className="ot-tag inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium"
            >
              {tag === 'On-Device AI' && <Sparkles className="h-2.5 w-2.5 text-[var(--accent)]" />}
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* Footer row: cyan "View details" left + "Free · ★4.x" right */}
      <div className="mt-4 flex items-center justify-between border-t border-[var(--border-soft)] pt-3 text-[12px]">
        <button
          type="button"
          onClick={() => onOpenTool(tool.slug)}
          className="ot-link font-medium hover:underline focus:outline-none"
        >
          View details
        </button>
        <div className="flex items-center gap-1.5 text-[var(--text-primary)] tabular-nums">
          <span className="font-medium">Free</span>
          <span className="text-[var(--text-dim)]">·</span>
          <span className="inline-flex items-center gap-1 font-medium">
            <Star className="h-3.5 w-3.5 fill-[var(--rating)] text-[var(--rating)]" />
            <span>{rating}</span>
          </span>
        </div>
      </div>
    </article>
  );
};
