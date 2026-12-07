import React, { useEffect, useState } from 'react';
import {
  ShieldCheck, Trash2, HardDrive, CheckCircle2, XCircle, Bookmark, FileClock,
  ArrowRight, BarChart3, History, Settings as SettingsIcon, GitCompare
} from 'lucide-react';
import {
  DensityMode,
  LocaleCode,
  RecentFileRecord,
  StudioId,
  ThemeMode,
  UserSettings,
} from '../types/omniforge';
import { LOCALE_LABELS } from '../data/i18n';
import { STUDIOS, STUDIO_INDEX_CODE } from '../data/studios';
import { ALL_TOOLS, getToolsByStudio, TOOL_BY_SLUG } from '../data/toolRegistry';
import { CHANGELOG_ENTRIES, COMPARISON_HUBS } from '../data/seoEngine';
import { WORKFLOW_TEMPLATES } from '../data/workflowsAndCopilot';
import { clearRecentFiles, eraseAllLocalData, getStorageUsage } from '../services/storage';
import { formatBytes } from '../services/download';
import { EmptyState } from './ui/WorkshopPrimitives';

interface Props {
  viewType: 'privacy' | 'settings' | 'compare' | 'stats' | 'changelog' | 'favorites' | 'recent';
  settings: UserSettings;
  favorites: string[];
  recentFiles: RecentFileRecord[];
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onEraseAllDone: () => void;
  onOpenTool: (slug: string) => void;
  onOpenStudio: (studioId: StudioId) => void;
  onToggleFavorite: (slug: string) => void;
  onReopenRecentFile: (rec: RecentFileRecord) => void;
  onRefreshRecentFiles: () => void;
}

export const SystemPagesView: React.FC<Props> = ({
  viewType,
  settings,
  favorites,
  recentFiles,
  onUpdateSettings,
  onEraseAllDone,
  onOpenTool,
  onOpenStudio,
  onToggleFavorite,
  onReopenRecentFile,
  onRefreshRecentFiles,
}) => {
  const [storage, setStorage] = useState({ usageBytes: 0, quotaBytes: 0 });
  const [confirmErase, setConfirmErase] = useState(false);
  const [eraseDone, setEraseDone] = useState(false);

  useEffect(() => {
    if (viewType === 'privacy') {
      getStorageUsage().then(setStorage);
    }
  }, [viewType]);

  const capabilities = [
    { name: 'Web Crypto API (AES-256-GCM / SHA / RSA / ECDSA)', ok: typeof crypto !== 'undefined' && Boolean(crypto.subtle) },
    { name: 'Web Workers & Offscreen PDF/Media Processing', ok: typeof Worker !== 'undefined' },
    { name: 'IndexedDB Local Vault & Workflows', ok: typeof indexedDB !== 'undefined' },
    { name: 'WebRTC DataChannel P2P Transfer', ok: typeof RTCPeerConnection !== 'undefined' },
    { name: 'Web Audio API DSP Engine', ok: typeof AudioContext !== 'undefined' },
    { name: 'File System Access Picker (Save directly to disk)', ok: 'showSaveFilePicker' in window },
    { name: 'BroadcastChannel Cross-Tab P2P Signaling', ok: typeof BroadcastChannel !== 'undefined' },
  ];

  if (viewType === 'privacy') {
    const pct = storage.quotaBytes
      ? Math.min(100, Math.round((storage.usageBytes / storage.quotaBytes) * 1000) / 10)
      : 0;
    return (
      <div className="space-y-6">
        <div className="of-sheet p-6">
          <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--status-ok)]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>PRIVACY &amp; ORIGIN STORAGE VAULT</span>
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-semibold text-[var(--text-primary)] sm:text-3xl">
            Zero telemetry, zero server uploads, verifiable local storage.
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-muted)]">
            OmniForge never transmits files, analytics events, or prompts to any external server. Preferences, bookmarks, saved workflows, and optional recent file copies live strictly inside this browser origin.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="of-sheet p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--border-soft)] pb-3">
              <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase text-[var(--text-primary)]">
                <HardDrive className="h-4 w-4 text-[var(--tech-blue)]" />
                <span>Browser Origin Storage Meter</span>
              </div>
              <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                {formatBytes(storage.usageBytes)} / {storage.quotaBytes ? formatBytes(storage.quotaBytes) : 'Unknown'}
              </span>
            </div>
            <div className="h-2.5 overflow-hidden border border-[var(--border)] bg-[var(--bg-control)]">
              <div
                className="h-full bg-[var(--accent)]"
                style={{ width: `${Math.max(2, pct)}%` }}
              />
            </div>
            <div className="space-y-1.5 font-mono text-xs text-[var(--text-muted)]">
              <div>Bookmarked instruments in IndexedDB: {favorites.length}</div>
              <div>Recent file records tracked: {recentFiles.length}</div>
              <div>Local file copies enabled: {settings.keepFileCopies ? 'YES (≤25 MB cap)' : 'NO (metadata only)'}</div>
            </div>

            <div className="pt-2">
              {!confirmErase ? (
                <button
                  type="button"
                  onClick={() => setConfirmErase(true)}
                  className="inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--status-err)]/50 bg-[var(--status-err)]/10 px-4 py-2 text-xs font-semibold text-[var(--status-err)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Erase all local data</span>
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2 border border-[var(--status-err)] bg-[var(--bg-card)] p-3 text-xs">
                  <span className="font-medium text-[var(--status-err)]">
                    Confirm wiping all IndexedDB stores &amp; local settings?
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await eraseAllLocalData();
                      setConfirmErase(false);
                      setEraseDone(true);
                      getStorageUsage().then(setStorage);
                      onEraseAllDone();
                    }}
                    className="bg-[var(--status-err)] px-3 py-1 font-semibold text-white"
                  >
                    Yes, Erase Everything
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmErase(false)}
                    className="of-control px-3 py-1"
                  >
                    Cancel
                  </button>
                </div>
              )}
              {eraseDone && (
                <p className="mt-2 font-mono text-xs text-[var(--status-ok)] font-medium">
                  All local IndexedDB tables and preferences have been erased.
                </p>
              )}
            </div>
          </div>

          <div className="of-sheet p-5 space-y-3">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              Browser Runtime Capabilities
            </h2>
            <div className="divide-y divide-[var(--border-soft)] border border-[var(--border)] bg-[var(--bg-card)]">
              {capabilities.map((c) => (
                <div
                  key={c.name}
                  className="flex items-center justify-between px-3 py-2.5 text-xs"
                >
                  <span className="text-[var(--text-primary)]">{c.name}</span>
                  {c.ok ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--status-ok)]" />
                  ) : (
                    <XCircle className="h-4 w-4 shrink-0 text-[var(--status-warn)]" />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (viewType === 'settings') {
    const themes: { id: ThemeMode; label: string; desc: string }[] = [
      { id: 'light', label: 'Warm Paper (Light)', desc: '#F4F1E9 archival paper' },
      { id: 'dark', label: 'Dark Graphite', desc: '#191B1A studio slate' },
      { id: 'system', label: 'Follow System', desc: 'Matches OS color scheme' },
      { id: 'high-contrast', label: 'High Contrast (AAA)', desc: 'Maximum ink contrast' },
    ];
    const densities: { id: DensityMode; label: string }[] = [
      { id: 'comfortable', label: 'Comfortable' },
      { id: 'compact', label: 'Compact (Dense)' },
    ];
    return (
      <div className="space-y-6">
        <div className="of-sheet p-6">
          <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
            <SettingsIcon className="h-3.5 w-3.5" />
            <span>WORKSHOP PREFERENCES</span>
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-semibold text-[var(--text-primary)] sm:text-3xl">
            Appearance, Language &amp; Local Storage Controls
          </h1>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="of-sheet p-5 space-y-5">
            <div>
              <label className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                Color Theme
              </label>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {themes.map((t) => {
                  const active = settings.theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onUpdateSettings({ theme: t.id })}
                      className={`border px-3 py-2.5 text-left transition ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--bg-control)] text-[var(--text-primary)]'
                          : 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <div className="text-xs font-semibold">{t.label}</div>
                      <div className="font-mono text-[10px] text-[var(--text-dim)]">{t.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                Interface Density
              </label>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {densities.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onUpdateSettings({ density: d.id })}
                    className={`border px-3 py-2 text-left text-xs font-medium transition ${
                      settings.density === d.id
                        ? 'border-[var(--accent)] bg-[var(--bg-control)] text-[var(--accent)]'
                        : 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                Interface Language (6 locales)
              </label>
              <select
                value={settings.locale}
                onChange={(e) => onUpdateSettings({ locale: e.target.value as LocaleCode })}
                className="of-control mt-2 w-full px-3 py-2 text-xs"
              >
                {(Object.keys(LOCALE_LABELS) as LocaleCode[]).map((code) => (
                  <option key={code} value={code}>
                    {LOCALE_LABELS[code]} ({code.toUpperCase()})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="of-sheet p-5 space-y-4">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              Privacy &amp; Security Defaults
            </h2>
            <div className="divide-y divide-[var(--border-soft)] border border-[var(--border)] bg-[var(--bg-card)]">
              <label className="flex items-start justify-between gap-3 p-3.5 text-xs cursor-pointer">
                <div>
                  <div className="font-semibold text-[var(--text-primary)]">
                    Remember recent file metadata
                  </div>
                  <div className="text-[var(--text-muted)]">Stores filename, size, and last opened tool locally.</div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.rememberRecentFiles}
                  onChange={(e) => onUpdateSettings({ rememberRecentFiles: e.target.checked })}
                  className="mt-1 accent-[var(--accent)]"
                />
              </label>

              <label className="flex items-start justify-between gap-3 p-3.5 text-xs cursor-pointer">
                <div>
                  <div className="font-semibold text-[var(--text-primary)]">
                    Keep local file copies for 1-click reopen (≤25 MB)
                  </div>
                  <div className="text-[var(--text-muted)]">Off by default. Stores blob inside IndexedDB when enabled.</div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.keepFileCopies}
                  onChange={(e) => onUpdateSettings({ keepFileCopies: e.target.checked })}
                  className="mt-1 accent-[var(--accent)]"
                />
              </label>

              <label className="flex items-start justify-between gap-3 p-3.5 text-xs cursor-pointer">
                <div>
                  <div className="font-semibold text-[var(--text-primary)]">
                    Allow remote images inside Markdown preview
                  </div>
                  <div className="text-[var(--text-muted)]">Off by default to block external tracking pixels.</div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.allowRemoteMarkdownImages}
                  onChange={(e) => onUpdateSettings({ allowRemoteMarkdownImages: e.target.checked })}
                  className="mt-1 accent-[var(--accent)]"
                />
              </label>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (viewType === 'compare') {
    return (
      <div className="space-y-6">
        <div className="of-sheet p-6">
          <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--tech-blue)]">
            <GitCompare className="h-3.5 w-3.5" />
            <span>TECHNICAL COMPARISONS &amp; GUIDES</span>
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-semibold text-[var(--text-primary)] sm:text-3xl">
            Local Browser Processing vs Desktop &amp; Cloud SaaS
          </h1>
        </div>

        <div className="space-y-6">
          {COMPARISON_HUBS.map((hub) => (
            <div key={hub.id} className="of-sheet p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-soft)] pb-3">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">{hub.title}</h2>
                  <p className="mt-1 text-sm text-[var(--text-muted)]">{hub.summary}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenTool(hub.recommendedSlug)}
                  className="of-cta inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold"
                >
                  <span>Try Recommended Tool</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border)] font-mono text-[10px] uppercase text-[var(--text-dim)]">
                      <th className="py-2 pr-4">Approach</th>
                      <th className="py-2 pr-4">Privacy</th>
                      <th className="py-2 pr-4">Offline Support</th>
                      <th className="py-2 pr-4">Cost &amp; Limits</th>
                      <th className="py-2">Verdict</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-soft)]">
                    {hub.rows.map((r) => (
                      <tr key={r.approach}>
                        <td className="py-2.5 pr-4 font-semibold text-[var(--text-primary)]">{r.approach}</td>
                        <td className="py-2.5 pr-4 text-[var(--text-muted)]">{r.privacy}</td>
                        <td className="py-2.5 pr-4 text-[var(--text-muted)]">{r.offline}</td>
                        <td className="py-2.5 pr-4 text-[var(--text-muted)]">{r.cost}</td>
                        <td className="py-2.5 text-[var(--text-primary)]">{r.verdict}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (viewType === 'stats') {
    const aiCount = ALL_TOOLS.filter((t) => t.isAI).length;
    const batchCount = ALL_TOOLS.filter((t) => t.batchSupported).length;
    return (
      <div className="space-y-6">
        <div className="of-sheet p-6 space-y-5">
          <div>
            <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--tech-blue)]">
              <BarChart3 className="h-3.5 w-3.5" />
              <span>CATALOG TELEMETRY &amp; ARCHITECTURE</span>
            </div>
            <h1 className="mt-1.5 font-display text-2xl font-semibold text-[var(--text-primary)] sm:text-3xl">
              {ALL_TOOLS.length} Client-Side Instruments across {STUDIOS.length} Studios
            </h1>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="border border-[var(--border)] bg-[var(--bg-card)] p-4">
              <div className="font-mono text-2xl font-bold text-[var(--accent)] tabular-nums">{ALL_TOOLS.length}</div>
              <div className="mt-1 font-mono text-[11px] uppercase text-[var(--text-dim)]">Client-Side Tools</div>
            </div>
            <div className="border border-[var(--border)] bg-[var(--bg-card)] p-4">
              <div className="font-mono text-2xl font-bold text-[var(--tech-blue)] tabular-nums">{STUDIOS.length}</div>
              <div className="mt-1 font-mono text-[11px] uppercase text-[var(--text-dim)]">Studios</div>
            </div>
            <div className="border border-[var(--border)] bg-[var(--bg-card)] p-4">
              <div className="font-mono text-2xl font-bold text-[var(--status-ok)] tabular-nums">{aiCount} / {batchCount}</div>
              <div className="mt-1 font-mono text-[11px] uppercase text-[var(--text-dim)]">AI / Batch Tools</div>
            </div>
            <div className="border border-[var(--border)] bg-[var(--bg-card)] p-4">
              <div className="font-mono text-2xl font-bold text-[var(--text-primary)] tabular-nums">{WORKFLOW_TEMPLATES.length}</div>
              <div className="mt-1 font-mono text-[11px] uppercase text-[var(--text-dim)]">Workflows</div>
            </div>
          </div>
        </div>

        <div className="of-sheet p-6 space-y-4">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
            Studio-by-Studio Breakdown
          </h2>
          <div className="divide-y divide-[var(--border-soft)] border border-[var(--border)] bg-[var(--bg-card)]">
            {STUDIOS.map((st) => {
              const count = getToolsByStudio(st.id).length;
              const code = STUDIO_INDEX_CODE[st.id] ?? '00';
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => onOpenStudio(st.id)}
                  className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-[var(--bg-control)]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-xs text-[var(--text-dim)] tabular-nums">{code}</span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--text-primary)]">{st.name}</div>
                      <div className="truncate font-mono text-[11px] text-[var(--text-muted)]">{st.flagshipTools.slice(0, 3).join(' · ')}</div>
                    </div>
                  </div>
                  <span className="font-mono text-sm font-bold text-[var(--accent)] tabular-nums">{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (viewType === 'changelog') {
    return (
      <div className="space-y-6">
        <div className="of-sheet p-6">
          <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--tech-blue)]">
            <History className="h-3.5 w-3.5" />
            <span>CHANGELOG &amp; RELEASE ARCHIVE</span>
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-semibold text-[var(--text-primary)] sm:text-3xl">
            OmniForge Releases
          </h1>
        </div>
        {CHANGELOG_ENTRIES.map((entry) => (
          <div key={entry.version} className="of-sheet p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-soft)] pb-3">
              <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">{entry.title}</h2>
              <span className="font-mono text-xs text-[var(--accent)]">
                v{entry.version} · {entry.date}
              </span>
            </div>
            <ul className="space-y-2 text-sm text-[var(--text-muted)]">
              {entry.highlights.map((h) => (
                <li key={h} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-[var(--status-ok)]" />
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    );
  }

  if (viewType === 'favorites') {
    const pinnedTools = favorites.map((s) => TOOL_BY_SLUG[s]).filter(Boolean);
    return (
      <div className="space-y-6">
        <div className="of-sheet p-6">
          <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
            <Bookmark className="h-3.5 w-3.5" />
            <span>BOOKMARKED INSTRUMENTS ({pinnedTools.length})</span>
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-semibold text-[var(--text-primary)] sm:text-3xl">
            Quick-Access Workshop Bench
          </h1>
        </div>

        {pinnedTools.length === 0 ? (
          <EmptyState
            icon={Bookmark}
            title="No bookmarked instruments yet"
            description="Bookmark any tool from the catalog or workspace masthead to keep it pinned here."
          />
        ) : (
          <div className="of-sheet divide-y divide-[var(--border-soft)]">
            {pinnedTools.map((t, idx) => (
              <div
                key={t.slug}
                className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--bg-control)]/60"
              >
                <button
                  type="button"
                  onClick={() => onOpenTool(t.slug)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <span className="font-mono text-xs text-[var(--text-dim)] tabular-nums w-6">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--accent)]">
                      {t.name}
                    </div>
                    <p className="truncate text-xs text-[var(--text-muted)]">
                      {t.description}
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleFavorite(t.slug)}
                  className="p-1.5 text-[var(--accent)]"
                  aria-label="Remove bookmark"
                >
                  <Bookmark className="h-4 w-4 fill-current" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // recent
  return (
    <div className="space-y-6">
      <div className="of-sheet flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--tech-blue)]">
            <FileClock className="h-3.5 w-3.5" />
            <span>RECENT LOCAL FILES ({recentFiles.length})</span>
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-semibold text-[var(--text-primary)] sm:text-3xl">
            Files Processed on This Device
          </h1>
        </div>
        {recentFiles.length > 0 && (
          <button
            type="button"
            onClick={async () => {
              await clearRecentFiles();
              onRefreshRecentFiles();
            }}
            className="inline-flex items-center gap-1.5 border border-[var(--status-err)]/50 px-3 py-2 font-mono text-xs font-semibold text-[var(--status-err)] hover:bg-[var(--status-err)]/10"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear Recent Files</span>
          </button>
        )}
      </div>

      {recentFiles.length === 0 ? (
        <EmptyState
          icon={FileClock}
          title="No recent files recorded"
          description="Drop or open any file in OmniForge to keep local session references."
        />
      ) : (
        <div className="of-sheet divide-y divide-[var(--border-soft)]">
          {recentFiles.map((rf) => (
            <div
              key={rf.id}
              className="flex items-center justify-between gap-3 px-4 py-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                {rf.thumbnailDataUrl ? (
                  <img
                    src={rf.thumbnailDataUrl}
                    alt={rf.name}
                    className="h-10 w-10 border border-[var(--border)] object-cover shrink-0"
                  />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-[var(--border)] bg-[var(--bg-control)] font-mono text-[10px] font-semibold text-[var(--tech-blue)]">
                    {rf.name.split('.').pop()?.toUpperCase() || 'FILE'}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-[var(--text-primary)]">
                    {rf.name}
                  </div>
                  <div className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                    {formatBytes(rf.size)} · {rf.lastToolSlug || 'file-inspector'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onReopenRecentFile(rf)}
                className="of-control inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-xs font-semibold shrink-0"
              >
                <span>{rf.hasLocalCopy ? 'Reopen Copy' : 'Open Tool'}</span>
                <ArrowRight className="h-3.5 w-3.5 text-[var(--accent)]" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
