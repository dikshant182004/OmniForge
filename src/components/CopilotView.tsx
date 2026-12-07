import React, { useEffect, useState } from 'react';
import { Sparkles, ArrowRight, Workflow, Play, KeyRound, ShieldCheck } from 'lucide-react';
import { CopilotRecommendation, UserSettings, WorkflowDefinition } from '../types/omniforge';
import { COPILOT_SAMPLE_GOALS, planFromNaturalLanguage } from '../data/workflowsAndCopilot';
import { STUDIO_INDEX_CODE, STUDIO_MAP } from '../data/studios';
import { SectionHeader } from './ui/WorkshopPrimitives';

interface Props {
  initialGoal?: string;
  settings: UserSettings;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onLoadInWorkflowEngine: (wf: WorkflowDefinition) => void;
  onOpenTool: (slug: string) => void;
}

export const CopilotView: React.FC<Props> = ({
  initialGoal,
  settings,
  onUpdateSettings,
  onLoadInWorkflowEngine,
  onOpenTool,
}) => {
  const [goal, setGoal] = useState(initialGoal || COPILOT_SAMPLE_GOALS[0]);
  const [plan, setPlan] = useState<CopilotRecommendation>(() =>
    planFromNaturalLanguage(initialGoal || COPILOT_SAMPLE_GOALS[0])
  );
  const [byokKeyMemoryOnly, setByokKeyMemoryOnly] = useState('');
  const [showByok, setShowByok] = useState(false);

  useEffect(() => {
    if (initialGoal) {
      setGoal(initialGoal);
      setPlan(planFromNaturalLanguage(initialGoal));
    }
  }, [initialGoal]);

  const handlePlan = (inputGoal: string) => {
    setGoal(inputGoal);
    setPlan(planFromNaturalLanguage(inputGoal));
  };

  return (
    <div className="space-y-8">
      {/* Task Composer Sheet */}
      <div className="of-sheet p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-4">
          <div className="max-w-2xl space-y-1.5">
            <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>AI COPILOT · LOCAL PIPELINE PLANNER</span>
            </div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Describe an operation — assemble the local tool chain.
            </h1>
            <p className="text-sm leading-relaxed text-[var(--text-muted)]">
              Deterministic intent routing runs offline in memory with zero network calls. Open any step directly or load the sequence into the visual Workflow Engine.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowByok((v) => !v)}
            className="of-control inline-flex items-center gap-1.5 px-3 py-2 font-mono text-xs font-medium"
          >
            <KeyRound className="h-3.5 w-3.5 text-[var(--tech-blue)]" />
            <span>{showByok ? 'Hide BYOK Config' : 'Optional BYOK Endpoint'}</span>
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handlePlan(goal);
          }}
          className="flex flex-col gap-3 sm:flex-row"
        >
          <input
            type="text"
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="e.g. Make this scanned PDF searchable and small, or clean CSV and export PDF…"
            className="of-control flex-1 px-4 py-3 text-sm focus:border-[var(--accent)] focus:outline-none"
          />
          <button
            type="submit"
            className="of-cta inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-4 w-4" />
            <span>Build Plan</span>
          </button>
        </form>

        {/* Sample Goal Prompts */}
        <div className="space-y-1.5">
          <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-dim)]">
            Example Operations
          </div>
          <div className="flex flex-wrap gap-2">
            {COPILOT_SAMPLE_GOALS.map((sample) => {
              const active = goal === sample;
              return (
                <button
                  key={sample}
                  type="button"
                  onClick={() => handlePlan(sample)}
                  className={`border px-2.5 py-1.5 text-left text-xs transition ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--bg-control)] font-medium text-[var(--text-primary)]'
                      : 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {sample}
                </button>
              );
            })}
          </div>
        </div>

        {showByok && (
          <div className="border border-[var(--border)] bg-[var(--bg-control)]/70 p-4 text-xs space-y-3">
            <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
              <ShieldCheck className="h-4 w-4 text-[var(--status-ok)]" />
              <span>Bring-Your-Own-Key (BYOK) — Session RAM Only, Never Uploaded to OmniForge</span>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <input
                type="url"
                value={settings.byokEndpoint}
                onChange={(e) => onUpdateSettings({ byokEndpoint: e.target.value })}
                placeholder="OpenAI-compatible URL (e.g. http://localhost:11434/v1)"
                className="of-control px-3 py-2 font-mono text-xs"
              />
              <input
                type="text"
                value={settings.byokModel}
                onChange={(e) => onUpdateSettings({ byokModel: e.target.value })}
                placeholder="Model name (e.g. llama3.2)"
                className="of-control px-3 py-2 font-mono text-xs"
              />
              <input
                type="password"
                value={byokKeyMemoryOnly}
                onChange={(e) => setByokKeyMemoryOnly(e.target.value)}
                placeholder="Session API key (RAM only)"
                className="of-control px-3 py-2 font-mono text-xs"
              />
            </div>
          </div>
        )}
      </div>

      {/* Generated Local Execution Plan */}
      <div className="of-sheet p-6 space-y-6">
        <SectionHeader
          indexCode="01"
          eyebrow="Synthesized Sequence"
          title="Recommended Local Chain"
          subtitle={plan.summary}
          action={
            <div className="flex flex-wrap items-center gap-2">
              {plan.steps[0] && (
                <button
                  type="button"
                  onClick={() => onOpenTool(plan.steps[0].toolSlug)}
                  className="of-control inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
                >
                  <Play className="h-3.5 w-3.5 text-[var(--tech-blue)]" />
                  <span>Launch Step 1</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onLoadInWorkflowEngine(plan.workflowTemplate)}
                className="of-cta inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
              >
                <Workflow className="h-3.5 w-3.5" />
                <span>Load in Workflow Engine</span>
              </button>
            </div>
          }
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {plan.steps.map((step, idx) => {
            const studio = STUDIO_MAP[step.studio];
            const code = STUDIO_INDEX_CODE[step.studio] ?? '00';
            return (
              <div
                key={step.toolSlug + idx}
                className="of-card flex flex-col justify-between p-4"
              >
                <div>
                  <div className="flex items-center justify-between border-b border-[var(--border-soft)] pb-2 font-mono text-[10px] uppercase text-[var(--text-dim)]">
                    <span className="font-semibold text-[var(--accent)]">
                      STEP 0{idx + 1} · {code} {studio?.shortName}
                    </span>
                    <span>/{step.toolSlug}</span>
                  </div>
                  <h3 className="mt-3 font-display text-lg font-semibold text-[var(--text-primary)]">
                    {step.toolName}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                    {step.reason}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenTool(step.toolSlug)}
                  className="of-link mt-4 inline-flex items-center gap-1 font-mono text-xs font-semibold hover:underline"
                >
                  <span>Open {step.toolName}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
