import React from 'react';
import { StudioMeta } from '../types/omniforge';
import { STUDIO_INDEX_CODE } from '../data/studios';
import { StudioIcon } from './StudioIcon';
import { CountUpStat } from './CountUpStat';

interface Props {
  studio: StudioMeta;
  toolCount: number;
  aiCount: number;
  batchCount: number;
}

const StudioArchitecturalPlate: React.FC<{ studio: StudioMeta }> = ({ studio }) => {
  const accent = studio.signatureAccent;
  switch (studio.id) {
    case 'document':
      return (
        <div className="hidden sm:flex flex-col justify-between border border-[var(--border)] bg-[var(--bg-card)] p-3 w-52 h-28" aria-hidden="true">
          <div className="flex items-center justify-between border-b border-[var(--border-soft)] pb-1.5 font-mono text-[9px] uppercase tracking-wider text-[var(--text-dim)]">
            <span>FOLIO · A4 / LTR</span>
            <span style={{ color: accent }}>PDF/A</span>
          </div>
          <div className="space-y-1.5 py-1">
            <div className="h-1.5 w-3/4 bg-[var(--text-primary)]/80" />
            <div className="h-1 w-full bg-[var(--border)]" />
            <div className="h-1 w-5/6 bg-[var(--border)]" />
            <div className="h-1 w-2/3 bg-[var(--border)]" />
          </div>
          <div className="flex justify-between font-mono text-[9px] text-[var(--text-dim)]">
            <span>OCR · REDACT</span>
            <span>WORKER</span>
          </div>
        </div>
      );
    case 'image':
      return (
        <div className="hidden sm:flex flex-col justify-between border border-[var(--border)] bg-[var(--bg-card)] p-2.5 w-52 h-28" aria-hidden="true">
          <div className="flex items-center justify-between font-mono text-[9px] text-[var(--text-dim)]">
            <span>CONTACT SHEET</span>
            <span style={{ color: accent }}>sRGB</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5 flex-1 py-1.5">
            {[1, 2, 3].map((f) => (
              <div
                key={f}
                className="relative border border-[var(--border)] bg-[var(--bg-control)] flex items-end p-1"
              >
                <span className="font-mono text-[8px] text-[var(--text-dim)]">0{f}A</span>
                {f === 2 && (
                  <span className="absolute right-1 top-1 h-1.5 w-1.5" style={{ backgroundColor: accent }} />
                )}
              </div>
            ))}
          </div>
          <div className="font-mono text-[9px] text-[var(--text-dim)]">PNG · WEBP · SVG</div>
        </div>
      );
    case 'video':
      return (
        <div className="hidden sm:flex flex-col justify-between border border-[var(--border)] bg-[var(--bg-card)] p-2.5 w-56 h-28" aria-hidden="true">
          <div className="flex items-center justify-between font-mono text-[9px] text-[var(--text-dim)] tabular-nums">
            <span>00:00:00:00</span>
            <span style={{ color: accent }}>24 FPS</span>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-1">
              <span className="font-mono text-[8px] text-[var(--text-dim)] w-4">V1</span>
              <span className="h-3 flex-1 border border-[var(--border)]" style={{ backgroundColor: `${accent}30` }} />
              <span className="h-3 w-12 border border-[var(--border)] bg-[var(--bg-control)]" />
            </div>
            <div className="flex items-center gap-1">
              <span className="font-mono text-[8px] text-[var(--text-dim)] w-4">A1</span>
              <span className="h-2.5 w-10 border border-[var(--border)] bg-[var(--bg-control)]" />
              <span className="h-2.5 flex-1 border border-[var(--border)] bg-[var(--bg-control)]" />
            </div>
          </div>
          <div className="flex justify-between border-t border-[var(--border-soft)] pt-1 font-mono text-[8px] text-[var(--text-dim)]">
            <span>|····|····|····|····|</span>
            <span>MP4/WEBM</span>
          </div>
        </div>
      );
    case 'audio':
      return (
        <div className="hidden sm:flex flex-col justify-between border border-[var(--border)] bg-[var(--bg-card)] p-2.5 w-52 h-28" aria-hidden="true">
          <div className="flex items-center justify-between font-mono text-[9px] text-[var(--text-dim)]">
            <span>DSP · 48kHz</span>
            <span style={{ color: accent }}>-0.3 dBFS</span>
          </div>
          <div className="flex items-end justify-between gap-1 h-11 px-1 border-y border-[var(--border-soft)] py-1.5">
            {[28, 52, 85, 42, 76, 94, 60, 88, 36, 70, 48, 30, 62, 44].map((h, i) => (
              <span
                key={i}
                className="w-1.5"
                style={{
                  height: `${Math.round((h / 100) * 30)}px`,
                  backgroundColor: h > 80 ? accent : 'var(--text-dim)',
                }}
              />
            ))}
          </div>
          <div className="font-mono text-[9px] text-[var(--text-dim)]">WAV · MP3 · FFT</div>
        </div>
      );
    case 'data':
      return (
        <div className="hidden sm:flex flex-col justify-between border border-[var(--border)] bg-[var(--bg-card)] p-2.5 w-52 h-28" aria-hidden="true">
          <div className="flex justify-between font-mono text-[9px] text-[var(--text-dim)]">
            <span>SCHEMA LEDGER</span>
            <span style={{ color: accent }}>RFC-4180</span>
          </div>
          <div className="grid grid-cols-4 border border-[var(--border)] text-center font-mono text-[8px] text-[var(--text-muted)]">
            <span className="border-b border-r border-[var(--border)] bg-[var(--bg-control)] py-0.5">ID</span>
            <span className="border-b border-r border-[var(--border)] bg-[var(--bg-control)] py-0.5">KEY</span>
            <span className="border-b border-r border-[var(--border)] bg-[var(--bg-control)] py-0.5">TYPE</span>
            <span className="border-b border-[var(--border)] bg-[var(--bg-control)] py-0.5">SQL</span>
            <span className="border-r border-[var(--border-soft)] py-0.5">01</span>
            <span className="border-r border-[var(--border-soft)] py-0.5">usr</span>
            <span className="border-r border-[var(--border-soft)] py-0.5">str</span>
            <span className="py-0.5" style={{ color: accent }}>OK</span>
          </div>
          <div className="font-mono text-[9px] text-[var(--text-dim)]">CSV · JSON · YAML · SQL</div>
        </div>
      );
    case 'developer':
      return (
        <div className="hidden sm:flex flex-col justify-between border border-[var(--border)] bg-[var(--bg-card)] p-2.5 w-52 h-28 font-mono" aria-hidden="true">
          <div className="flex justify-between border-b border-[var(--border-soft)] pb-1 text-[9px] text-[var(--text-dim)]">
            <span>CLI / INSPECTOR</span>
            <span style={{ color: accent }}>LOCAL</span>
          </div>
          <div className="space-y-0.5 text-[10px]">
            <div style={{ color: accent }}>$ verify --sha256</div>
            <div className="text-[var(--text-muted)]">JWT · REGEX · AST</div>
            <div className="text-[var(--text-dim)]">EXIT 0 (0ms net)</div>
          </div>
          <div className="text-[9px] text-[var(--text-dim)]">WEB CRYPTO ACTIVE</div>
        </div>
      );
    case 'design':
      return (
        <div className="hidden sm:flex flex-col justify-between border border-[var(--border)] bg-[var(--bg-card)] p-2.5 w-52 h-28" aria-hidden="true">
          <div className="flex justify-between font-mono text-[9px] text-[var(--text-dim)]">
            <span>SPECIMEN · OKLCH</span>
            <span style={{ color: accent }}>WCAG AA</span>
          </div>
          <div className="grid grid-cols-4 gap-1 h-9">
            <span className="border border-[var(--border)] bg-[#F4F1E9]" />
            <span className="border border-[var(--border)] bg-[#E65C35]" />
            <span className="border border-[var(--border)] bg-[#466B78]" />
            <span className="border border-[var(--border)] bg-[#20211F]" />
          </div>
          <div className="font-mono text-[9px] text-[var(--text-dim)]">SVG · CSS · TOKENS</div>
        </div>
      );
    case 'text':
      return (
        <div className="hidden sm:flex flex-col justify-between border border-[var(--border)] bg-[var(--bg-card)] p-2.5 w-52 h-28" aria-hidden="true">
          <div className="flex justify-between font-mono text-[9px] text-[var(--text-dim)]">
            <span>TYPE SPECIMEN</span>
            <span>65 CH</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-display text-3xl font-semibold" style={{ color: accent }}>
              Aa
            </span>
            <span className="font-mono text-[10px] text-[var(--text-muted)]">
              Fraunces · UTF-8
            </span>
          </div>
          <div className="font-mono text-[9px] text-[var(--text-dim)]">MD · DIFF · REDACT</div>
        </div>
      );
    case 'business':
      return (
        <div className="hidden sm:flex flex-col justify-between border border-[var(--border)] bg-[var(--bg-card)] p-2.5 w-52 h-28 font-mono" aria-hidden="true">
          <div className="flex justify-between border-b border-[var(--border-soft)] pb-1 text-[9px] text-[var(--text-dim)]">
            <span>LEDGER INV-09</span>
            <span style={{ color: accent }}>GST/VAT</span>
          </div>
          <div className="space-y-1 text-[9px] text-[var(--text-muted)] tabular-nums">
            <div className="flex justify-between"><span>SUBTOTAL</span><span>1,240.00</span></div>
            <div className="flex justify-between"><span>MARGIN</span><span>38.4%</span></div>
          </div>
          <div className="border-t border-[var(--border-soft)] pt-1 text-[9px] text-[var(--text-dim)]">
            PRINT PDF READY
          </div>
        </div>
      );
    case 'social':
      return (
        <div className="hidden sm:flex flex-col justify-between border border-[var(--border)] bg-[var(--bg-card)] p-2.5 w-52 h-28" aria-hidden="true">
          <div className="flex justify-between font-mono text-[9px] text-[var(--text-dim)]">
            <span>SAFE AREA</span>
            <span style={{ color: accent }}>9:16 · 16:9</span>
          </div>
          <div className="flex items-center justify-center gap-2 flex-1 py-1">
            <div className="h-11 w-11 border border-[var(--border)] bg-[var(--bg-control)] flex items-center justify-center font-mono text-[8px] text-[var(--text-dim)]">
              1:1
            </div>
            <div className="h-11 w-7 border border-dashed border-[var(--accent)] flex items-center justify-center font-mono text-[8px] text-[var(--accent)]">
              9:16
            </div>
            <div className="h-8 w-14 border border-[var(--border)] bg-[var(--bg-control)] flex items-center justify-center font-mono text-[8px] text-[var(--text-dim)]">
              16:9
            </div>
          </div>
          <div className="font-mono text-[9px] text-[var(--text-dim)]">THUMB · THREAD · MEME</div>
        </div>
      );
    case 'utilities':
      return (
        <div className="hidden sm:flex flex-col justify-between border border-[var(--border)] bg-[var(--bg-card)] p-2.5 w-52 h-28 font-mono" aria-hidden="true">
          <div className="flex justify-between border-b border-[var(--border-soft)] pb-1 text-[9px] text-[var(--text-dim)]">
            <span>INSTRUMENT DIAL</span>
            <span style={{ color: accent }}>SI / QR</span>
          </div>
          <div className="grid grid-cols-4 gap-1 text-center text-[9px] text-[var(--text-muted)]">
            {['sin', 'cos', 'log', 'π', '7', '8', '9', '÷'].map((k) => (
              <span key={k} className="border border-[var(--border-soft)] bg-[var(--bg-control)] py-0.5">
                {k}
              </span>
            ))}
          </div>
          <div className="text-[9px] text-[var(--text-dim)]">CALC · QR · TIMER</div>
        </div>
      );
    case 'security':
      return (
        <div className="hidden sm:flex flex-col justify-between border-2 border-[var(--border-strong)] bg-[var(--bg-card)] p-2.5 w-52 h-28 font-mono" aria-hidden="true">
          <div className="flex justify-between text-[9px] text-[var(--text-dim)]">
            <span>ZERO-EGRESS VAULT</span>
            <span style={{ color: accent }}>AES-256</span>
          </div>
          <div className="border-y border-[var(--border-soft)] py-1.5 text-[10px] text-[var(--text-primary)]">
            GCM · PBKDF2 · TOTP
            <div className="text-[9px] text-[var(--text-dim)]">NO KEY PERSISTENCE</div>
          </div>
          <div className="text-[9px] text-[var(--status-ok)]">DEVICE CRYPTO ONLY</div>
        </div>
      );
    default:
      return (
        <div className="hidden sm:flex flex-col justify-between border border-[var(--border)] bg-[var(--bg-card)] p-2.5 w-52 h-28 font-mono" aria-hidden="true">
          <div className="flex justify-between text-[9px] text-[var(--text-dim)]">
            <span>STUDIO {STUDIO_INDEX_CODE[studio.id] ?? '13'}</span>
            <span style={{ color: accent }}>DTLS / ZIP</span>
          </div>
          <div className="flex items-center gap-2 py-1">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-[3px] text-[#F4F1E9]"
              style={{ backgroundColor: studio.tileTint }}
            >
              <StudioIcon name={studio.iconName} className="h-4 w-4" />
            </div>
            <div className="text-[10px] text-[var(--text-muted)]">
              P2P · RECORD · ARCHIVE
            </div>
          </div>
          <div className="text-[9px] text-[var(--text-dim)]">CLIENT WORKBENCH</div>
        </div>
      );
  }
};

export const StudioHero: React.FC<Props> = ({ studio, toolCount, aiCount, batchCount }) => {
  const code = STUDIO_INDEX_CODE[studio.id] ?? '00';
  return (
    <section
      className="of-sheet p-5 sm:p-7"
      style={{ '--studio-accent': studio.signatureAccent } as React.CSSProperties}
    >
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div className="max-w-2xl space-y-2.5">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-dim)]">
            <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: studio.signatureAccent }}>
              <StudioIcon name={studio.iconName} className="h-3.5 w-3.5" />
              <span>STUDIO {code}</span>
            </span>
            <span>/</span>
            <span className="tabular-nums text-[var(--text-primary)]">
              <CountUpStat value={toolCount} /> INSTRUMENTS
            </span>
            {aiCount > 0 && (
              <>
                <span>/</span>
                <span className="tabular-nums">{aiCount} ON-DEVICE AI</span>
              </>
            )}
            {batchCount > 0 && (
              <>
                <span>/</span>
                <span className="tabular-nums">{batchCount} BATCH</span>
              </>
            )}
          </div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
            {studio.name}
          </h1>
          <p className="text-sm leading-relaxed text-[var(--text-muted)]">
            {studio.definition}
          </p>
        </div>

        <StudioArchitecturalPlate studio={studio} />
      </div>
    </section>
  );
};
