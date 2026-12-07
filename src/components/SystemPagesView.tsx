import React, { useEffect, useState } from 'react';
import {
  ShieldCheck, Trash2, HardDrive, CheckCircle2, XCircle, Star, FileClock,
  ArrowRight, BarChart3, History, Settings as SettingsIcon, GitCompare, Heart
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
import { STUDIOS } from '../data/studios';
import { ALL_TOOLS, getToolsByStudio, TOOL_BY_SLUG } from '../data/toolRegistry';
import { CHANGELOG_ENTRIES, COMPARISON_HUBS } from '../data/seoEngine';
import { WORKFLOW_TEMPLATES } from '../data/workflowsAndCopilot';
import { clearRecentFiles, eraseAllLocalData, getStorageUsage } from '../services/storage';
import { formatBytes } from '../services/download';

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
        <div className="aurora-card rounded-2xl p-6">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-500">
            <ShieldCheck className="h-4 w-4" />
            <span>Privacy & Local Storage Center</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
            Zero telemetry, zero server uploads, verifiable local storage.
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            OmniForge does not send files, analytics events, or prompts to any backend. All settings, pinned tools, saved workflows, and optional recent file copies live exclusively inside your browser origin.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="aurora-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
                <HardDrive className="h-4 w-4 text-cyan-400" />
                <span>Browser Origin Storage Meter</span>
              </div>
              <span className="font-mono text-xs text-slate-500">
                {formatBytes(storage.usageBytes)} / {storage.quotaBytes ? formatBytes(storage.quotaBytes) : 'Unknown'}
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400"
                style={{ width: `${Math.max(2, pct)}%` }}
              />
            </div>
            <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <div>Pinned tools in IndexedDB: {favorites.length}</div>
              <div>Recent file entries tracked: {recentFiles.length}</div>
              <div>Saved recent file copies enabled: {settings.keepFileCopies ? 'Yes (≤25 MB cap)' : 'No (metadata only)'}</div>
            </div>

            <div className="pt-2">
              {!confirmErase ? (
                <button
                  type="button"
                  onClick={() => setConfirmErase(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-500/20 dark:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Erase all local data</span>
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs">
                  <span className="text-rose-700 dark:text-rose-200 font-medium">
                    Confirm wiping all IndexedDB stores & local settings?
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
                    className="rounded-lg bg-rose-600 px-3 py-1 font-semibold text-white"
                  >
                    Yes, Erase Everything
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmErase(false)}
                    className="rounded-lg border border-slate-300 px-3 py-1 dark:border-slate-700"
                  >
                    Cancel
                  </button>
                </div>
              )}
              {eraseDone && (
                <p className="mt-2 text-xs text-emerald-500 font-medium">
                  All local IndexedDB tables and preferences have been erased.
                </p>
              )}
            </div>
          </div>

          <div className="aurora-card rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              On-Device Browser Engine Capabilities
            </h2>
            <div className="space-y-2">
              {capabilities.map((c) => (
                <div
                  key={c.name}
                  className="flex items-center justify-between rounded-xl border border-slate-200/70 px-3 py-2 text-xs dark:border-slate-800"
                >
                  <span className="text-slate-700 dark:text-slate-200">{c.name}</span>
                  {c.ok ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                  ) : (
                    <XCircle className="h-4 w-4 shrink-0 text-amber-500" />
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
    const themes: { id: ThemeMode; label: string }[] = [
      { id: 'dark', label: 'Dark (Obsidian Tide)' },
      { id: 'light', label: 'Light (Seafoam Paper)' },
      { id: 'system', label: 'Follow System' },
      { id: 'high-contrast', label: 'High Contrast (WCAG AAA)' },
    ];
    const densities: { id: DensityMode; label: string }[] = [
      { id: 'comfortable', label: 'Comfortable' },
      { id: 'compact', label: 'Compact (Pro)' },
    ];
    return (
      <div className="space-y-6">
        <div className="ot-panel p-6">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
            <SettingsIcon className="h-4 w-4" />
            <span>Workspace Settings</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-[var(--text-primary)]">
            Appearance, Language & Local Storage Controls
          </h1>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="ot-panel p-5 space-y-5">
            <div>
              <label className="text-xs font-semibold text-[var(--text-primary)]">
                Color Theme
              </label>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {themes.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onUpdateSettings({ theme: t.id })}
                    className={`rounded-xl border px-3 py-2 text-left text-xs font-medium transition ${
                      settings.theme === t.id
                        ? 'border-[var(--accent)] bg-[var(--bg-control)] text-[var(--accent)]'
                        : 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-[var(--text-primary)]">
                Interface Density
              </label>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {densities.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onUpdateSettings({ density: d.id })}
                    className={`rounded-xl border px-3 py-2 text-left text-xs font-medium transition ${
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
              <label className="text-xs font-semibold text-[var(--text-primary)]">
                Interface Language (6 locales)
              </label>
              <select
                value={settings.locale}
                onChange={(e) => onUpdateSettings({ locale: e.target.value as LocaleCode })}
                className="ot-control mt-2 w-full rounded-xl px-3 py-2 text-xs"
              >
                {(Object.keys(LOCALE_LABELS) as LocaleCode[]).map((code) => (
                  <option key={code} value={code}>
                    {LOCALE_LABELS[code]} ({code.toUpperCase()})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="aurora-card rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Privacy & Security Defaults
            </h2>
            <label className="flex items-start justify-between gap-3 rounded-xl border border-slate-200/70 p-3 text-xs dark:border-slate-800">
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  Remember recent file metadata
                </div>
                <div className="text-slate-500">Stores filename, size, and last opened tool locally.</div>
              </div>
              <input
                type="checkbox"
                checked={settings.rememberRecentFiles}
                onChange={(e) => onUpdateSettings({ rememberRecentFiles: e.target.checked })}
                className="mt-1 accent-cyan-400"
              />
            </label>

            <label className="flex items-start justify-between gap-3 rounded-xl border border-slate-200/70 p-3 text-xs dark:border-slate-800">
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  Keep local file copies for 1-click reopen (≤25 MB)
                </div>
                <div className="text-slate-500">Off by default. Stores blob inside IndexedDB when enabled.</div>
              </div>
              <input
                type="checkbox"
                checked={settings.keepFileCopies}
                onChange={(e) => onUpdateSettings({ keepFileCopies: e.target.checked })}
                className="mt-1 accent-cyan-400"
              />
            </label>

            <label className="flex items-start justify-between gap-3 rounded-xl border border-slate-200/70 p-3 text-xs dark:border-slate-800">
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  Allow remote images inside Markdown preview
                </div>
                <div className="text-slate-500">Off by default to prevent third-party IP tracking pixels.</div>
              </div>
              <input
                type="checkbox"
                checked={settings.allowRemoteMarkdownImages}
                onChange={(e) => onUpdateSettings({ allowRemoteMarkdownImages: e.target.checked })}
                className="mt-1 accent-cyan-400"
              />
            </label>
          </div>
        </div>
      </div>
    );
  }

  if (viewType === 'compare') {
    return (
      <div className="space-y-6">
        <div className="aurora-card rounded-2xl p-6">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-400">
            <GitCompare className="h-4 w-4" />
            <span>Compare & Technical Guides</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
            Honest comparisons: Local Browser Processing vs Desktop & Cloud SaaS
          </h1>
        </div>

        <div className="space-y-6">
          {COMPARISON_HUBS.map((hub) => (
            <div key={hub.id} className="aurora-card rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">{hub.title}</h2>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{hub.summary}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenTool(hub.recommendedSlug)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950"
                >
                  <span>Try Recommended Tool</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <th className="py-2 pr-4">Approach</th>
                      <th className="py-2 pr-4">Privacy</th>
                      <th className="py-2 pr-4">Offline Support</th>
                      <th className="py-2 pr-4">Cost & Limits</th>
                      <th className="py-2">Verdict</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                    {hub.rows.map((r) => (
                      <tr key={r.approach}>
                        <td className="py-2.5 pr-4 font-semibold text-slate-900 dark:text-white">{r.approach}</td>
                        <td className="py-2.5 pr-4">{r.privacy}</td>
                        <td className="py-2.5 pr-4">{r.offline}</td>
                        <td className="py-2.5 pr-4">{r.cost}</td>
                        <td className="py-2.5 text-slate-600 dark:text-slate-300">{r.verdict}</td>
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
        <div className="aurora-card rounded-2xl p-6">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-400">
            <BarChart3 className="h-4 w-4" />
            <span>Platform Statistics & Architecture Facts</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
            OmniForge Catalog Coverage ({ALL_TOOLS.length} Local Tools across {STUDIOS.length} Studios)
          </h1>
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200/70 p-4 dark:border-slate-800">
              <div className="text-2xl font-bold text-cyan-400">{ALL_TOOLS.length}</div>
              <div className="text-xs text-slate-500">Client-Side Tools</div>
            </div>
            <div className="rounded-xl border border-slate-200/70 p-4 dark:border-slate-800">
              <div className="text-2xl font-bold text-violet-400">{STUDIOS.length}</div>
              <div className="text-xs text-slate-500">Mega-Studios</div>
            </div>
            <div className="rounded-xl border border-slate-200/70 p-4 dark:border-slate-800">
              <div className="text-2xl font-bold text-emerald-400">{aiCount} / {batchCount}</div>
              <div className="text-xs text-slate-500">On-Device AI / Batch Tools</div>
            </div>
            <div className="rounded-xl border border-slate-200/70 p-4 dark:border-slate-800">
              <div className="text-2xl font-bold text-amber-400">{WORKFLOW_TEMPLATES.length}</div>
              <div className="text-xs text-slate-500">Workflow Templates</div>
            </div>
          </div>
        </div>

        <div className="aurora-card rounded-2xl p-6">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Studio-by-Studio Breakdown
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {STUDIOS.map((st) => {
              const count = getToolsByStudio(st.id).length;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => onOpenStudio(st.id)}
                  className="flex items-center justify-between rounded-xl border border-slate-200/70 p-3.5 text-left hover:border-cyan-400 dark:border-slate-800"
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">{st.name}</div>
                    <div className="text-xs text-slate-500">{st.flagshipTools.slice(0, 2).join(', ')}</div>
                  </div>
                  <span className="font-mono text-sm font-bold text-cyan-400">{count}</span>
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
        <div className="aurora-card rounded-2xl p-6">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-400">
            <History className="h-4 w-4" />
            <span>Changelog & Release Notes</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
            OmniForge Releases
          </h1>
        </div>
        {CHANGELOG_ENTRIES.map((entry) => (
          <div key={entry.version} className="aurora-card rounded-2xl p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">{entry.title}</h2>
              <span className="font-mono text-xs text-cyan-400">
                v{entry.version} · {entry.date}
              </span>
            </div>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
              {entry.highlights.map((h) => (
                <li key={h} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-emerald-500" />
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
        <div className="aurora-card rounded-2xl p-6">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-400">
            <Star className="h-4 w-4" />
            <span>Pinned Favorites ({pinnedTools.length})</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
            Your Quick-Access Local Tools
          </h1>
        </div>

        {pinnedTools.length === 0 ? (
          <div className="aurora-card rounded-2xl p-8 text-center text-sm text-slate-500">
            No pinned tools yet. Open any tool and click “Pin Tool” to add it here.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {pinnedTools.map((t) => (
              <div
                key={t.slug}
                className="aurora-card flex items-start justify-between rounded-2xl p-4"
              >
                <button
                  type="button"
                  onClick={() => onOpenTool(t.slug)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="text-sm font-semibold text-slate-900 hover:text-cyan-400 dark:text-white">
                    {t.name}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                    {t.description}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleFavorite(t.slug)}
                  className="ml-2 p-1 text-amber-400"
                  aria-label="Unpin tool"
                >
                  <Star className="h-4 w-4 fill-amber-400" />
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
      <div className="aurora-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-400">
            <FileClock className="h-4 w-4" />
            <span>Recent Local Files ({recentFiles.length})</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
            Recent Files Processed on This Device
          </h1>
        </div>
        {recentFiles.length > 0 && (
          <button
            type="button"
            onClick={async () => {
              await clearRecentFiles();
              onRefreshRecentFiles();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 px-3 py-2 text-xs font-semibold text-rose-500 hover:bg-rose-500/10"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear Recent Files</span>
          </button>
        )}
      </div>

      {recentFiles.length === 0 ? (
        <div className="aurora-card rounded-2xl p-8 text-center text-sm text-slate-500">
          No recent files recorded yet. Open or drop any file to work locally.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {recentFiles.map((rf) => (
            <div
              key={rf.id}
              className="aurora-card flex items-center justify-between gap-3 rounded-2xl p-4"
            >
              <div className="flex items-center gap-3 min-w-0">
                {rf.thumbnailDataUrl ? (
                  <img
                    src={rf.thumbnailDataUrl}
                    alt={rf.name}
                    className="h-11 w-11 rounded-lg object-cover shrink-0"
                  />
                ) : (
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-cyan-500/10 text-xs font-mono text-cyan-400">
                    {rf.name.split('.').pop()?.toUpperCase() || 'FILE'}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                    {rf.name}
                  </div>
                  <div className="text-xs text-slate-500">
                    {formatBytes(rf.size)} · {rf.lastToolSlug || 'file-inspector'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onReopenRecentFile(rf)}
                className="inline-flex items-center gap-1 rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-500 shrink-0"
              >
                <span>{rf.hasLocalCopy ? 'Reopen Copy' : 'Open Tool'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Non-tracking support banner */}
      <div className="aurora-card flex items-center justify-between rounded-2xl p-4 text-xs text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <Heart className="h-3.5 w-3.5 text-rose-400" />
          <span>OmniForge runs 100% locally with zero file tracking or ad scripts.</span>
        </span>
      </div>
    </div>
  );
};
