import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search, Sparkles, ArrowRight, FileClock, Bookmark, Workflow, X, CornerDownLeft,
  Radio, Sun, Moon, Contrast, Home, Settings, ShieldCheck
} from 'lucide-react';
import { AppView, RecentFileRecord, ToolDefinition, UserSettings } from '../types/omniforge';
import { ALL_TOOLS, searchTools, TOOL_BY_SLUG } from '../data/toolRegistry';
import { STUDIO_INDEX_CODE, STUDIO_MAP } from '../data/studios';
import { planFromNaturalLanguage } from '../data/workflowsAndCopilot';

interface Props {
  open: boolean;
  onClose: () => void;
  favorites: string[];
  recentTools: string[];
  recentFiles: RecentFileRecord[];
  onSelectTool: (slug: string) => void;
  onNavigateView?: (view: AppView) => void;
  onLaunchCopilotGoal: (goal: string) => void;
  onReopenRecentFile: (rec: RecentFileRecord) => void;
  onChangeTheme?: (theme: UserSettings['theme']) => void;
}

export const CommandPalette: React.FC<Props> = ({
  open,
  onClose,
  favorites,
  recentTools,
  recentFiles,
  onSelectTool,
  onNavigateView,
  onLaunchCopilotGoal,
  onReopenRecentFile,
  onChangeTheme,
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

  const quickCommands = useMemo(() => {
    const q = query.trim().toLowerCase();
    const all = [
      { id: 'home', label: 'Workshop Directory (Home)', meta: 'NAV', icon: <Home className="h-3.5 w-3.5" />, run: () => onNavigateView?.({ type: 'home' }) },
      { id: 'workflows', label: 'Visual Workflow Engine', meta: 'PIPE', icon: <Workflow className="h-3.5 w-3.5" />, run: () => onNavigateView?.({ type: 'workflows' }) },
      { id: 'copilot', label: 'AI Copilot Goal Planner', meta: 'AGENT', icon: <Sparkles className="h-3.5 w-3.5" />, run: () => onNavigateView?.({ type: 'copilot' }) },
      { id: 'p2p', label: 'WebRTC P2P File Transfer', meta: 'P2P', icon: <Radio className="h-3.5 w-3.5" />, run: () => onNavigateView?.({ type: 'p2p' }) },
      { id: 'privacy', label: 'Privacy & Origin Storage Center', meta: 'VAULT', icon: <ShieldCheck className="h-3.5 w-3.5" />, run: () => onNavigateView?.({ type: 'privacy' }) },
      { id: 'settings', label: 'Appearance & Settings', meta: 'PREFS', icon: <Settings className="h-3.5 w-3.5" />, run: () => onNavigateView?.({ type: 'settings' }) },
      ...(onChangeTheme
        ? [
            { id: 'theme-light', label: 'Theme: Warm Paper (Light)', meta: 'THEME', icon: <Sun className="h-3.5 w-3.5" />, run: () => onChangeTheme('light') },
            { id: 'theme-dark', label: 'Theme: Dark Graphite', meta: 'THEME', icon: <Moon className="h-3.5 w-3.5" />, run: () => onChangeTheme('dark') },
            { id: 'theme-hc', label: 'Theme: High Contrast (WCAG AAA)', meta: 'THEME', icon: <Contrast className="h-3.5 w-3.5" />, run: () => onChangeTheme('high-contrast') },
          ]
        : []),
    ];
    if (!q) return all.slice(0, 4);
    return all.filter((c) => c.label.toLowerCase().includes(q) || c.meta.toLowerCase().includes(q));
  }, [query, onNavigateView, onChangeTheme]);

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
      }).slice(0, 14);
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
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-14"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette search"
    >
      <div
        className="of-sheet w-full max-w-2xl overflow-hidden border-[var(--border-strong)]"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Command bar header */}
        <div className="flex items-center gap-3 border-b border-[var(--border)] bg-[var(--bg-card)] px-4 py-3">
          <Search className="h-4 w-4 text-[var(--accent)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            aria-label="Command palette search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
            }}
            placeholder={
              aiMode
                ? 'Describe your multi-step pipeline goal…'
                : `Search ${ALL_TOOLS.length} instruments, studios, recent files, or theme commands…`
            }
            className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setAiMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-[3px] border px-2.5 py-1 font-mono text-[11px] font-medium transition shrink-0 ${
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
            className="rounded-[3px] p-1 text-[var(--text-muted)] hover:bg-[var(--bg-control)]"
            aria-label="Close search"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[64vh] overflow-y-auto divide-y divide-[var(--border-soft)]">
          {/* Copilot Synthesis Preview */}
          {copilotPreview && (
            <div className="bg-[var(--bg-control)]/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-mono text-xs font-semibold text-[var(--accent)]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>LOCAL PIPELINE PLAN · {copilotPreview.steps.length} STEPS</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onLaunchCopilotGoal(query.trim());
                    onClose();
                  }}
                  className="of-cta inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold"
                >
                  <Workflow className="h-3 w-3" />
                  <span>Open Plan</span>
                </button>
              </div>
              <p className="mt-1.5 text-xs text-[var(--text-muted)]">{copilotPreview.summary}</p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-[var(--text-primary)]">
                {copilotPreview.steps.map((s, idx) => (
                  <React.Fragment key={s.toolSlug + idx}>
                    {idx > 0 && <span className="text-[var(--text-dim)]">→</span>}
                    <span className="of-key px-1.5 py-0.5">{s.toolName}</span>
                  </React.Fragment>
                ))}
              </div>
            </div>
          )}

          {/* Quick Workspace Commands */}
          {quickCommands.length > 0 && (
            <div className="p-3">
              <div className="mb-1.5 px-2 font-mono text-[10px] font-semibold uppercase tracking-widest text-[var(--text-dim)]">
                Workshop Commands
              </div>
              <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                {quickCommands.map((cmd) => (
                  <button
                    key={cmd.id}
                    type="button"
                    onClick={() => {
                      cmd.run();
                      onClose();
                    }}
                    className="flex items-center justify-between rounded-[3px] border border-transparent px-2.5 py-1.5 text-left text-xs text-[var(--text-primary)] hover:border-[var(--border)] hover:bg-[var(--bg-control)]"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span className="text-[var(--tech-blue)]">{cmd.icon}</span>
                      <span className="truncate font-medium">{cmd.label}</span>
                    </span>
                    <span className="of-key ml-2 px-1 py-0.5 text-[9px]">{cmd.meta}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Recent Local Files */}
          {!query.trim() && recentFiles.length > 0 && (
            <div className="p-3">
              <div className="mb-1.5 flex items-center gap-1.5 px-2 font-mono text-[10px] font-semibold uppercase tracking-widest text-[var(--text-dim)]">
                <FileClock className="h-3 w-3" />
                <span>Recent Local Files</span>
              </div>
              <div className="space-y-0.5">
                {recentFiles.slice(0, 4).map((rf) => (
                  <button
                    key={rf.id}
                    type="button"
                    onClick={() => {
                      onReopenRecentFile(rf);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between rounded-[3px] px-2.5 py-1.5 text-left text-xs hover:bg-[var(--bg-control)]"
                  >
                    <span className="truncate font-medium text-[var(--text-primary)]">{rf.name}</span>
                    <span className="font-mono text-[10px] text-[var(--text-dim)] shrink-0 ml-2">
                      {rf.hasLocalCopy ? 'REOPEN' : rf.lastToolSlug || 'INSPECT'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Matching Instruments */}
          <div className="p-3">
            <div className="mb-1.5 px-2 font-mono text-[10px] font-semibold uppercase tracking-widest text-[var(--text-dim)]">
              {query.trim()
                ? `Matching Instruments (${toolResults.length})`
                : 'Recent, Bookmarked & Flagship Instruments'}
            </div>
            {toolResults.length === 0 ? (
              <p className="px-2 py-6 text-center text-xs text-[var(--text-muted)]">
                No tools matched “{query}”. Toggle Copilot mode to synthesize a multi-step workflow.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-soft)]">
                {toolResults.map((tool, idx) => {
                  const studio = STUDIO_MAP[tool.studio];
                  const code = STUDIO_INDEX_CODE[tool.studio] ?? '00';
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
                      className={`flex w-full items-center justify-between px-3 py-2 text-left transition ${
                        isActive
                          ? 'bg-[var(--bg-control)] text-[var(--text-primary)]'
                          : 'hover:bg-[var(--bg-control)]/50 text-[var(--text-primary)]'
                      }`}
                    >
                      <div className="min-w-0 pr-3">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] text-[var(--text-dim)] tabular-nums">
                            {code}
                          </span>
                          <span className="text-sm font-medium">{tool.name}</span>
                          {isFav && <Bookmark className="h-3 w-3 fill-[var(--accent)] text-[var(--accent)]" />}
                          <span className="font-mono text-[10px] text-[var(--text-dim)]">
                            · {studio?.shortName}
                          </span>
                        </div>
                        <p className="truncate pl-6 text-xs text-[var(--text-muted)]">
                          {tool.description}
                        </p>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border)] bg-[var(--bg-control)] px-4 py-2 font-mono text-[10px] text-[var(--text-muted)]">
          <span>↑↓ Navigate · <CornerDownLeft className="inline h-3 w-3" /> Open · Esc Close</span>
          <span className="tabular-nums">{ALL_TOOLS.length} CLIENT-SIDE INSTRUMENTS</span>
        </div>
      </div>
    </div>
  );
};
