import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search, Sparkles, ArrowRight, FileClock, Star, Workflow, X, CornerDownLeft
} from 'lucide-react';
import { RecentFileRecord, ToolDefinition } from '../types/omniforge';
import { ALL_TOOLS, searchTools, TOOL_BY_SLUG } from '../data/toolRegistry';
import { STUDIO_MAP } from '../data/studios';
import { planFromNaturalLanguage } from '../data/workflowsAndCopilot';

interface Props {
  open: boolean;
  onClose: () => void;
  favorites: string[];
  recentTools: string[];
  recentFiles: RecentFileRecord[];
  onSelectTool: (slug: string) => void;
  onLaunchCopilotGoal: (goal: string) => void;
  onReopenRecentFile: (rec: RecentFileRecord) => void;
}

export const CommandPalette: React.FC<Props> = ({
  open,
  onClose,
  favorites,
  recentTools,
  recentFiles,
  onSelectTool,
  onLaunchCopilotGoal,
  onReopenRecentFile,
}) => {
  const [query, setQuery] = useState('');
  const [aiMode, setAiMode] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 20);
      setActiveIdx(0);
    } else {
      setQuery('');
      setAiMode(false);
    }
  }, [open]);

  const toolResults: ToolDefinition[] = useMemo(() => {
    if (!query.trim()) {
      const rec = recentTools
        .map((s) => TOOL_BY_SLUG[s])
        .filter((t): t is ToolDefinition => Boolean(t));
      const fav = favorites
        .map((s) => TOOL_BY_SLUG[s])
        .filter((t): t is ToolDefinition => Boolean(t));
      const flagship = ALL_TOOLS.filter((t) => t.isFlagship).slice(0, 14);
      const merged = [...rec, ...fav, ...flagship];
      const seen = new Set<string>();
      return merged.filter((t) => {
        if (seen.has(t.slug)) return false;
        seen.add(t.slug);
        return true;
      }).slice(0, 16);
    }
    return searchTools(query, 24);
  }, [query, recentTools, favorites]);

  const copilotPreview = useMemo(() => {
    if (!aiMode && query.trim().split(/\s+/).length < 4) return null;
    if (!query.trim()) return null;
    return planFromNaturalLanguage(query);
  }, [aiMode, query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(toolResults.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (aiMode && query.trim()) {
        onLaunchCopilotGoal(query.trim());
        onClose();
      } else if (toolResults[activeIdx]) {
        onSelectTool(toolResults[activeIdx].slug);
        onClose();
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 px-4 pt-16 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette search"
    >
      <div
        className="ot-panel w-full max-w-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3">
          <Search className="h-4 w-4 text-[var(--accent)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
            }}
            placeholder={
              aiMode
                ? 'Describe your multi-step goal in plain language…'
                : `Search ${ALL_TOOLS.length} tools, recent files, or type a goal…`
            }
            className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setAiMode((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition shrink-0 ${
              aiMode
                ? 'border-[var(--accent)] bg-[var(--accent-cta-bg)] text-[var(--accent-cta-text)]'
                : 'border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Sparkles className="h-3 w-3" />
            <span>Copilot</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-control)]"
            aria-label="Close search"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[62vh] overflow-y-auto p-3 space-y-4">
          {copilotPreview && (
            <div className="ot-card border-[var(--accent)]/45 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent)]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>AI Copilot Workflow Plan ({copilotPreview.steps.length} steps)</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onLaunchCopilotGoal(query.trim());
                    onClose();
                  }}
                  className="ot-cta inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold"
                >
                  <Workflow className="h-3 w-3" />
                  <span>Open Plan</span>
                </button>
              </div>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {copilotPreview.summary}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--text-primary)]">
                {copilotPreview.steps.map((s, idx) => (
                  <React.Fragment key={s.toolSlug + idx}>
                    {idx > 0 && <span className="text-[var(--text-dim)]">→</span>}
                    <span className="font-medium">{s.toolName}</span>
                  </React.Fragment>
                ))}
              </div>
            </div>
          )}

          {!query.trim() && recentFiles.length > 0 && (
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-dim)]">
                <FileClock className="h-3 w-3" />
                <span>Recent Local Files</span>
              </div>
              <div className="space-y-1">
                {recentFiles.slice(0, 4).map((rf) => (
                  <button
                    key={rf.id}
                    type="button"
                    onClick={() => {
                      onReopenRecentFile(rf);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-[var(--bg-control)]"
                  >
                    <span className="truncate font-medium text-[var(--text-primary)]">
                      {rf.name}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)] shrink-0 ml-2">
                      {rf.hasLocalCopy ? 'Reopen copy' : rf.lastToolSlug || 'Inspect'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-dim)]">
              {query.trim()
                ? `Matching Tools (${toolResults.length})`
                : 'Recent, Pinned & Flagship Tools'}
            </div>
            {toolResults.length === 0 ? (
              <p className="px-2 py-6 text-center text-xs text-[var(--text-muted)]">
                No tools matched “{query}”. Switch on Copilot mode to build a multi-step chain.
              </p>
            ) : (
              <div className="space-y-1">
                {toolResults.map((tool, idx) => {
                  const studio = STUDIO_MAP[tool.studio];
                  const isFav = favorites.includes(tool.slug);
                  const isActive = idx === activeIdx;
                  return (
                    <button
                      key={tool.slug}
                      type="button"
                      onMouseEnter={() => setActiveIdx(idx)}
                      onClick={() => {
                        onSelectTool(tool.slug);
                        onClose();
                      }}
                      className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition ${
                        isActive
                          ? 'border-[var(--border-hover)] bg-[var(--bg-control)] text-[var(--text-primary)]'
                          : 'border-transparent hover:bg-[var(--bg-card)] text-[var(--text-primary)]'
                      }`}
                    >
                      <div className="min-w-0 pr-3">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">{tool.name}</span>
                          {isFav && <Star className="h-3 w-3 fill-[var(--rating)] text-[var(--rating)]" />}
                          <span className="text-[11px] text-[var(--text-muted)]">
                            · {studio?.shortName}
                          </span>
                        </div>
                        <p className="truncate text-xs text-[var(--text-muted)]">
                          {tool.description}
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border)] px-4 py-2 text-[11px] text-[var(--text-muted)]">
          <span>↑↓ Navigate · <CornerDownLeft className="inline h-3 w-3" /> Open · Esc Close</span>
          <span>100% client-side catalog ({ALL_TOOLS.length} tools)</span>
        </div>
      </div>
    </div>
  );
};
