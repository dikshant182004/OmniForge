import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search, Workflow, Sparkles, Radio, Bookmark, FileClock, Settings, BarChart3,
  GitCompare, History, PanelLeftClose, PanelLeftOpen, Sun, Moon, Contrast,
  FolderOpen, ArrowRight, Menu, X, Cpu, ShieldCheck, UploadCloud,
  ChevronLeft, ChevronRight, LayoutList, LayoutGrid, Compass
} from 'lucide-react';
import {
  AppView,
  PipelineArtifact,
  PipelineStep,
  RecentFileRecord,
  StudioId,
  ToolDefinition,
  UserSettings,
  WorkflowDefinition,
} from './types/omniforge';
import { I18N, LOCALE_LABELS } from './data/i18n';
import { STUDIOS, STUDIO_INDEX_CODE, STUDIO_MAP } from './data/studios';
import {
  ALL_TOOLS,
  CURATED_MOST_USED_SLUGS,
  detectToolsForFile,
  getToolsByStudio,
  TOOL_BY_SLUG,
} from './data/toolRegistry';
import { WORKFLOW_TEMPLATES } from './data/workflowsAndCopilot';
import { buildToolSEO, syncHeadMetadata } from './data/seoEngine';
import {
  DEFAULT_SETTINGS,
  getFavorites,
  getRecentFiles,
  getRecentTools,
  getStoredFileCopy,
  loadSettings,
  recordRecentFile,
  recordRecentTool,
  saveSettings,
  toggleFavorite,
} from './services/storage';
import { artifactToFile, formatBytes } from './services/download';
import { OfflineBanner } from './components/OfflineBanner';
import { PWAInstallButton } from './components/PWAInstallButton';
import { UniversalDropZone } from './components/UniversalDropZone';
import { CommandPalette } from './components/CommandPalette';
import { ToolWorkspaceView } from './components/ToolWorkspaceView';
import { WorkflowEngineView, decodeWorkflowFromBase64Url } from './components/WorkflowEngineView';
import { CopilotView } from './components/CopilotView';
import { P2PShareView } from './components/P2PShareView';
import { SystemPagesView } from './components/SystemPagesView';
import { StudioIcon } from './components/StudioIcon';
import { ToolCard } from './components/ToolCard';
import { StudioView } from './components/StudioView';
import { CountUpStat } from './components/CountUpStat';
import { QaDashboardView } from './components/QaDashboardView';
import { EmptyState, SectionHeader, SpecRow } from './components/ui/WorkshopPrimitives';

const TOOLS_PER_PAGE = 16;

function parseHashToView(): AppView {
  if (typeof window === 'undefined') return { type: 'home' };
  const params = new URLSearchParams(window.location.search);
  if (params.get('wf')) return { type: 'workflows' };
  if (window.location.pathname === '/qa') return { type: 'qa' };

  const hash = window.location.hash.replace(/^#/, '');
  if (!hash || hash === '/' || hash === 'home') return { type: 'home' };
  if (hash === 'qa') return { type: 'qa' };
  if (hash.startsWith('tool/')) {
    const slug = decodeURIComponent(hash.slice(5));
    if (TOOL_BY_SLUG[slug]) return { type: 'tool', slug };
  }
  if (hash.startsWith('studio/')) {
    const id = hash.slice(7) as StudioId;
    if (STUDIO_MAP[id]) return { type: 'studio', studioId: id };
  }
  if (hash.startsWith('workflows')) return { type: 'workflows' };
  if (hash.startsWith('copilot')) return { type: 'copilot' };
  if (hash.startsWith('p2p')) return { type: 'p2p' };
  if (hash === 'favorites') return { type: 'favorites' };
  if (hash === 'recent') return { type: 'recent' };
  if (hash === 'compare') return { type: 'compare' };
  if (hash === 'privacy') return { type: 'privacy' };
  if (hash === 'stats') return { type: 'stats' };
  if (hash === 'changelog') return { type: 'changelog' };
  if (hash === 'settings') return { type: 'settings' };
  return { type: 'home' };
}

function viewToHash(view: AppView): string {
  switch (view.type) {
    case 'home': return '#home';
    case 'studio': return `#studio/${view.studioId}`;
    case 'tool': return `#tool/${view.slug}`;
    case 'workflows': return '#workflows';
    case 'copilot': return '#copilot';
    case 'p2p': return '#p2p';
    case 'favorites': return '#favorites';
    case 'recent': return '#recent';
    case 'compare': return '#compare';
    case 'privacy': return '#privacy';
    case 'stats': return '#stats';
    case 'changelog': return '#changelog';
    case 'settings': return '#settings';
    case 'qa': return '#qa';
  }
}

export default function App() {
  const [settings, setSettings] = useState<UserSettings>(() => loadSettings());
  const [view, setView] = useState<AppView>(() => parseHashToView());
  const [favorites, setFavorites] = useState<string[]>([]);
  const [recentTools, setRecentTools] = useState<string[]>([]);
  const [recentFiles, setRecentFiles] = useState<RecentFileRecord[]>([]);

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [activeFile, setActiveFile] = useState<File | null>(null);
  const [pipelineSteps, setPipelineSteps] = useState<PipelineStep[]>([]);
  const [sharedWorkflow, setSharedWorkflow] = useState<WorkflowDefinition | null>(() => {
    if (typeof window === 'undefined') return null;
    const wfParam = new URLSearchParams(window.location.search).get('wf');
    return wfParam ? decodeWorkflowFromBase64Url(wfParam) : null;
  });
  const [workflowArtifacts, setWorkflowArtifacts] = useState<PipelineArtifact[]>([]);
  const [copilotGoal, setCopilotGoal] = useState<string | undefined>(undefined);

  // Home Index filters, view mode & pagination
  const [exploreQuery, setExploreQuery] = useState('');
  const [exploreStudio, setExploreStudio] = useState<StudioId | 'all'>('all');
  const [explorePage, setExplorePage] = useState(1);
  const [homeIndexLayout, setHomeIndexLayout] = useState<'row' | 'card'>('row');
  const [workbenchDragging, setWorkbenchDragging] = useState(false);

  const [toast, setToast] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const explorePanelRef = useRef<HTMLElement>(null);
  const strings = I18N[settings.locale] ?? I18N.en;

  // Apply Theme & Density classes cleanly
  useEffect(() => {
    const root = document.documentElement;
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isDark =
      settings.theme === 'dark' ||
      (settings.theme === 'system' && prefersDark);
    root.setAttribute('data-theme', settings.theme);
    root.classList.toggle('dark', isDark);
    root.classList.toggle('high-contrast', settings.theme === 'high-contrast');
    root.classList.toggle('density-compact', settings.density === 'compact');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', isDark ? '#191B1A' : '#F4F1E9');
    }
  }, [settings.theme, settings.density]);

  // Load IndexedDB state
  const reloadLocalLists = useCallback(async () => {
    const [fav, rt, rf] = await Promise.all([
      getFavorites(),
      getRecentTools(16),
      getRecentFiles(),
    ]);
    setFavorites(fav);
    setRecentTools(rt);
    setRecentFiles(rf);
  }, []);

  useEffect(() => {
    reloadLocalLists();
  }, [reloadLocalLists]);

  // Hash navigation listener
  useEffect(() => {
    const onHashChange = () => setView(parseHashToView());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // SEO / AEO / GEO Head Metadata sync on view or locale change
  useEffect(() => {
    if (view.type === 'qa') {
      syncHeadMetadata({
        title: 'QA Matrix — OmniForge Internal Verification',
        description: 'Internal QA evaluation dashboard for OmniForge tools.',
        locale: settings.locale,
        robots: 'noindex,nofollow',
      });
      return;
    }
    if (view.type === 'tool') {
      const tool = TOOL_BY_SLUG[view.slug];
      if (tool) {
        const seo = buildToolSEO(tool);
        syncHeadMetadata({
          title: seo.titleTag,
          description: seo.metaDescription,
          locale: settings.locale,
          robots: 'index,follow',
          jsonLd: seo.jsonLdGraph,
        });
        return;
      }
    }
    if (view.type === 'studio') {
      const studio = STUDIO_MAP[view.studioId];
      if (studio) {
        syncHeadMetadata({
          title: `${studio.name} — Local Browser Instruments | OmniForge`,
          description: `${studio.definition}`,
          locale: settings.locale,
          robots: 'index,follow',
        });
        return;
      }
    }
    syncHeadMetadata({
      title: `OmniForge — ${ALL_TOOLS.length}+ Local-First Digital Utility Instruments`,
      description:
        'Client-side digital utility workshop across 13 studios for PDFs, images, video, audio, data, developer tools, and encrypted workflows.',
      locale: settings.locale,
      robots: 'index,follow',
    });
  }, [view, settings.locale]);

  const navigateTo = useCallback((next: AppView) => {
    setView(next);
    setMobileNavOpen(false);
    const targetHash = viewToHash(next);
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Global keyboard shortcuts (Cmd/Ctrl+K, Cmd/Ctrl+O)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        fileInputRef.current?.click();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const updateSettings = (patch: Partial<UserSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const openTool = async (slug: string, file?: File | null, resetPipeline = false) => {
    const tool = TOOL_BY_SLUG[slug];
    if (!tool) return;
    if (resetPipeline) setPipelineSteps([]);
    if (file !== undefined) {
      setActiveFile(file);
      if (file) {
        const updatedRf = await recordRecentFile(file, slug, settings);
        setRecentFiles(updatedRf);
      }
    }
    await recordRecentTool(slug);
    setRecentTools(await getRecentTools(16));
    navigateTo({ type: 'tool', slug });
  };

  const handleUniversalFilePick = async (file: File, targetSlug?: string) => {
    const chosenSlug = targetSlug || detectToolsForFile(file)[0]?.slug || 'file-inspector';
    await openTool(chosenSlug, file, true);
    showToast(`Routed "${file.name}" locally to ${TOOL_BY_SLUG[chosenSlug]?.name ?? chosenSlug}.`);
  };

  const handleToggleFavorite = async (slug: string) => {
    const currentlyFav = favorites.includes(slug);
    const updated = await toggleFavorite(slug, currentlyFav);
    setFavorites(updated);
  };

  const handleArtifactProduced = (artifact: PipelineArtifact) => {
    setPipelineSteps((prev) => [
      ...prev,
      {
        id: artifact.id,
        toolSlug: artifact.sourceToolSlug,
        toolName: artifact.sourceToolName,
        artifact,
        timestamp: Date.now(),
      },
    ]);
  };

  const handleSendToTool = (slug: string, artifact: PipelineArtifact) => {
    const f = artifactToFile(artifact);
    openTool(slug, f, false);
    showToast(`Handed "${artifact.name}" directly to ${TOOL_BY_SLUG[slug]?.name ?? slug}.`);
  };

  const handlePushToWorkflow = (artifact: PipelineArtifact) => {
    setWorkflowArtifacts([artifact]);
    navigateTo({ type: 'workflows' });
    showToast(`Loaded "${artifact.name}" into Workflow Engine.`);
  };

  const handleRevertPipelineStep = (idx: number) => {
    const step = pipelineSteps[idx];
    if (!step) return;
    setPipelineSteps((prev) => prev.slice(0, idx + 1));
    const f = artifactToFile(step.artifact);
    openTool(step.toolSlug, f, false);
  };

  const handleReopenRecentFile = async (rec: RecentFileRecord) => {
    const copy = rec.hasLocalCopy ? await getStoredFileCopy(rec.id) : null;
    const slug = rec.lastToolSlug && TOOL_BY_SLUG[rec.lastToolSlug] ? rec.lastToolSlug : 'file-inspector';
    await openTool(slug, copy, true);
    if (!copy) {
      showToast(`Opened ${TOOL_BY_SLUG[slug]?.name}. Drop "${rec.name}" to process it again.`);
    }
  };

  const cycleTheme = () => {
    const order: UserSettings['theme'][] = ['light', 'dark', 'high-contrast'];
    const idx = order.indexOf(settings.theme);
    updateSettings({ theme: order[(idx + 1) % order.length] });
  };

  // Home Index filtering + ordering
  const exploreTools = useMemo(() => {
    let base: ToolDefinition[];
    if (exploreStudio === 'all') {
      const curatedSet = new Set(CURATED_MOST_USED_SLUGS);
      const curated = CURATED_MOST_USED_SLUGS.map((s) => TOOL_BY_SLUG[s]).filter(Boolean);
      const rest = ALL_TOOLS.filter((t) => !curatedSet.has(t.slug));
      base = [...curated, ...rest];
    } else {
      base = getToolsByStudio(exploreStudio);
    }

    const q = exploreQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.slug.toLowerCase().includes(q) ||
        t.keywords.some((k) => k.toLowerCase().includes(q)) ||
        t.accepts.some((a) => a.toLowerCase().includes(q)) ||
        t.outputs.some((o) => o.toLowerCase().includes(q))
    );
  }, [exploreQuery, exploreStudio]);

  const totalExplorePages = Math.max(1, Math.ceil(exploreTools.length / TOOLS_PER_PAGE));
  const safeExplorePage = Math.min(explorePage, totalExplorePages);
  const pagedExploreTools = useMemo(() => {
    const start = (safeExplorePage - 1) * TOOLS_PER_PAGE;
    return exploreTools.slice(start, start + TOOLS_PER_PAGE);
  }, [exploreTools, safeExplorePage]);

  const featuredShowcaseTools = useMemo(() => {
    return ['pdf-studio', 'photo-editor', 'csv-studio', 'encrypt-file']
      .map((s) => TOOL_BY_SLUG[s])
      .filter(Boolean);
  }, []);

  const activeStudio = view.type === 'studio' ? STUDIO_MAP[view.studioId] : null;
  const sidebarCollapsed = settings.sidebarCollapsed;

  const renderPaginationButtons = (
    page: number,
    totalPages: number,
    onChangePage: (p: number) => void
  ) => {
    const pages: (number | 'ellipsis')[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (page > 3) pages.push('ellipsis');
      const start = Math.max(2, page - 1);
      const end = Math.min(totalPages - 1, page + 1);
      for (let i = start; i <= end; i++) pages.push(i);
      if (page < totalPages - 2) pages.push('ellipsis');
      pages.push(totalPages);
    }

    return (
      <div className="flex flex-wrap items-center gap-1">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onChangePage(Math.max(1, page - 1))}
          className="of-control inline-flex items-center gap-1 px-2.5 py-1.5 font-mono text-[11px] font-medium disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span>Prev</span>
        </button>
        {pages.map((p, idx) =>
          p === 'ellipsis' ? (
            <span key={`el-${idx}`} className="px-1.5 font-mono text-xs text-[var(--text-dim)]">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onChangePage(p)}
              aria-current={p === page ? 'page' : undefined}
              className={`min-w-[30px] border px-2 py-1.5 font-mono text-[11px] font-medium tabular-nums transition ${
                p === page
                  ? 'border-[var(--accent)] bg-[var(--accent-cta-bg)] text-[var(--accent-cta-text)]'
                  : 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              }`}
            >
              {p}
            </button>
          )
        )}
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onChangePage(Math.min(totalPages, page + 1))}
          className="of-control inline-flex items-center gap-1 px-2.5 py-1.5 font-mono text-[11px] font-medium disabled:opacity-40"
        >
          <span>Next</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between p-3">
      <div className="space-y-5 overflow-y-auto pr-1">
        {/* Core Workshop Destinations */}
        <div className="space-y-0.5">
          {!sidebarCollapsed && (
            <div className="mb-1.5 px-2 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-dim)]">
              Workshop
            </div>
          )}
          {[
            { id: 'home', label: strings.home, icon: <Compass className="h-3.5 w-3.5" />, active: view.type === 'home' },
            { id: 'workflows', label: strings.workflows, icon: <Workflow className="h-3.5 w-3.5" />, active: view.type === 'workflows' },
            { id: 'copilot', label: strings.aiCopilot, icon: <Cpu className="h-3.5 w-3.5" />, active: view.type === 'copilot' },
            { id: 'p2p', label: strings.p2pShare, icon: <Radio className="h-3.5 w-3.5" />, active: view.type === 'p2p' },
            { id: 'favorites', label: `${strings.favorites}${favorites.length ? ` (${favorites.length})` : ''}`, icon: <Bookmark className="h-3.5 w-3.5" />, active: view.type === 'favorites' },
            { id: 'recent', label: strings.recentFiles, icon: <FileClock className="h-3.5 w-3.5" />, active: view.type === 'recent' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateTo({ type: item.id as AppView['type'] } as AppView)}
              title={item.label}
              className={`flex w-full items-center gap-2.5 rounded-[3px] px-2.5 py-2 text-xs font-medium transition ${
                item.active
                  ? 'border border-[var(--border-strong)] bg-[var(--bg-control)] text-[var(--text-primary)] font-semibold'
                  : 'border border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-control)]/60 hover:text-[var(--text-primary)]'
              }`}
            >
              <span className={`shrink-0 ${item.active ? 'text-[var(--accent)]' : 'text-[var(--tech-blue)]'}`}>
                {item.icon}
              </span>
              {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
            </button>
          ))}
        </div>

        {/* 13 Numbered Studios */}
        <div>
          {!sidebarCollapsed && (
            <div className="mb-1.5 px-2 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-dim)]">
              Studios (01–13)
            </div>
          )}
          <div className="space-y-0.5">
            {STUDIOS.map((st) => {
              const active = view.type === 'studio' && view.studioId === st.id;
              const code = STUDIO_INDEX_CODE[st.id] ?? '00';
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => navigateTo({ type: 'studio', studioId: st.id })}
                  title={st.name}
                  className={`flex w-full items-center justify-between rounded-[3px] px-2.5 py-1.5 text-xs transition ${
                    active
                      ? 'border border-[var(--border-strong)] bg-[var(--bg-control)] font-semibold text-[var(--text-primary)]'
                      : 'border border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-control)]/60 hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {!sidebarCollapsed && (
                      <span className="font-mono text-[10px] text-[var(--text-dim)] tabular-nums shrink-0">
                        {code}
                      </span>
                    )}
                    <span className="shrink-0" style={{ color: st.signatureAccent }}>
                      <StudioIcon name={st.iconName} className="h-3.5 w-3.5" />
                    </span>
                    {!sidebarCollapsed && <span className="truncate">{st.shortName}</span>}
                  </span>
                  {!sidebarCollapsed && (
                    <span className="font-mono text-[10px] text-[var(--text-dim)] tabular-nums">
                      {getToolsByStudio(st.id).length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* System Footer */}
      <div className="border-t border-[var(--border)] pt-3 space-y-0.5">
        {[
          { id: 'compare', label: strings.compareGuides, icon: <GitCompare className="h-3.5 w-3.5" /> },
          { id: 'stats', label: strings.statistics, icon: <BarChart3 className="h-3.5 w-3.5" /> },
          { id: 'privacy', label: strings.privacyCenter, icon: <ShieldCheck className="h-3.5 w-3.5 text-[var(--status-ok)]" /> },
          { id: 'changelog', label: strings.changelog, icon: <History className="h-3.5 w-3.5" /> },
          { id: 'settings', label: strings.settings, icon: <Settings className="h-3.5 w-3.5" /> },
        ].map((item) => {
          const active = view.type === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateTo({ type: item.id as AppView['type'] } as AppView)}
              title={item.label}
              className={`flex w-full items-center gap-2.5 rounded-[3px] px-2.5 py-1.5 text-xs transition ${
                active
                  ? 'bg-[var(--bg-control)] font-semibold text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)] hover:bg-[var(--bg-control)]/60 hover:text-[var(--text-primary)]'
              }`}
            >
              <span className="shrink-0">{item.icon}</span>
              {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-page)] text-[var(--text-primary)]">
      <OfflineBanner />
      <UniversalDropZone onRouteFileToTool={handleUniversalFilePick} />
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        favorites={favorites}
        recentTools={recentTools}
        recentFiles={recentFiles}
        onSelectTool={(slug) => openTool(slug, undefined, true)}
        onNavigateView={navigateTo}
        onLaunchCopilotGoal={(goal) => {
          setCopilotGoal(goal);
          navigateTo({ type: 'copilot' });
        }}
        onReopenRecentFile={handleReopenRecentFile}
        onChangeTheme={(theme) => updateSettings({ theme })}
      />

      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleUniversalFilePick(f);
          e.target.value = '';
        }}
      />

      {/* Editorial-Industrial Masthead Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg-page)]">
        <div className="flex h-14 items-center justify-between gap-3 px-4">
          {/* Left: Brand & Collapse */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="rounded-[3px] p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-control)] lg:hidden"
              aria-label="Toggle studio menu"
            >
              {mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ sidebarCollapsed: !sidebarCollapsed })}
              className="hidden rounded-[3px] p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-control)] lg:inline-flex"
              aria-label="Collapse studio rail"
            >
              {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => navigateTo({ type: 'home' })}
              className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
            >
              <img src="/icon.svg" alt="OmniForge mark" className="h-7 w-7 rounded-[3px] border border-[var(--border)]" />
              <span className="font-display text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                OmniForge
              </span>
            </button>
            <span className="hidden xl:inline font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-dim)] border-l border-[var(--border)] pl-2.5">
              Workshop · {ALL_TOOLS.length} Tools
            </span>
          </div>

          {/* Center: Command Palette Search Trigger */}
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="hidden sm:flex min-w-0 flex-1 max-w-xl items-center justify-between border border-[var(--border)] bg-[var(--bg-card)] px-3.5 py-1.5 text-xs text-[var(--text-muted)] transition hover:border-[var(--border-strong)]"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
              <span className="truncate">{strings.searchPlaceholder}</span>
            </span>
            <kbd className="ml-2 border border-[var(--border)] bg-[var(--bg-control)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)] shrink-0">
              ⌘K
            </kbd>
          </button>

          {/* Right: Open File, Install App, Theme, Settings */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="rounded-[3px] p-2 text-[var(--text-muted)] hover:bg-[var(--bg-control)] sm:hidden"
              aria-label="Open search"
            >
              <Search className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="of-cta inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{strings.openFile}</span>
            </button>
            <PWAInstallButton />
            <button
              type="button"
              onClick={cycleTheme}
              title={`Theme: ${settings.theme} (click to cycle)`}
              className="of-control p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0"
              aria-label="Cycle theme"
            >
              {settings.theme === 'dark' ? (
                <Moon className="h-4 w-4" />
              ) : settings.theme === 'light' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Contrast className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => navigateTo({ type: 'settings' })}
              className="of-control p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0"
              aria-label="Settings"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <div className="relative flex flex-1">
        {/* Desktop Collapsible Rail */}
        <aside
          className={`hidden lg:block shrink-0 border-r border-[var(--border)] bg-[var(--bg-panel)] transition-all ${
            sidebarCollapsed ? 'w-16' : 'w-60'
          }`}
        >
          <div className="sticky top-14 h-[calc(100vh-3.5rem)]">{renderSidebarContent()}</div>
        </aside>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/50"
              onClick={() => setMobileNavOpen(false)}
            />
            <aside className="relative z-10 h-full w-64 overflow-y-auto border-r border-[var(--border)] bg-[var(--bg-panel)]">
              {renderSidebarContent()}
            </aside>
          </div>
        )}

        {/* Main Workspace Canvas */}
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 lg:px-10">
          <div className="of-page-enter mx-auto max-w-[1380px] space-y-10" key={view.type}>
            {toast && (
              <div
                role="status"
                className="of-sheet flex items-center justify-between border-[var(--accent)] px-4 py-2.5 text-xs font-medium text-[var(--text-primary)]"
              >
                <span className="font-mono">{toast}</span>
                <button type="button" onClick={() => setToast(null)} className="ml-4 font-mono font-bold text-[var(--accent)]">
                  ×
                </button>
              </div>
            )}

            {/* HOME — EDITORIAL UTILITY WORKSHOP */}
            {view.type === 'home' && (
              <div className="space-y-10">
                {/* 1. Expressive Editorial Hero + Interactive Workbench Dropzone Centerpiece */}
                <section className="grid grid-cols-1 gap-6 border-b border-[var(--border)] pb-8 xl:grid-cols-12">
                  {/* Left: Editorial Masthead & Thesis */}
                  <div className="flex flex-col justify-between space-y-6 xl:col-span-7">
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-dim)]">
                        <span className="font-semibold text-[var(--status-ok)]">LOCAL-FIRST RUNTIME</span>
                        <span>/</span>
                        <span className="tabular-nums">
                          <CountUpStat value={ALL_TOOLS.length} /> INSTRUMENTS
                        </span>
                        <span>/</span>
                        <span>{STUDIOS.length} STUDIOS</span>
                        <span>/</span>
                        <span>ZERO UPLOADS</span>
                      </div>

                      <h1 className="font-display text-4xl font-semibold leading-[1.08] tracking-tight text-[var(--text-primary)] sm:text-5xl">
                        Tools for the work that matters.
                      </h1>

                      <p className="max-w-xl text-base leading-relaxed text-[var(--text-muted)]">
                        {strings.heroSubtitle}
                      </p>
                    </div>

                    {/* Quick Launch Strip for Key Disciplines */}
                    <div className="flex flex-wrap items-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="of-cta inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold"
                      >
                        <FolderOpen className="h-3.5 w-3.5" />
                        <span>Open Any File (⌘O)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateTo({ type: 'workflows' })}
                        className="of-control inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium"
                      >
                        <Workflow className="h-3.5 w-3.5 text-[var(--tech-blue)]" />
                        <span>Workflow Engine</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateTo({ type: 'copilot' })}
                        className="of-control inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
                        <span>AI Copilot</span>
                      </button>
                    </div>
                  </div>

                  {/* Right: Functional Workbench Dropzone Centerpiece */}
                  <div className="xl:col-span-5">
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setWorkbenchDragging(true);
                      }}
                      onDragLeave={() => setWorkbenchDragging(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setWorkbenchDragging(false);
                        const f = e.dataTransfer.files?.[0];
                        if (f) handleUniversalFilePick(f);
                      }}
                      className={`of-sheet of-draft-grid flex h-full flex-col justify-between border p-5 transition-colors ${
                        workbenchDragging
                          ? 'border-[var(--accent)] bg-[var(--bg-control)]'
                          : 'border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-dim)]">
                          WORKBENCH 00 / UNIVERSAL INTAKE
                        </span>
                        <span className="font-mono text-[10px] text-[var(--status-ok)]">
                          OFFLINE READY
                        </span>
                      </div>

                      <div className="my-5 flex flex-col items-start gap-3">
                        <div className="flex h-10 w-10 items-center justify-center border border-[var(--border-strong)] bg-[var(--bg-card)] text-[var(--accent)]">
                          <UploadCloud className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="font-display text-lg font-semibold text-[var(--text-primary)]">
                            {strings.dropAnything}
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                            {strings.dropSubtitle}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-3 border-t border-[var(--border)] pt-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap gap-1">
                            {['PDF', 'PNG/SVG', 'MP4', 'WAV', 'CSV/JSON', '.ENC'].map((fmt) => (
                              <span key={fmt} className="of-key px-1.5 py-0.5 text-[10px]">
                                {fmt}
                              </span>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="of-link inline-flex items-center gap-1 font-mono text-xs font-semibold hover:underline"
                          >
                            <span>Browse disk</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </section>

                {/* 2. Featured Flagship Instruments (Asymmetric 4-bench showcase) */}
                <section className="space-y-4" aria-label="Primary Workshop Instruments">
                  <SectionHeader
                    indexCode="01"
                    eyebrow="Primary Instruments"
                    title="Core workshop benches"
                    subtitle="Direct-entry studios running WebAssembly, Web Crypto, and Canvas DSP locally."
                  />
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {featuredShowcaseTools.map((t, idx) => (
                      <ToolCard
                        key={t.slug}
                        tool={t}
                        index={idx}
                        spotlight
                        isFavorite={favorites.includes(t.slug)}
                        onOpenTool={(slug) => openTool(slug, undefined, true)}
                        onToggleFavorite={handleToggleFavorite}
                      />
                    ))}
                  </div>
                </section>

                {/* 3. Main Split: Numbered Editorial Tool Index (8 cols) + Operational Capabilities Rail (4 cols) */}
                <div className="grid grid-cols-1 gap-8 xl:grid-cols-12">
                  {/* LEFT: Numbered Editorial Tool Index */}
                  <section ref={explorePanelRef} className="space-y-5 xl:col-span-8">
                    <SectionHeader
                      indexCode="02"
                      eyebrow="Catalog Index"
                      title="All instruments"
                      action={
                        <div className="flex items-center gap-2">
                          {exploreStudio !== 'all' && STUDIO_MAP[exploreStudio] && (
                            <button
                              type="button"
                              onClick={() => navigateTo({ type: 'studio', studioId: exploreStudio })}
                              className="of-link inline-flex items-center gap-1 font-mono text-xs font-semibold hover:underline mr-2"
                            >
                              <span>Open {STUDIO_MAP[exploreStudio].shortName}</span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <div className="flex border border-[var(--border)] bg-[var(--bg-card)]">
                            <button
                              type="button"
                              onClick={() => setHomeIndexLayout('row')}
                              aria-label="Numbered index view"
                              className={`p-1.5 ${homeIndexLayout === 'row' ? 'bg-[var(--bg-control)] text-[var(--accent)]' : 'text-[var(--text-muted)]'}`}
                            >
                              <LayoutList className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setHomeIndexLayout('card')}
                              aria-label="Grid card view"
                              className={`border-l border-[var(--border)] p-1.5 ${homeIndexLayout === 'card' ? 'bg-[var(--bg-control)] text-[var(--accent)]' : 'text-[var(--text-muted)]'}`}
                            >
                              <LayoutGrid className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      }
                    />

                    {/* Search + Studio Filter */}
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                      <div className="relative flex-[7]">
                        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-dim)]" />
                        <input
                          type="search"
                          aria-label="Search OmniForge tools"
                          value={exploreQuery}
                          onChange={(e) => {
                            setExploreQuery(e.target.value);
                            setExplorePage(1);
                          }}
                          placeholder={`Filter ${ALL_TOOLS.length} tools by name, format (PDF, PNG, CSV), or operation…`}
                          className="of-control w-full py-2.5 pl-10 pr-4 text-sm focus:border-[var(--accent)] focus:outline-none"
                        />
                      </div>

                      <div className="flex-[3] min-w-[180px]">
                        <select
                          aria-label="Filter by studio category"
                          value={exploreStudio}
                          onChange={(e) => {
                            setExploreStudio(e.target.value as StudioId | 'all');
                            setExplorePage(1);
                          }}
                          className="of-control w-full px-3 py-2.5 text-sm focus:border-[var(--accent)] focus:outline-none"
                        >
                          <option value="all">All studios ({ALL_TOOLS.length})</option>
                          {STUDIOS.map((st) => (
                            <option key={st.id} value={st.id}>
                              {STUDIO_INDEX_CODE[st.id]} · {st.shortName} ({getToolsByStudio(st.id).length})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Tool Index Content */}
                    <div className="of-sheet p-4 sm:p-5 space-y-4">
                      {pagedExploreTools.length === 0 ? (
                        <EmptyState
                          icon={Search}
                          title={`No instruments matched “${exploreQuery}”`}
                          description="Clear your query or let AI Copilot compose a multi-step pipeline from your goal."
                          action={
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setExploreQuery('');
                                  setExploreStudio('all');
                                  setExplorePage(1);
                                }}
                                className="of-control px-3.5 py-2 text-xs font-medium"
                              >
                                Reset filters
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setCopilotGoal(exploreQuery);
                                  navigateTo({ type: 'copilot' });
                                }}
                                className="of-cta px-3.5 py-2 text-xs font-semibold"
                              >
                                Plan with AI Copilot
                              </button>
                            </>
                          }
                        />
                      ) : homeIndexLayout === 'row' ? (
                        <div className="divide-y divide-[var(--border-soft)]">
                          {pagedExploreTools.map((tool, idx) => (
                            <ToolCard
                              key={tool.slug}
                              tool={tool}
                              variant="row"
                              index={(safeExplorePage - 1) * TOOLS_PER_PAGE + idx}
                              isFavorite={favorites.includes(tool.slug)}
                              onOpenTool={(slug) => openTool(slug, undefined, true)}
                              onToggleFavorite={handleToggleFavorite}
                            />
                          ))}
                        </div>
                      ) : (
                        <div className="of-grid-gap grid grid-cols-1 gap-3.5 md:grid-cols-2">
                          {pagedExploreTools.map((tool, idx) => (
                            <ToolCard
                              key={tool.slug}
                              tool={tool}
                              variant="card"
                              index={(safeExplorePage - 1) * TOOLS_PER_PAGE + idx}
                              isFavorite={favorites.includes(tool.slug)}
                              onOpenTool={(slug) => openTool(slug, undefined, true)}
                              onToggleFavorite={handleToggleFavorite}
                            />
                          ))}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
                        <div className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                          {exploreTools.length} instruments · Page {safeExplorePage} of {totalExplorePages}
                        </div>
                        {renderPaginationButtons(safeExplorePage, totalExplorePages, (p) => {
                          setExplorePage(p);
                          explorePanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        })}
                      </div>
                    </div>
                  </section>

                  {/* RIGHT RAIL: Architecture Specs, Featured Pipeline, Recent Activity */}
                  <aside className="space-y-6 xl:col-span-4" aria-label="Workshop capabilities and recent activity">
                    {/* Workshop Architecture Specification */}
                    <div className="of-sheet p-5 space-y-4">
                      <div className="border-b border-[var(--border)] pb-3">
                        <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--tech-blue)]">
                          SPECIFICATION · CLIENT ENGINE
                        </div>
                        <h3 className="mt-1 font-display text-lg font-semibold text-[var(--text-primary)]">
                          Local Execution Guarantees
                        </h3>
                      </div>
                      <dl>
                        <SpecRow label="Network Egress" value="0 Bytes" />
                        <SpecRow label="Processing Engines" value="WASM / Crypto / Canvas" />
                        <SpecRow label="Persistence" value="IndexedDB (Origin-Local)" />
                        <SpecRow label="Offline Mode" value="Service Worker PWA" />
                      </dl>
                      <button
                        type="button"
                        onClick={() => navigateTo({ type: 'privacy' })}
                        className="of-control flex w-full items-center justify-between px-3 py-2 font-mono text-xs font-medium"
                      >
                        <span>Inspect Origin Storage Vault</span>
                        <ArrowRight className="h-3.5 w-3.5 text-[var(--tech-blue)]" />
                      </button>
                    </div>

                    {/* Featured Workflow Chain */}
                    <div className="of-sheet p-5 space-y-3">
                      <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-dim)]">
                        <span>FEATURED PIPELINE</span>
                        <Workflow className="h-3.5 w-3.5 text-[var(--accent)]" />
                      </div>
                      <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
                        Scan → OCR → Merge → Compress
                      </h3>
                      <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                        Batch-process multi-page scans into a searchable, compressed PDF archive locally.
                      </p>
                      <div className="flex items-center justify-between border-t border-[var(--border-soft)] pt-3 font-mono text-xs">
                        <button
                          type="button"
                          onClick={() => navigateTo({ type: 'workflows' })}
                          className="of-link inline-flex items-center gap-1 font-semibold hover:underline"
                        >
                          <span>Launch Workflow</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                        <span className="text-[var(--text-dim)]">{WORKFLOW_TEMPLATES.length} templates</span>
                      </div>
                    </div>

                    {/* Pinned / Recent Activity */}
                    {(favorites.length > 0 || recentFiles.length > 0) && (
                      <div className="of-sheet p-5 space-y-4">
                        {favorites.length > 0 && (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-dim)]">
                              <span>BOOKMARKED ({favorites.length})</span>
                              <button
                                type="button"
                                onClick={() => navigateTo({ type: 'favorites' })}
                                className="of-link hover:underline"
                              >
                                View all
                              </button>
                            </div>
                            <div className="divide-y divide-[var(--border-soft)] border border-[var(--border)] bg-[var(--bg-card)]">
                              {favorites
                                .map((s) => TOOL_BY_SLUG[s])
                                .filter(Boolean)
                                .slice(0, 4)
                                .map((t) => (
                                  <button
                                    key={t.slug}
                                    type="button"
                                    onClick={() => openTool(t.slug, undefined, true)}
                                    className="flex w-full items-center justify-between px-3 py-2 text-xs text-[var(--text-primary)] hover:bg-[var(--bg-control)]"
                                  >
                                    <span className="truncate font-medium">{t.name}</span>
                                    <ArrowRight className="h-3 w-3 shrink-0 text-[var(--accent)]" />
                                  </button>
                                ))}
                            </div>
                          </div>
                        )}

                        {recentFiles.length > 0 && (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-dim)]">
                              <span>RECENT LOCAL FILES</span>
                              <button
                                type="button"
                                onClick={() => navigateTo({ type: 'recent' })}
                                className="of-link hover:underline"
                              >
                                History
                              </button>
                            </div>
                            <div className="divide-y divide-[var(--border-soft)] border border-[var(--border)] bg-[var(--bg-card)]">
                              {recentFiles.slice(0, 3).map((rf) => (
                                <button
                                  key={rf.id}
                                  type="button"
                                  onClick={() => handleReopenRecentFile(rf)}
                                  className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-[var(--bg-control)]"
                                >
                                  <span className="truncate font-medium text-[var(--text-primary)]">
                                    {rf.name}
                                  </span>
                                  <span className="font-mono text-[10px] text-[var(--text-dim)] shrink-0 tabular-nums">
                                    {formatBytes(rf.size)}
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </aside>
                </div>

                {/* 4. 13 STUDIO DIRECTORY (Numbered Ledger Index) */}
                <section className="space-y-5" aria-label="13 Studios Directory">
                  <SectionHeader
                    indexCode="03"
                    eyebrow="Studio Directory"
                    title="Thirteen domain workshops"
                    subtitle="Every discipline has its own workspace layout, instruments, and pipeline handoffs."
                  />

                  <div className="of-sheet divide-y divide-[var(--border-soft)]">
                    {STUDIOS.map((st) => {
                      const count = getToolsByStudio(st.id).length;
                      const code = STUDIO_INDEX_CODE[st.id] ?? '00';
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => navigateTo({ type: 'studio', studioId: st.id })}
                          className="group flex w-full flex-wrap items-center justify-between gap-4 px-4 py-3.5 text-left transition-colors hover:bg-[var(--bg-control)]/70"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-3.5">
                            <span className="font-mono text-xs font-semibold text-[var(--text-dim)] tabular-nums w-6">
                              {code}
                            </span>
                            <span
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[3px] text-[#F4F1E9]"
                              style={{ backgroundColor: st.tileTint }}
                            >
                              <StudioIcon name={st.iconName} className="h-4 w-4" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="font-display text-base font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                                  {st.name}
                                </span>
                              </div>
                              <p className="truncate text-xs text-[var(--text-muted)]">
                                {st.tagline}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-4 shrink-0">
                            <span className="hidden md:inline font-mono text-[11px] text-[var(--text-dim)]">
                              {st.flagshipTools.slice(0, 2).join(' · ')}
                            </span>
                            <span className="of-key px-2 py-0.5 text-[11px] tabular-nums">
                              {count} tools
                            </span>
                            <ArrowRight className="h-4 w-4 text-[var(--text-dim)] group-hover:text-[var(--accent)] transition-colors" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>
            )}

            {/* STUDIO DIRECTORY VIEW (13 Individually Composed Studios) */}
            {view.type === 'studio' && activeStudio && (
              <StudioView
                key={activeStudio.id}
                studio={activeStudio}
                allTools={getToolsByStudio(view.studioId)}
                favorites={favorites}
                onOpenTool={(slug) => openTool(slug, undefined, true)}
                onToggleFavorite={handleToggleFavorite}
                renderPagination={renderPaginationButtons}
              />
            )}

            {/* INDIVIDUAL TOOL WORKSPACE VIEW */}
            {view.type === 'tool' && TOOL_BY_SLUG[view.slug] && (
              <ToolWorkspaceView
                tool={TOOL_BY_SLUG[view.slug]}
                initialFile={activeFile}
                settings={settings}
                isFavorite={favorites.includes(view.slug)}
                pipelineSteps={pipelineSteps}
                onToggleFavorite={handleToggleFavorite}
                onArtifactProduced={handleArtifactProduced}
                onSendToTool={handleSendToTool}
                onPushToWorkflow={handlePushToWorkflow}
                onRevertPipelineStep={handleRevertPipelineStep}
                onNavigateStudio={(studioId) => navigateTo({ type: 'studio', studioId })}
                onNavigateTool={(slug) => openTool(slug, undefined, true)}
                onNavigateHome={() => navigateTo({ type: 'home' })}
              />
            )}

            {/* UNIVERSAL WORKFLOW ENGINE VIEW */}
            {view.type === 'workflows' && (
              <WorkflowEngineView
                initialWorkflow={sharedWorkflow}
                initialTemplateId={view.templateId}
                initialArtifacts={workflowArtifacts}
                onArtifactProduced={handleArtifactProduced}
                onOpenTool={(slug, file) => openTool(slug, file, false)}
              />
            )}

            {/* AI COPILOT VIEW */}
            {view.type === 'copilot' && (
              <CopilotView
                initialGoal={copilotGoal}
                settings={settings}
                onUpdateSettings={updateSettings}
                onLoadInWorkflowEngine={(wf) => {
                  setSharedWorkflow(wf);
                  navigateTo({ type: 'workflows' });
                }}
                onOpenTool={(slug) => openTool(slug, undefined, true)}
              />
            )}

            {/* P2P SHARE VIEW */}
            {view.type === 'p2p' && (
              <P2PShareView onArtifactProduced={handleArtifactProduced} />
            )}

            {/* QA DASHBOARD ROUTE (/qa, noindex) */}
            {view.type === 'qa' && (
              <QaDashboardView onOpenTool={(slug) => openTool(slug, undefined, true)} />
            )}

            {/* SYSTEM PAGES */}
            {(view.type === 'privacy' ||
              view.type === 'settings' ||
              view.type === 'compare' ||
              view.type === 'stats' ||
              view.type === 'changelog' ||
              view.type === 'favorites' ||
              view.type === 'recent') && (
              <SystemPagesView
                viewType={view.type}
                settings={settings}
                favorites={favorites}
                recentFiles={recentFiles}
                onUpdateSettings={updateSettings}
                onEraseAllDone={() => {
                  setSettings(DEFAULT_SETTINGS);
                  setFavorites([]);
                  setRecentFiles([]);
                  setRecentTools([]);
                }}
                onOpenTool={(slug) => openTool(slug, undefined, true)}
                onOpenStudio={(studioId) => navigateTo({ type: 'studio', studioId })}
                onToggleFavorite={handleToggleFavorite}
                onReopenRecentFile={handleReopenRecentFile}
                onRefreshRecentFiles={reloadLocalLists}
              />
            )}
          </div>

          {/* Site Footer */}
          <footer className="mx-auto mt-14 max-w-[1380px] border-t border-[var(--border)] pt-6 pb-8 text-xs text-[var(--text-muted)]">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                <span className="font-semibold text-[var(--text-primary)]">OMNIFORGE</span>
                <span>/</span>
                <span>{strings.brandTagline}</span>
                <span>/</span>
                <span className="tabular-nums">{ALL_TOOLS.length} CLIENT-SIDE INSTRUMENTS</span>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <button type="button" onClick={() => navigateTo({ type: 'privacy' })} className="hover:text-[var(--accent)]">
                  {strings.privacyCenter}
                </button>
                <button type="button" onClick={() => navigateTo({ type: 'compare' })} className="hover:text-[var(--accent)]">
                  {strings.compareGuides}
                </button>
                <button type="button" onClick={() => navigateTo({ type: 'stats' })} className="hover:text-[var(--accent)]">
                  {strings.statistics}
                </button>
                <button type="button" onClick={() => navigateTo({ type: 'changelog' })} className="hover:text-[var(--accent)]">
                  {strings.changelog}
                </button>
                <select
                  aria-label="Language"
                  value={settings.locale}
                  onChange={(e) => updateSettings({ locale: e.target.value as UserSettings['locale'] })}
                  className="of-control px-2 py-1 text-xs"
                >
                  {(Object.keys(LOCALE_LABELS) as UserSettings['locale'][]).map((code) => (
                    <option key={code} value={code}>
                      {LOCALE_LABELS[code]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}
