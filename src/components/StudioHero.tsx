import React from 'react';
import { StudioMeta } from '../types/omniforge';
import { StudioIcon } from './StudioIcon';
import { CountUpStat } from './CountUpStat';

interface Props {
  studio: StudioMeta;
  toolCount: number;
  aiCount: number;
  batchCount: number;
}

const StudioMotifVisual: React.FC<{ studio: StudioMeta }> = ({ studio }) => {
  const accent = studio.signatureAccent;
  switch (studio.signatureMotif) {
    case 'paper-stack':
      return (
        <div className="relative flex h-24 w-36 items-center justify-center" aria-hidden="true">
          <div className="absolute h-16 w-14 -rotate-6 rounded-lg border border-[var(--border)] bg-[var(--bg-card)] opacity-60" />
          <div className="absolute h-16 w-14 rotate-3 rounded-lg border border-[var(--border)] bg-[var(--bg-control)] opacity-85" />
          <div
            className="relative flex h-16 w-14 flex-col justify-between rounded-lg border p-2 bg-[var(--bg-card)]"
            style={{ borderColor: accent }}
          >
            <div className="h-1.5 w-7 rounded" style={{ backgroundColor: accent }} />
            <div className="space-y-1">
              <div className="h-1 w-full rounded bg-[var(--border)]" />
              <div className="h-1 w-4/5 rounded bg-[var(--border)]" />
              <div className="h-1 w-3/5 rounded bg-[var(--border)]" />
            </div>
          </div>
        </div>
      );
    case 'filmstrip':
      return (
        <div className="flex h-24 w-40 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] p-2" aria-hidden="true">
          {[0.4, 0.75, 1].map((op, i) => (
            <div
              key={i}
              className="flex-1 h-full rounded-md border border-[var(--border-soft)] flex flex-col justify-between p-1"
              style={{ backgroundColor: `${accent}${i === 2 ? '33' : '15'}`, opacity: op }}
            >
              <div className="flex justify-between">
                <span className="h-1 w-1 rounded-full bg-[var(--text-dim)]" />
                <span className="h-1 w-1 rounded-full bg-[var(--text-dim)]" />
              </div>
              <div className="h-4 rounded-sm" style={{ backgroundColor: `${accent}40` }} />
            </div>
          ))}
        </div>
      );
    case 'timeline-strip':
      return (
        <div className="flex h-24 w-44 flex-col justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] p-2.5" aria-hidden="true">
          <div className="flex items-center gap-1">
            <span className="h-2.5 w-16 rounded" style={{ backgroundColor: accent }} />
            <span className="h-2.5 w-12 rounded bg-[var(--bg-control)] border border-[var(--border)]" />
          </div>
          <div className="flex items-center gap-1 pl-4">
            <span className="h-2.5 w-20 rounded bg-[var(--bg-control)] border border-[var(--border)]" />
            <span className="h-2.5 w-10 rounded" style={{ backgroundColor: `${accent}88` }} />
          </div>
          <div className="h-0.5 w-full rounded bg-[var(--border)]" />
        </div>
      );
    case 'waveform':
      return (
        <div className="flex h-24 w-40 items-end justify-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-3 py-4" aria-hidden="true">
          {[35, 65, 90, 50, 80, 100, 60, 85, 45, 70, 55, 40].map((h, i) => (
            <span
              key={i}
              className="ot-wave-bar w-1.5 rounded-full"
              style={{
                height: `${Math.round((h / 100) * 52)}px`,
                backgroundColor: accent,
                animationDelay: `${i * 110}ms`,
              }}
            />
          ))}
        </div>
      );
    case 'grid-cells':
      return (
        <div className="grid h-24 w-36 grid-cols-3 gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] p-2" aria-hidden="true">
          {Array.from({ length: 9 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded border border-[var(--border-soft)]"
              style={{
                backgroundColor: idx === 0 || idx === 4 || idx === 8 ? `${accent}35` : 'var(--bg-control)',
              }}
            />
          ))}
        </div>
      );
    case 'terminal':
      return (
        <div className="flex h-24 w-44 flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--bg-card)] p-2.5 font-mono text-[10px]" aria-hidden="true">
          <div className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#F87171]/70" />
            <span className="h-2 w-2 rounded-full bg-[#F2C94C]/70" />
            <span className="h-2 w-2 rounded-full bg-[#34D399]/70" />
          </div>
          <div className="space-y-1">
            <div style={{ color: accent }}>$ omniforge --verify</div>
            <div className="text-[var(--text-muted)]">AES / JWT / AST OK</div>
          </div>
        </div>
      );
    case 'gradient-swatch':
      return (
        <div className="flex h-24 w-36 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] p-2.5" aria-hidden="true">
          <div
            className="h-14 w-14 rounded-lg border border-white/10"
            style={{ background: `linear-gradient(135deg, ${accent}, #8B7CF6)` }}
          />
          <div className="space-y-1.5 flex-1">
            <div className="h-2 w-full rounded bg-[var(--bg-control)]" />
            <div className="h-2 w-4/5 rounded bg-[var(--bg-control)]" />
            <div className="h-2 w-3/5 rounded" style={{ backgroundColor: accent }} />
          </div>
        </div>
      );
    case 'type-specimen':
      return (
        <div className="flex h-24 w-36 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg-card)] p-2" aria-hidden="true">
          <span className="text-3xl font-bold tracking-tight" style={{ color: accent }}>
            Aa
          </span>
          <span className="ml-2 text-xs font-mono text-[var(--text-muted)]">UTF-8</span>
        </div>
      );
    default:
      return (
        <div
          className="flex h-24 w-28 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg-card)]"
          style={{ boxShadow: `0 0 28px -12px ${accent}80` }}
          aria-hidden="true"
        >
          <div
            className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/10 text-[#F2F5F5]"
            style={{ backgroundColor: studio.tileTint, color: accent }}
          >
            <StudioIcon name={studio.iconName} className="h-6 w-6" />
          </div>
        </div>
      );
  }
};

export const StudioHero: React.FC<Props> = ({ studio, toolCount, aiCount, batchCount }) => {
  return (
    <section
      className="ot-panel relative overflow-hidden p-6 sm:p-7"
      style={{ '--studio-accent': studio.signatureAccent } as React.CSSProperties}
    >
      <div
        className="pointer-events-none absolute -top-24 right-8 h-56 w-72 rounded-full opacity-20 blur-3xl"
        style={{ backgroundColor: studio.signatureAccent }}
      />
      <div className="relative flex flex-wrap items-center justify-between gap-6">
        <div className="max-w-2xl space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider">
            <span
              className="inline-flex items-center gap-1.5"
              style={{ color: studio.signatureAccent }}
            >
              <StudioIcon name={studio.iconName} className="h-3.5 w-3.5" />
              <span>{studio.shortName} Studio</span>
            </span>
            <span className="text-[var(--text-dim)]">·</span>
            <span className="text-[var(--text-muted)] tabular-nums">
              <CountUpStat value={toolCount} /> local tools
            </span>
            {aiCount > 0 && (
              <>
                <span className="text-[var(--text-dim)]">·</span>
                <span className="text-[var(--text-muted)]">{aiCount} on-device AI</span>
              </>
            )}
            {batchCount > 0 && (
              <>
                <span className="text-[var(--text-dim)]">·</span>
                <span className="text-[var(--text-muted)]">{batchCount} batch-ready</span>
              </>
            )}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            {studio.name}
          </h1>
          <p className="text-sm leading-relaxed text-[var(--text-muted)]">{studio.definition}</p>
        </div>

        <div className="hidden sm:block shrink-0">
          <StudioMotifVisual studio={studio} />
        </div>
      </div>
    </section>
  );
};
