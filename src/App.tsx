import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search, Workflow, Sparkles, Radio, Star, FileClock, Settings, BarChart3,
  GitCompare, History, PanelLeftClose, PanelLeftOpen, Sun, Moon, Contrast,
  FolderOpen, ArrowRight, Menu, X, Cpu, Lock, CheckCircle2, ShieldCheck,
  ChevronLeft, ChevronRight, Layers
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
import { STUDIOS, STUDIO_MAP } from './data/studios';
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
import { artifactToFile } from './services/download';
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
import { StudioHero } from './components/StudioHero';
import { CountUpStat } from './components/CountUpStat';
import { QaDashboardView } from './components/QaDashboardView';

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

  // Marketplace Home Explore filters & pagination
  const [exploreQuery, setExploreQuery] = useState('');
  const [exploreStudio, setExploreStudio] = useState<StudioId | 'all'>('all');
  const [explorePage, setExplorePage] = useState(1);
  const [heroCursor, setHeroCursor] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 25,
    active: false,
  });

  // Studio view filters
  const [studioFilter, setStudioFilter] = useState('');
  const [studioChip, setStudioChip] = useState<'all' | 'flagship' | 'ai' | 'batch'>('all');
  const [studioPage, setStudioPage] = useState(1);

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
      settings.theme === 'high-contrast' ||
      (settings.theme === 'system' && prefersDark);
    root.classList.toggle('dark', isDark);
    root.classList.toggle('high-contrast', settings.theme === 'high-contrast');
    root.classList.toggle('density-compact', settings.density === 'compact');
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
          title: `${studio.name} — Free Local Browser Tools | OmniForge`,
          description: `${studio.definition}`,
          locale: settings.locale,
          robots: 'index,follow',
        });
        return;
      }
    }
    syncHeadMetadata({
      title: `OmniForge — ${ALL_TOOLS.length}+ Local-First Browser Tools Across 13 Studios`,
      description:
        'Free, offline-capable, zero-upload browser mega toolbox for PDFs, images, video, audio, data, developer tools, AI utilities, and encrypted workflows.',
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
    const order: UserSettings['theme'][] = ['dark', 'light', 'high-contrast'];
    const idx = order.indexOf(settings.theme);
    updateSettings({ theme: order[(idx + 1) % order.length] });
  };

  // Marketplace Home Explore filtering + ordering (curated flagship first when unfiltered)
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

  const whatsNewTools = useMemo(() => {
    const picks = ['ai-remove-background', 'pdf-studio', 'podcast-editor']
      .map((s) => TOOL_BY_SLUG[s])
      .filter(Boolean);
    return picks;
  }, []);

  // Studio view derived lists
  const activeStudio = view.type === 'studio' ? STUDIO_MAP[view.studioId] : null;
  const activeStudioAllTools = useMemo(() => {
    if (view.type !== 'studio') return [];
    let list = getToolsByStudio(view.studioId);
    if (studioChip === 'flagship') list = list.filter((t) => t.isFlagship);
    if (studioChip === 'ai') list = list.filter((t) => t.isAI);
    if (studioChip === 'batch') list = list.filter((t) => t.batchSupported);
    const q = studioFilter.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.shelf.toLowerCase().includes(q)
      );
    }
    return list;
  }, [view, studioChip, studioFilter]);

  const activeStudioSpotlights = useMemo(() => {
    if (!activeStudio) return [];
    return activeStudio.flagshipTools
      .map((s) => TOOL_BY_SLUG[s])
      .filter((t): t is ToolDefinition => Boolean(t))
      .slice(0, 3);
  }, [activeStudio]);

  const studioPageSize = 18;
  const totalStudioPages = Math.max(1, Math.ceil(activeStudioAllTools.length / studioPageSize));
  const safeStudioPage = Math.min(studioPage, totalStudioPages);
  const pagedStudioTools = useMemo(() => {
    const start = (safeStudioPage - 1) * studioPageSize;
    return activeStudioAllTools.slice(start, start + studioPageSize);
  }, [activeStudioAllTools, safeStudioPage]);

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
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onChangePage(Math.max(1, page - 1))}
          className="ot-control inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span>Prev</span>
        </button>
        {pages.map((p, idx) =>
          p === 'ellipsis' ? (
            <span key={`el-${idx}`} className="px-1.5 text-xs text-[var(--text-dim)]">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onChangePage(p)}
              aria-current={p === page ? 'page' : undefined}
              className={`min-w-[30px] rounded-lg border px-2 py-1.5 text-xs font-medium tabular-nums transition ${
                p === page
                  ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
                  : 'border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-muted)] hover:border-[var(--border-hover)] hover:text-[var(--text-primary)]'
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
          className="ot-control inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium disabled:opacity-40"
        >
          <span>Next</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between p-3">
      <div className="space-y-4 overflow-y-auto pr-1">
        {/* Core Hubs */}
        <div className="space-y-1">
          {[
            { id: 'home', label: strings.home, icon: <Sparkles className="h-4 w-4 text-[var(--accent)]" />, active: view.type === 'home' },
            { id: 'workflows', label: strings.workflows, icon: <Workflow className="h-4 w-4 text-[#8B7CF6]" />, active: view.type === 'workflows' },
            { id: 'copilot', label: strings.aiCopilot, icon: <Cpu className="h-4 w-4 text-[#E8739A]" />, active: view.type === 'copilot' },
            { id: 'p2p', label: strings.p2pShare, icon: <Radio className="h-4 w-4 text-[#34D399]" />, active: view.type === 'p2p' },
            { id: 'favorites', label: `${strings.favorites}${favorites.length ? ` (${favorites.length})` : ''}`, icon: <Star className="h-4 w-4 text-[var(--rating)]" />, active: view.type === 'favorites' },
            { id: 'recent', label: strings.recentFiles, icon: <FileClock className="h-4 w-4 text-[#7DD3FC]" />, active: view.type === 'recent' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateTo({ type: item.id as AppView['type'] } as AppView)}
              title={item.label}
              className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium transition ${
                item.active
                  ? 'border border-[var(--border-hover)]/40 bg-[var(--bg-control)] text-[var(--text-primary)]'
                  : 'border border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span className="shrink-0">{item.icon}</span>
              {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
            </button>
          ))}
        </div>

        {/* 13 Studios */}
        <div>
          {!sidebarCollapsed && (
            <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-dim)]">
              {strings.studiosHeading}
            </div>
          )}
          <div className="space-y-0.5">
            {STUDIOS.map((st) => {
              const active = view.type === 'studio' && view.studioId === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    setStudioFilter('');
                    setStudioChip('all');
                    setStudioPage(1);
                    navigateTo({ type: 'studio', studioId: st.id });
                  }}
                  title={st.name}
                  className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-xs transition ${
                    active
                      ? 'border border-[var(--border-hover)]/40 bg-[var(--bg-control)] font-semibold text-[var(--text-primary)]'
                      : 'border border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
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

      {/* System Links Footer */}
      <div className="border-t border-[var(--border-soft)] pt-3 space-y-0.5">
        {[
          { id: 'compare', label: strings.compareGuides, icon: <GitCompare className="h-3.5 w-3.5" /> },
          { id: 'stats', label: strings.statistics, icon: <BarChart3 className="h-3.5 w-3.5" /> },
          { id: 'privacy', label: strings.privacyCenter, icon: <ShieldCheck className="h-3.5 w-3.5 text-[#34D399]" /> },
          { id: 'changelog', label: strings.changelog, icon: <History className="h-3.5 w-3.5" /> },
          { id: 'settings', label: strings.settings, icon: <Settings className="h-3.5 w-3.5" /> },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => navigateTo({ type: item.id as AppView['type'] } as AppView)}
            title={item.label}
            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-xs text-[var(--text-muted)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"
          >
            <span className="shrink-0">{item.icon}</span>
            {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="ot-ambient-shell min-h-screen flex flex-col bg-[var(--bg-page)] text-[var(--text-primary)]">
      <div className="ot-ambient-glow" aria-hidden="true" />
      <OfflineBanner />
      <UniversalDropZone onRouteFileToTool={handleUniversalFilePick} />
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        favorites={favorites}
        recentTools={recentTools}
        recentFiles={recentFiles}
        onSelectTool={(slug) => openTool(slug, undefined, true)}
        onLaunchCopilotGoal={(goal) => {
          setCopilotGoal(goal);
          navigateTo({ type: 'copilot' });
        }}
        onReopenRecentFile={handleReopenRecentFile}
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

      {/* Top Navigation Bar (Obsidian Tide flat layered chrome) */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg-panel)]/92 backdrop-blur-md">
        <div className="flex h-14 items-center justify-between gap-3 px-4">
          {/* Left: Brand & Collapse */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-control)] lg:hidden"
              aria-label="Toggle studio menu"
            >
              {mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ sidebarCollapsed: !sidebarCollapsed })}
              className="hidden rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-control)] lg:inline-flex"
              aria-label="Collapse studio rail"
            >
              {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => navigateTo({ type: 'home' })}
              className="flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <img src="/icon.svg" alt="OmniForge logo" className="h-7 w-7 rounded-lg" />
              <span className="font-display text-base font-bold tracking-tight text-[var(--text-primary)]">
                OmniForge
              </span>
            </button>
            <span className="hidden md:inline-flex xl:hidden items-center gap-1 text-[11px] font-medium text-[var(--text-muted)]">
              <span>·</span>
              <span>Free ($0, zero uploads)</span>
            </span>
          </div>

          {/* Center: Command Palette Search Trigger */}
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="hidden sm:flex flex-1 max-w-xl items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg-control)] px-3.5 py-1.5 text-xs text-[var(--text-muted)] transition hover:border-[var(--border-hover)]"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
              <span className="truncate">{strings.searchPlaceholder}</span>
            </span>
            <kbd className="ml-2 rounded border border-[var(--border)] bg-[var(--bg-card)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)] shrink-0">
              ⌘K
            </kbd>
          </button>

          {/* Right: Open File, Install App, Theme, Settings */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="rounded-xl p-2 text-[var(--text-muted)] hover:bg-[var(--bg-control)] sm:hidden"
              aria-label="Open search"
            >
              <Search className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="ot-cta inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{strings.openFile}</span>
            </button>
            <PWAInstallButton />
            <button
              type="button"
              onClick={cycleTheme}
              title={`Theme: ${settings.theme} (click to cycle)`}
              className="ot-control rounded-xl p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0"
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
              className="ot-control rounded-xl p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0"
              aria-label="Settings"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <div className="relative z-10 flex flex-1">
        {/* Desktop Collapsible Rail */}
        <aside
          className={`hidden lg:block shrink-0 border-r border-[var(--border)] bg-[var(--bg-panel)]/75 backdrop-blur transition-all ${
            sidebarCollapsed ? 'w-16' : 'w-60'
          }`}
        >
          <div className="sticky top-14 h-[calc(100vh-3.5rem)]">{renderSidebarContent()}</div>
        </aside>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/65"
              onClick={() => setMobileNavOpen(false)}
            />
            <aside className="relative z-10 h-full w-64 overflow-y-auto border-r border-[var(--border)] bg-[var(--bg-panel)]">
              {renderSidebarContent()}
            </aside>
          </div>
        )}

        {/* Main Workspace Canvas */}
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="ot-page-enter mx-auto max-w-[1440px] space-y-8" key={view.type}>
            {toast && (
              <div
                role="status"
                className="flex items-center justify-between rounded-xl border border-[var(--accent)]/40 bg-[var(--bg-card)] px-4 py-2.5 text-xs font-medium text-[var(--text-primary)]"
              >
                <span>{toast}</span>
                <button type="button" onClick={() => setToast(null)} className="ml-4 font-bold text-[var(--accent)]">
                  ×
                </button>
              </div>
            )}

            {/* HOME MARKETPLACE DASHBOARD (Obsidian Tide) */}
            {view.type === 'home' && (
              <div className="space-y-8">
                {/* 70 / 30 Marketplace Split on Desktop >= 1200px (xl) */}
                <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                  {/* LEFT EXPLORE PANEL (~70% on desktop) */}
                  <section
                    ref={explorePanelRef}
                    onMouseMove={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
                      const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
                      setHeroCursor({ x, y, active: true });
                    }}
                    onMouseLeave={() => setHeroCursor((prev) => ({ ...prev, active: false }))}
                    className="ot-panel relative overflow-hidden p-5 sm:p-7 xl:col-span-8 space-y-6"
                  >
                    {/* Desktop cursor-tracking spotlight (respects reduced motion via CSS/opacity) */}
                    {heroCursor.active && (
                      <div
                        className="pointer-events-none hidden xl:block absolute inset-0 transition-opacity duration-300"
                        style={{
                          background: `radial-gradient(560px circle at ${heroCursor.x}% ${heroCursor.y}%, rgba(43, 201, 241, 0.08), transparent 60%)`,
                        }}
                        aria-hidden="true"
                      />
                    )}

                    {/* Explore Header */}
                    <div className="relative space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--accent)]">
                          <Lock className="h-3.5 w-3.5" />
                          <span>{strings.localFirstBadge}</span>
                          <span className="text-[var(--text-dim)]">·</span>
                          <span className="text-[var(--text-muted)]">
                            <CountUpStat value={ALL_TOOLS.length} /> tools across {STUDIOS.length} studios
                          </span>
                        </div>
                        {exploreStudio !== 'all' && STUDIO_MAP[exploreStudio] && (
                          <button
                            type="button"
                            onClick={() => navigateTo({ type: 'studio', studioId: exploreStudio })}
                            className="ot-link inline-flex items-center gap-1 text-xs font-semibold hover:underline"
                          >
                            <span>Open {STUDIO_MAP[exploreStudio].name}</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-[32px] sm:leading-tight">
                        Explore OmniForge Tools
                      </h1>
                      <p className="max-w-2xl text-sm text-[var(--text-muted)]">
                        {strings.heroSubtitle}
                      </p>

                      {/* Search (~70%) + Studio Filter Dropdown (~25%) */}
                      <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
                        <div className="relative flex-[7]">
                          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                          <input
                            type="search"
                            aria-label="Search OmniForge tools"
                            value={exploreQuery}
                            onChange={(e) => {
                              setExploreQuery(e.target.value);
                              setExplorePage(1);
                            }}
                            placeholder={`Search ${ALL_TOOLS.length} tools by name, format (PDF, PNG, CSV), or task…`}
                            className="ot-control w-full rounded-xl py-2.5 pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:border-[var(--accent)] focus:outline-none"
                          />
                        </div>

                        <div className="flex-[3] min-w-[170px]">
                          <select
                            aria-label="Filter by studio category"
                            value={exploreStudio}
                            onChange={(e) => {
                              setExploreStudio(e.target.value as StudioId | 'all');
                              setExplorePage(1);
                            }}
                            className="ot-control w-full rounded-xl px-3 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                          >
                            <option value="all">All studios ({ALL_TOOLS.length})</option>
                            {STUDIOS.map((st) => (
                              <option key={st.id} value={st.id}>
                                {st.shortName} ({getToolsByStudio(st.id).length})
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* 4-across Marketplace Card Grid (4 desktop / 2 tablet / 1 mobile) */}
                    {pagedExploreTools.length === 0 ? (
                      <div className="ot-card p-8 text-center space-y-3">
                        <p className="text-sm text-[var(--text-muted)]">
                          No tools matched “{exploreQuery}”. Try clearing the filter or let AI Copilot compose a multi-step pipeline.
                        </p>
                        <div className="flex flex-wrap justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setExploreQuery('');
                              setExploreStudio('all');
                              setExplorePage(1);
                            }}
                            className="ot-control rounded-xl px-3.5 py-2 text-xs font-medium"
                          >
                            Reset filters
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCopilotGoal(exploreQuery);
                              navigateTo({ type: 'copilot' });
                            }}
                            className="ot-cta rounded-xl px-3.5 py-2 text-xs font-semibold"
                          >
                            Plan with AI Copilot
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="of-grid-gap relative grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-4">
                        {pagedExploreTools.map((tool, idx) => (
                          <ToolCard
                            key={tool.slug}
                            tool={tool}
                            index={idx}
                            isFavorite={favorites.includes(tool.slug)}
                            onOpenTool={(slug) => openTool(slug, undefined, true)}
                            onToggleFavorite={handleToggleFavorite}
                          />
                        ))}
                      </div>
                    )}

                    {/* Results Count & Pagination */}
                    <div className="relative flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-soft)] pt-4">
                      <div className="text-xs text-[var(--text-muted)] tabular-nums">
                        {exploreTools.length} results · Page {safeExplorePage} of {totalExplorePages}
                      </div>
                      {renderPaginationButtons(safeExplorePage, totalExplorePages, (p) => {
                        setExplorePage(p);
                        explorePanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      })}
                    </div>
                  </section>

                  {/* RIGHT CONTEXT COLUMN (~30% Desktop only >= 1200px) */}
                  <aside className="hidden xl:flex xl:col-span-4 flex-col gap-5" aria-label="Workspace plan and quick actions">
                    {/* Free Plan Card */}
                    <div className="ot-panel p-5 space-y-4">
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
                          Free plan
                        </div>
                        <h2 className="mt-1 text-xl font-bold text-[var(--text-primary)]">
                          $0 · No card required
                        </h2>
                        <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                          Every studio runs locally in your browser via WebAssembly, Web Crypto, and Web Workers — with zero server uploads.
                        </p>
                      </div>

                      <ul className="space-y-2 border-t border-[var(--border-soft)] pt-3 text-xs text-[var(--text-muted)]">
                        {[
                          '0 uploads — bytes never leave this device',
                          'No accounts, watermarks, or daily limits',
                          'Works offline as an installable PWA',
                          'Seamless tool-to-tool pipeline handoffs',
                        ].map((item) => (
                          <li key={item} className="flex items-center gap-2">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#34D399]" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>

                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="ot-cta flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold"
                        >
                          <FolderOpen className="h-3.5 w-3.5" />
                          <span>Drop or Open File (⌘O)</span>
                        </button>
                      </div>
                    </div>

                    {/* Featured Workflow of the Week */}
                    <div className="ot-panel p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                          Featured workflow
                        </span>
                        <Workflow className="h-4 w-4 text-[var(--accent)]" />
                      </div>
                      <h3 className="text-base font-semibold text-[var(--text-primary)]">
                        Scan → OCR → Merge → Compress
                      </h3>
                      <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                        Convert multi-page scans into a compact, searchable PDF document in one visual batch chain.
                      </p>
                      <div className="flex items-center justify-between border-t border-[var(--border-soft)] pt-3 text-xs">
                        <button
                          type="button"
                          onClick={() => navigateTo({ type: 'workflows' })}
                          className="ot-link inline-flex items-center gap-1 font-semibold hover:underline"
                        >
                          <span>Run it</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                        <span className="text-[var(--text-dim)]">{WORKFLOW_TEMPLATES.length} templates</span>
                      </div>
                    </div>

                    {/* What's New (3 highlighted local tools) */}
                    <div className="ot-panel p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                          What&apos;s new
                        </span>
                        <Sparkles className="h-4 w-4 text-[var(--accent)]" />
                      </div>
                      <div className="space-y-2.5">
                        {whatsNewTools.map((t) => (
                          <button
                            key={t.slug}
                            type="button"
                            onClick={() => openTool(t.slug, undefined, true)}
                            className="ot-card ot-card-hover flex w-full items-center justify-between p-3 text-left"
                          >
                            <div className="min-w-0 pr-2">
                              <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
                                {t.name}
                              </div>
                              <div className="truncate text-[11px] text-[var(--text-muted)]">
                                {STUDIO_MAP[t.studio]?.name}
                              </div>
                            </div>
                            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Bookmarked Tools quick card when present */}
                    {favorites.length > 0 && (
                      <div className="ot-panel p-5 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--rating)]">
                            Bookmarked ({favorites.length})
                          </span>
                          <button
                            type="button"
                            onClick={() => navigateTo({ type: 'favorites' })}
                            className="ot-link text-xs hover:underline"
                          >
                            Manage
                          </button>
                        </div>
                        <div className="space-y-1.5">
                          {favorites
                            .map((s) => TOOL_BY_SLUG[s])
                            .filter(Boolean)
                            .slice(0, 3)
                            .map((t) => (
                              <button
                                key={t.slug}
                                type="button"
                                onClick={() => openTool(t.slug, undefined, true)}
                                className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-muted)] hover:bg-[var(--bg-control)] hover:text-[var(--text-primary)]"
                              >
                                <span className="truncate">{t.name}</span>
                                <ArrowRight className="h-3 w-3 shrink-0" />
                              </button>
                            ))}
                        </div>
                      </div>
                    )}
                  </aside>
                </div>

                {/* FULL-WIDTH CATEGORIES SECTION (7-across desktop grid) */}
                <section className="ot-panel p-5 sm:p-7 space-y-5" aria-label="Studio Categories">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
                        Categories
                      </h2>
                      <p className="mt-1 text-sm text-[var(--text-muted)]">
                        Select any studio to filter tools above or inspect dedicated studio suites.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setExploreStudio('all');
                        setExplorePage(1);
                      }}
                      className="ot-link text-xs font-medium hover:underline"
                    >
                      Show all {ALL_TOOLS.length} tools
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4 xl:grid-cols-7">
                    {STUDIOS.map((st) => {
                      const count = getToolsByStudio(st.id).length;
                      const isSelected = exploreStudio === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => {
                            setExploreStudio(isSelected ? 'all' : st.id);
                            setExplorePage(1);
                            explorePanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }}
                          className={`ot-card ot-card-hover group flex flex-col justify-between p-3.5 text-left ${
                            isSelected ? 'border-[var(--accent)] bg-[var(--bg-control)]' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 transition-transform duration-200 group-hover:translate-x-0.5"
                              style={{ backgroundColor: st.tileTint, color: st.signatureAccent }}
                            >
                              <StudioIcon name={st.iconName} className="h-4 w-4" />
                            </span>
                            <span className="font-mono text-xs font-semibold text-[var(--text-muted)] tabular-nums">
                              {count}
                            </span>
                          </div>
                          <div className="mt-3">
                            <div className="truncate text-sm font-semibold text-[var(--text-primary)]">
                              {st.shortName}
                            </div>
                            <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                              {count} tools
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>
            )}

            {/* STUDIO DIRECTORY VIEW (Dedicated Studio Experience with Signature Accent & Spotlights) */}
            {view.type === 'studio' && activeStudio && (
              <div
                className="space-y-6"
                style={{ '--studio-accent': activeStudio.signatureAccent } as React.CSSProperties}
              >
                <StudioHero
                  studio={activeStudio}
                  toolCount={getToolsByStudio(view.studioId).length}
                  aiCount={getToolsByStudio(view.studioId).filter((t) => t.isAI).length}
                  batchCount={getToolsByStudio(view.studioId).filter((t) => t.batchSupported).length}
                />

                {/* Sticky Studio Filter Header */}
                <div className="ot-panel sticky top-14 z-20 flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="relative flex-1 min-w-[220px] max-w-md">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                    <input
                      type="search"
                      value={studioFilter}
                      onChange={(e) => {
                        setStudioFilter(e.target.value);
                        setStudioPage(1);
                      }}
                      placeholder={`Filter ${getToolsByStudio(view.studioId).length} tools inside ${activeStudio.shortName}…`}
                      className="ot-control w-full rounded-xl py-2 pl-9 pr-3 text-xs text-[var(--text-primary)] focus:border-[var(--studio-accent)] focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'all', label: 'All Tools' },
                        { id: 'flagship', label: 'Flagship' },
                        { id: 'ai', label: 'On-Device AI' },
                        { id: 'batch', label: 'Batch ZIP' },
                      ] as const
                    ).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setStudioChip(c.id);
                          setStudioPage(1);
                        }}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                          studioChip === c.id
                            ? 'border-[var(--studio-accent)] bg-[var(--bg-control)] text-[var(--text-primary)]'
                            : 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {c.label}
                      </button>
                    ))}
                    <span className="ml-2 font-mono text-xs text-[var(--text-muted)] tabular-nums">
                      {activeStudioAllTools.length} tools
                    </span>
                  </div>
                </div>

                {/* Spotlight Flagship Row (2-3 oversized studio-accented cards) */}
                {!studioFilter && studioChip === 'all' && activeStudioSpotlights.length > 0 && (
                  <section className="space-y-3">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      <Layers className="h-3.5 w-3.5" style={{ color: activeStudio.signatureAccent }} />
                      <span>Spotlight Tools in {activeStudio.shortName}</span>
                    </div>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                      {activeStudioSpotlights.map((t, idx) => (
                        <ToolCard
                          key={`spot-${t.slug}`}
                          tool={t}
                          index={idx}
                          spotlight
                          studioAccentOverride={activeStudio.signatureAccent}
                          isFavorite={favorites.includes(t.slug)}
                          onOpenTool={(slug) => openTool(slug, undefined, true)}
                          onToggleFavorite={handleToggleFavorite}
                        />
                      ))}
                    </div>
                  </section>
                )}

                {/* Studio Tool Catalog Grid + Pagination */}
                <section className="ot-panel p-5 space-y-5">
                  <div className="of-grid-gap grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
                    {pagedStudioTools.map((t, idx) => (
                      <ToolCard
                        key={t.slug}
                        tool={t}
                        index={idx}
                        studioAccentOverride={activeStudio.signatureAccent}
                        isFavorite={favorites.includes(t.slug)}
                        onOpenTool={(slug) => openTool(slug, undefined, true)}
                        onToggleFavorite={handleToggleFavorite}
                      />
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-soft)] pt-4">
                    <div className="text-xs text-[var(--text-muted)] tabular-nums">
                      {activeStudioAllTools.length} results · Page {safeStudioPage} of {totalStudioPages}
                    </div>
                    {renderPaginationButtons(safeStudioPage, totalStudioPages, setStudioPage)}
                  </div>
                </section>
              </div>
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
          <footer className="mx-auto mt-12 max-w-[1440px] border-t border-[var(--border)] pt-6 pb-8 text-xs text-[var(--text-muted)]">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="font-semibold text-[var(--text-primary)]">OmniForge</span> ·{' '}
                {strings.brandTagline} · {ALL_TOOLS.length} client-side tools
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
                  className="ot-control rounded-lg px-2 py-1 text-xs"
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
