import React from 'react';
import { LucideIcon } from 'lucide-react';

interface SectionHeaderProps {
  indexCode?: string;
  eyebrow: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  indexCode,
  eyebrow,
  title,
  subtitle,
  action,
}) => (
  <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-4">
    <div className="min-w-0 space-y-1.5">
      <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-dim)]">
        {indexCode && (
          <span className="font-semibold text-[var(--accent)] tabular-nums">
            {indexCode}
          </span>
        )}
        {indexCode && <span>/</span>}
        <span>{eyebrow}</span>
      </div>
      <h2 className="font-display text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
        {title}
      </h2>
      {subtitle && (
        <p className="max-w-2xl text-sm leading-relaxed text-[var(--text-muted)]">
          {subtitle}
        </p>
      )}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  action,
}) => (
  <div className="of-card border-dashed p-8 text-center">
    {Icon && (
      <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-muted)]">
        <Icon className="h-4 w-4" />
      </div>
    )}
    <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
      {title}
    </h3>
    <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[var(--text-muted)]">
      {description}
    </p>
    {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
  </div>
);

interface KeyCapProps {
  children: React.ReactNode;
  accent?: boolean;
}

export const MetadataKey: React.FC<KeyCapProps> = ({ children, accent = false }) => (
  <span
    className={`of-key inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium uppercase ${
      accent ? 'border-[var(--accent)]/40 text-[var(--accent)]' : ''
    }`}
  >
    {children}
  </span>
);

interface SpecRowProps {
  label: string;
  value: React.ReactNode;
}

export const SpecRow: React.FC<SpecRowProps> = ({ label, value }) => (
  <div className="flex items-baseline justify-between gap-4 border-b border-[var(--border-soft)] py-2 text-xs last:border-b-0">
    <dt className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-dim)]">
      {label}
    </dt>
    <dd className="text-right font-mono font-medium text-[var(--text-primary)] tabular-nums">
      {value}
    </dd>
  </div>
);
