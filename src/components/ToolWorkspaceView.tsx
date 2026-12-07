import React, { useMemo, useState } from 'react';
import {
  ChevronRight, Bookmark, ShieldCheck, Undo2, ChevronDown, ArrowRight,
  Cpu, Code, CheckCircle2, Layers
} from 'lucide-react';
import {
  PipelineArtifact,
  PipelineStep,
  StudioId,
  ToolDefinition,
  UserSettings,
} from '../types/omniforge';
import { STUDIO_INDEX_CODE, STUDIO_MAP } from '../data/studios';
import { buildToolSEO } from '../data/seoEngine';
import { PdfWorkbench } from './workbenches/PdfWorkbench';
import { ImageWorkbench } from './workbenches/ImageWorkbench';
import { MediaWorkbench } from './workbenches/MediaWorkbench';
import { DataDevTextWorkbench } from './workbenches/DataDevTextWorkbench';
import { BizSocialUtilSecProdWorkbench } from './workbenches/BizSocialUtilSecProdWorkbench';
import { P2PShareView } from './P2PShareView';
import { formatBytes } from '../services/download';

export type LayoutFamilyId =
  | 'utility'
  | 'text-code'
  | 'document-queue'
  | 'image-canvas'
  | 'media-timeline'
  | 'data-schema'
  | 'creative-studio'
  | 'ai-operation';

export function getToolLayoutFamily(tool: ToolDefinition): {
  id: LayoutFamilyId;
  code: string;
  label: string;
  spec: string;
} {
  if (tool.isAI) {
    return {
      id: 'ai-operation',
      code: 'FAMILY H',
      label: 'On-Device AI Operation',
      spec: `MODEL RUNTIME · ${tool.aiModelSize || 'LOCAL CACHE'} · ZERO EGRESS`,
    };
  }
  if (tool.engine === 'pdf-workbench' || tool.engine === 'files-workbench' || tool.studio === 'product') {
    return {
      id: 'document-queue',
      code: 'FAMILY C',
      label: 'Document & File Queue',
      spec: 'INTAKE QUEUE · WORKER STREAM · ARTIFACT EXPORT',
    };
  }
  if (tool.engine === 'image-workbench' || tool.engine === 'image-ai') {
    return {
      id: 'image-canvas',
      code: 'FAMILY D',
      label: 'Image Canvas & Specimen',
      spec: 'CANVAS 2D · PIXEL / VECTOR SPECIMEN · BYTE DELTA',
    };
  }
  if (tool.engine === 'video-workbench' || tool.engine === 'audio-workbench') {
    return {
      id: 'media-timeline',
      code: 'FAMILY E',
      label: 'Media Timeline & DSP Deck',
      spec: 'TRANSPORT DECK · FRAME / SAMPLE ACCURATE · LOCAL ENCODE',
    };
  }
  if (tool.engine === 'data-workbench') {
    return {
      id: 'data-schema',
      code: 'FAMILY F',
      label: 'Tabular & Schema Workbench',
      spec: 'PARSER · SCHEMA INFERENCE · STRUCTURED EXPORT',
    };
  }
  if (tool.engine === 'dev-workbench' || tool.engine === 'text-workbench') {
    return {
      id: 'text-code',
      code: 'FAMILY B',
      label: 'Text & Code Transform',
      spec: 'STDIN BUFFER · DETERMINISTIC TRANSFORM · STDOUT',
    };
  }
  if (tool.engine === 'design-workbench' || tool.engine === 'social-workbench') {
    return {
      id: 'creative-studio',
      code: 'FAMILY G',
      label: 'Creative & Visual Studio',
      spec: 'ASPECT SAFE FRAME · COLOR / SVG SPEC · EXPORTABLE ASSET',
    };
  }
  return {
    id: 'utility',
    code: 'FAMILY A',
    label: 'Precision Utility Instrument',
    spec: 'DIRECT INPUT · INSTANT COMPUTE · SPEC LOG',
  };
}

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
  const studioCode = STUDIO_INDEX_CODE[tool.studio] ?? '00';
  const family = useMemo(() => getToolLayoutFamily(tool), [tool]);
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
    <div
      className="space-y-8"
      data-layout-family={family.id}
      style={{ '--studio-accent': studio?.signatureAccent || 'var(--accent)' } as React.CSSProperties}
    >
      {/* Breadcrumb + Architectural Tool Masthead */}
      <div className="of-sheet p-5 sm:p-6">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-[var(--text-dim)]">
          <button type="button" onClick={onNavigateHome} className="hover:text-[var(--accent)]">
            OMNIFORGE
          </button>
          <ChevronRight className="h-3 w-3" />
          <button
            type="button"
            onClick={() => onNavigateStudio(tool.studio)}
            className="hover:text-[var(--accent)] uppercase"
          >
            {studioCode} · {studio?.shortName ?? tool.studio}
          </button>
          <ChevronRight className="h-3 w-3" />
          <span className="font-semibold text-[var(--text-primary)]">{tool.name}</span>
        </nav>

        <div className="mt-4 flex flex-wrap items-start justify-between gap-4 border-t border-[var(--border-soft)] pt-4">
          <div className="max-w-3xl space-y-2">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-dim)]">
              <span className="font-semibold text-[var(--tech-blue)]">{family.code}</span>
              <span>/</span>
              <span>{family.label}</span>
              <span>/</span>
              <span className="text-[var(--status-ok)] inline-flex items-center gap-1">
                <ShieldCheck className="h-3 w-3" />
                DEVICE-LOCAL (0 UPLOADS)
              </span>
            </div>

            <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              {tool.name}
            </h1>
            <p className="text-sm leading-relaxed text-[var(--text-muted)]">
              {tool.description}
            </p>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1 font-mono text-[11px] text-[var(--text-muted)]">
              <span>IN: {tool.accepts.slice(0, 4).join(', ')}</span>
              <span className="text-[var(--text-dim)]">→</span>
              <span>OUT: {tool.outputs.join(', ')}</span>
              {tool.isAI && (
                <>
                  <span className="text-[var(--text-dim)]">·</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[var(--accent)]">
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
            className={`inline-flex items-center gap-1.5 rounded-[3px] border px-3 py-2 font-mono text-xs font-medium transition shrink-0 ${
              isFavorite
                ? 'border-[var(--accent)] bg-[var(--bg-control)] text-[var(--accent)]'
                : 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Bookmark className={`h-3.5 w-3.5 ${isFavorite ? 'fill-current' : ''}`} />
            <span>{isFavorite ? 'Bookmarked' : 'Bookmark'}</span>
          </button>
        </div>

        {/* Layout Family Operational Ribbon */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-soft)] pt-3 font-mono text-[10px] uppercase tracking-wider text-[var(--text-dim)]">
          <span>{family.spec}</span>
          <span>/{tool.slug}</span>
        </div>

        {/* Pipeline Trail Breadcrumb */}
        {pipelineSteps.length > 0 && (
          <div className="mt-3 border-t border-[var(--border)] pt-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">
                <Layers className="h-3.5 w-3.5" />
                <span>Pipeline Trail:</span>
              </span>
              {pipelineSteps.map((step, idx) => (
                <React.Fragment key={step.id}>
                  {idx > 0 && <ArrowRight className="h-3 w-3 text-[var(--text-dim)]" />}
                  <button
                    type="button"
                    onClick={() => onRevertPipelineStep(idx)}
                    title="Revert & open this step's artifact"
                    className="of-control inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium"
                  >
                    <span>{idx + 1}. {step.toolName}</span>
                    <span className="font-mono text-[var(--text-dim)] tabular-nums">
                      ({formatBytes(step.artifact.size)})
                    </span>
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

      {/* Programmatic SEO / AEO / GEO Knowledge Dossier (Below the Fold) */}
      <section className="of-sheet p-6 space-y-6" aria-label="Tool Documentation and FAQ">
        <div className="border-b border-[var(--border)] pb-4">
          <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-dim)]">
            DOCUMENTATION · SPECIFICATION &amp; FAQ
          </div>
          <h2 className="mt-1 font-display text-xl font-semibold text-[var(--text-primary)]">{seo.h1}</h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--text-muted)]">
            {seo.answerFirstSnippet}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div>
            <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              Procedure (3 Steps)
            </h3>
            <ol className="mt-3 divide-y divide-[var(--border-soft)] border border-[var(--border)] bg-[var(--bg-card)]">
              {seo.howToSteps.map((st, idx) => (
                <li key={st.name} className="p-3.5">
                  <div className="font-mono text-[11px] font-semibold uppercase text-[var(--accent)]">
                    0{idx + 1} / {st.name}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">{st.text}</p>
                </li>
              ))}
            </ol>
          </div>

          <div>
            <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              Local-First Guarantees
            </h3>
            <ul className="mt-3 divide-y divide-[var(--border-soft)] border border-[var(--border)] bg-[var(--bg-card)]">
              {seo.features.map((feat) => (
                <li key={feat} className="flex items-start gap-2.5 px-3.5 py-2.5 text-xs text-[var(--text-primary)]">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--status-ok)]" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* FAQ Accordion */}
        <div>
          <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
            Frequently Asked Questions
          </h3>
          <div className="mt-3 divide-y divide-[var(--border-soft)] border border-[var(--border)] bg-[var(--bg-card)]">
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
            <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              Related &amp; Next-Step Instruments
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {seo.relatedTools.map((rt) => (
                <button
                  key={rt.slug}
                  type="button"
                  onClick={() => onNavigateTool(rt.slug)}
                  className="of-card of-card-hover flex items-center justify-between px-3.5 py-2.5 text-left"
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
            className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--text-muted)] hover:text-[var(--accent)]"
          >
            <Code className="h-3.5 w-3.5" />
            <span>{showSchema ? 'Hide' : 'Inspect'} embedded JSON-LD Schema.org graph</span>
          </button>
          {showSchema && (
            <pre className="mt-2 max-h-60 overflow-auto border border-[var(--border)] bg-[var(--bg-page-deep)] p-3 font-mono text-[11px] text-[var(--text-primary)]">
              {JSON.stringify(seo.jsonLdGraph, null, 2)}
            </pre>
          )}
        </div>
      </section>
    </div>
  );
};
