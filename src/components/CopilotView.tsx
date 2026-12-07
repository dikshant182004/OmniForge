import React, { useEffect, useState } from 'react';
import { Sparkles, ArrowRight, Workflow, Play, KeyRound, ShieldCheck } from 'lucide-react';
import { CopilotRecommendation, UserSettings, WorkflowDefinition } from '../types/omniforge';
import { COPILOT_SAMPLE_GOALS, planFromNaturalLanguage } from '../data/workflowsAndCopilot';
import { STUDIO_MAP } from '../data/studios';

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
    <div className="space-y-6">
      <div className="aurora-card rounded-2xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-violet-400">
              <Sparkles className="h-4 w-4" />
              <span>AI Copilot · On-Device Goal-to-Workflow Planner</span>
            </div>
            <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
              Describe what you want to do — OmniForge builds the pipeline.
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Deterministic local intent routing runs offline in 0ms with zero server calls. Load the generated chain into the visual Workflow Engine or launch step 1 directly.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowByok((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span>Optional BYOK Endpoint</span>
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handlePlan(goal);
          }}
          className="mt-5 flex flex-col gap-3 sm:flex-row"
        >
          <input
            type="text"
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="e.g. Make this scanned PDF searchable and small, or clean CSV and export PDF…"
            className="ot-control flex-1 rounded-xl px-4 py-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          />
          <button
            type="submit"
            className="ot-cta inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold"
          >
            <Sparkles className="h-4 w-4" />
            <span>Build Plan</span>
          </button>
        </form>

        <div className="mt-4 flex flex-wrap gap-2">
          {COPILOT_SAMPLE_GOALS.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => handlePlan(sample)}
              className="rounded-lg border border-slate-200/80 px-2.5 py-1 text-xs text-slate-600 transition hover:border-violet-400 hover:text-violet-400 dark:border-slate-800 dark:text-slate-300"
            >
              {sample}
            </button>
          ))}
        </div>

        {showByok && (
          <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs dark:border-slate-800 dark:bg-slate-900/60">
            <div className="mb-2 flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span>Optional Bring-Your-Own-Key (BYOK) — Never stored on any OmniForge server</span>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <input
                type="url"
                value={settings.byokEndpoint}
                onChange={(e) => onUpdateSettings({ byokEndpoint: e.target.value })}
                placeholder="OpenAI-compatible endpoint (e.g. http://localhost:11434/v1)"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                type="text"
                value={settings.byokModel}
                onChange={(e) => onUpdateSettings({ byokModel: e.target.value })}
                placeholder="Model name (e.g. llama3.2)"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                type="password"
                value={byokKeyMemoryOnly}
                onChange={(e) => setByokKeyMemoryOnly(e.target.value)}
                placeholder="Session API key (RAM only, never persisted)"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>
        )}
      </div>

      {/* Proposed Plan */}
      <div className="aurora-card rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Recommended Local Chain
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">{plan.summary}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {plan.steps[0] && (
              <button
                type="button"
                onClick={() => onOpenTool(plan.steps[0].toolSlug)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-4 py-2 text-xs font-semibold text-cyan-600 hover:bg-cyan-500/20 dark:text-cyan-300"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Launch Step 1</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onLoadInWorkflowEngine(plan.workflowTemplate)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-violet-500 px-4 py-2 text-xs font-semibold text-slate-950 shadow-md hover:opacity-95"
            >
              <Workflow className="h-3.5 w-3.5" />
              <span>Load in Workflow Engine</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {plan.steps.map((step, idx) => {
            const studio = STUDIO_MAP[step.studio];
            return (
              <div
                key={step.toolSlug + idx}
                className="relative flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white/60 p-4 dark:border-slate-800 dark:bg-slate-900/60"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Step {idx + 1} · {studio?.shortName}</span>
                    <span className="font-mono">/{step.toolSlug}</span>
                  </div>
                  <h3 className="mt-1.5 text-base font-semibold text-slate-900 dark:text-white">
                    {step.toolName}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{step.reason}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenTool(step.toolSlug)}
                  className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-cyan-600 hover:underline dark:text-cyan-400"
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
