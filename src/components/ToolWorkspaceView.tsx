import React, { useMemo, useState } from 'react';
import {
  ChevronRight, Star, ShieldCheck, Undo2, ChevronDown, ArrowRight,
  Cpu, Code, CheckCircle2, Layers
} from 'lucide-react';
import {
  PipelineArtifact,
  PipelineStep,
  StudioId,
  ToolDefinition,
  UserSettings,
} from '../types/omniforge';
import { STUDIO_MAP } from '../data/studios';
import { buildToolSEO } from '../data/seoEngine';
import { PdfWorkbench } from './workbenches/PdfWorkbench';
import { ImageWorkbench } from './workbenches/ImageWorkbench';
import { MediaWorkbench } from './workbenches/MediaWorkbench';
import { DataDevTextWorkbench } from './workbenches/DataDevTextWorkbench';
import { BizSocialUtilSecProdWorkbench } from './workbenches/BizSocialUtilSecProdWorkbench';
import { P2PShareView } from './P2PShareView';
import { formatBytes } from '../services/download';

interface Props {
  tool: ToolDefinition;
  initialFile: File | null;
  settings: UserSettings;
  isFavorite: boolean;
  pipelineSteps: PipelineStep[];
  onToggleFavorite: (slug: string) => void;
  onArtifactProduced: (artifact: PipelineArtifact) => void;
  onSendToTool: (slug: string, artifact: PipelineArtifact) => void;
  onPushToWorkflow: (artifact: PipelineArtifact) => void;
  onRevertPipelineStep: (stepIndex: number) => void;
  onNavigateStudio: (studioId: StudioId) => void;
  onNavigateTool: (slug: string) => void;
  onNavigateHome: () => void;
}

export const ToolWorkspaceView: React.FC<Props> = ({
  tool,
  initialFile,
  settings,
  isFavorite,
  pipelineSteps,
  onToggleFavorite,
  onArtifactProduced,
  onSendToTool,
  onPushToWorkflow,
  onRevertPipelineStep,
  onNavigateStudio,
  onNavigateTool,
  onNavigateHome,
}) => {
  const studio = STUDIO_MAP[tool.studio];
  const seo = useMemo(() => buildToolSEO(tool), [tool]);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [showSchema, setShowSchema] = useState(false);

  const renderWorkbench = () => {
    if (tool.engine === 'p2p-share') {
      return <P2PShareView onArtifactProduced={onArtifactProduced} />;
    }
    if (tool.engine === 'pdf-workbench') {
      return (
        <PdfWorkbench
          key={tool.slug + (initialFile?.name ?? '')}
          tool={tool}
          initialFile={initialFile}
          onArtifactProduced={onArtifactProduced}
          onSendToTool={onSendToTool}
          onPushToWorkflow={onPushToWorkflow}
        />
      );
    }
    if (tool.engine === 'image-workbench' || tool.engine === 'image-ai') {
      return (
        <ImageWorkbench
          key={tool.slug + (initialFile?.name ?? '')}
          tool={tool}
          initialFile={initialFile}
          onArtifactProduced={onArtifactProduced}
          onSendToTool={onSendToTool}
          onPushToWorkflow={onPushToWorkflow}
        />
      );
    }
    if (tool.engine === 'video-workbench' || tool.engine === 'audio-workbench') {
      return (
        <MediaWorkbench
          key={tool.slug + (initialFile?.name ?? '')}
          tool={tool}
          initialFile={initialFile}
          onArtifactProduced={onArtifactProduced}
          onSendToTool={onSendToTool}
          onPushToWorkflow={onPushToWorkflow}
        />
      );
    }
    if (
      tool.engine === 'data-workbench' ||
      tool.engine === 'dev-workbench' ||
      tool.engine === 'text-workbench'
    ) {
      return (
        <DataDevTextWorkbench
          key={tool.slug + (initialFile?.name ?? '')}
          tool={tool}
          initialFile={initialFile}
          allowRemoteMarkdownImages={settings.allowRemoteMarkdownImages}
          onArtifactProduced={onArtifactProduced}
          onSendToTool={onSendToTool}
          onPushToWorkflow={onPushToWorkflow}
        />
      );
    }
    return (
      <BizSocialUtilSecProdWorkbench
        key={tool.slug + (initialFile?.name ?? '')}
        tool={tool}
        initialFile={initialFile}
        onArtifactProduced={onArtifactProduced}
        onSendToTool={onSendToTool}
        onPushToWorkflow={onPushToWorkflow}
      />
    );
  };

  return (
    <div className="space-y-8" style={{ '--studio-accent': studio?.signatureAccent || 'var(--accent)' } as React.CSSProperties}>
      {/* Breadcrumb + Tool Header */}
      <div className="ot-panel p-5">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)]">
          <button type="button" onClick={onNavigateHome} className="hover:text-[var(--accent)]">
            OmniForge
          </button>
          <ChevronRight className="h-3.5 w-3.5" />
          <button
            type="button"
            onClick={() => onNavigateStudio(tool.studio)}
            className="hover:text-[var(--accent)]"
          >
            {studio?.name ?? tool.studio}
          </button>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-medium text-[var(--text-primary)]">{tool.name}</span>
        </nav>

        <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              {tool.name}
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              {tool.description}
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1 text-[#34D399] font-medium">
                <ShieldCheck className="h-3.5 w-3.5" />
                Processing on this device (0 uploads)
              </span>
              <span>·</span>
              <span>Accepts: {tool.accepts.slice(0, 4).join(', ')}</span>
              <span>·</span>
              <span>Outputs: {tool.outputs.join(', ')}</span>
              {tool.isAI && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 text-[#8B7CF6] font-medium">
                    <Cpu className="h-3.5 w-3.5" />
                    On-Device AI ({tool.aiModelSize || 'cached locally'})
                  </span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onToggleFavorite(tool.slug)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
              isFavorite
                ? 'border-[var(--rating)]/60 bg-[var(--rating)]/10 text-[var(--rating)]'
                : 'border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-muted)] hover:border-[var(--border-hover)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Star className={`h-3.5 w-3.5 ${isFavorite ? 'fill-current' : ''}`} />
            <span>{isFavorite ? 'Pinned' : 'Pin Tool'}</span>
          </button>
        </div>

        {/* Pipeline Trail Chips */}
        {pipelineSteps.length > 0 && (
          <div className="mt-4 border-t border-[var(--border-soft)] pt-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 font-semibold text-[var(--accent)]">
                <Layers className="h-3.5 w-3.5" />
                <span>Pipeline Trail:</span>
              </span>
              {pipelineSteps.map((step, idx) => (
                <React.Fragment key={step.id}>
                  {idx > 0 && <ArrowRight className="h-3 w-3 text-[var(--text-dim)]" />}
                  <button
                    type="button"
                    onClick={() => onRevertPipelineStep(idx)}
                    title="Click to revert & open this step's output"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent)]/35 bg-[var(--bg-card)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
                  >
                    <span>{idx + 1}. {step.toolName}</span>
                    <span className="text-[var(--text-muted)]">({formatBytes(step.artifact.size)})</span>
                    <Undo2 className="h-3 w-3 opacity-70" />
                  </button>
                </React.Fragment>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Main Tool Workbench */}
      <div>{renderWorkbench()}</div>

      {/* Programmatic SEO / AEO / GEO Knowledge Section (Below the Fold) */}
      <section className="ot-panel p-6 space-y-6" aria-label="Tool Documentation and FAQ">
        <div>
          <h2 className="text-lg font-bold text-[var(--text-primary)]">{seo.h1}</h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
            {seo.answerFirstSnippet}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              How to use {tool.name} in 3 steps
            </h3>
            <ol className="mt-3 space-y-3">
              {seo.howToSteps.map((st, idx) => (
                <li
                  key={st.name}
                  className="ot-card p-3.5"
                >
                  <div className="text-xs font-semibold text-[var(--accent)]">
                    Step {idx + 1} · {st.name}
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">{st.text}</p>
                </li>
              ))}
            </ol>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Key Local-First Guarantees
            </h3>
            <ul className="mt-3 space-y-2">
              {seo.features.map((feat) => (
                <li
                  key={feat}
                  className="ot-card flex items-start gap-2 px-3.5 py-2.5 text-xs text-[var(--text-primary)]"
                >
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#34D399]" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* FAQ Accordion */}
        <div>
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Frequently Asked Questions
          </h3>
          <div className="mt-3 divide-y divide-[var(--border-soft)] rounded-xl border border-[var(--border)] bg-[var(--bg-card)]">
            {seo.faqs.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={faq.question}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-control)]"
                    aria-expanded={isOpen}
                  >
                    <span>{faq.question}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {isOpen && (
                    <p className="px-4 pb-3 text-xs leading-relaxed text-[var(--text-muted)]">
                      {faq.answer}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Related & Next-Step Tools */}
        {seo.relatedTools.length > 0 && (
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Related & Next-Step Tools
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {seo.relatedTools.map((rt) => (
                <button
                  key={rt.slug}
                  type="button"
                  onClick={() => onNavigateTool(rt.slug)}
                  className="ot-card ot-card-hover flex items-center justify-between px-3.5 py-2.5 text-left"
                >
                  <div className="min-w-0 pr-2">
                    <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
                      {rt.name}
                    </div>
                    <div className="truncate text-[11px] text-[var(--text-muted)]">
                      {rt.description}
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="border-t border-[var(--border-soft)] pt-3">
          <button
            type="button"
            onClick={() => setShowSchema((s) => !s)}
            className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--accent)]"
          >
            <Code className="h-3.5 w-3.5" />
            <span>{showSchema ? 'Hide' : 'Inspect'} embedded JSON-LD Schema.org graph</span>
          </button>
          {showSchema && (
            <pre className="mt-2 max-h-60 overflow-auto rounded-xl border border-[var(--border)] bg-[var(--bg-page-deep)] p-3 font-mono text-[11px] text-[var(--accent)]">
              {JSON.stringify(seo.jsonLdGraph, null, 2)}
            </pre>
          )}
        </div>
      </section>
    </div>
  );
};
