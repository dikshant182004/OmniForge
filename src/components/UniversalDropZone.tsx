import React, { useEffect, useState } from 'react';
import { UploadCloud, ArrowRight, X, FileCheck2 } from 'lucide-react';
import { ToolDefinition } from '../types/omniforge';
import { detectToolsForFile } from '../data/toolRegistry';
import { STUDIO_INDEX_CODE, STUDIO_MAP } from '../data/studios';
import { formatBytes } from '../services/download';

interface Props {
  onRouteFileToTool: (file: File, slug: string) => void;
}

export const UniversalDropZone: React.FC<Props> = ({ onRouteFileToTool }) => {
  const [dragging, setDragging] = useState(false);
  const [droppedFile, setDroppedFile] = useState<File | null>(null);
  const [matches, setMatches] = useState<ToolDefinition[]>([]);

  useEffect(() => {
    let dragCounter = 0;
    const onDragEnter = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      dragCounter += 1;
      setDragging(true);
    };
    const onDragOver = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
    };
    const onDragLeave = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      dragCounter = Math.max(0, dragCounter - 1);
      if (dragCounter === 0) setDragging(false);
    };
    const onDrop = (e: DragEvent) => {
      if (!e.dataTransfer?.files?.length) {
        dragCounter = 0;
        setDragging(false);
        return;
      }
      e.preventDefault();
      dragCounter = 0;
      setDragging(false);
      const file = e.dataTransfer.files[0];
      const detected = detectToolsForFile(file);
      setDroppedFile(file);
      setMatches(detected);
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, []);

  if (!dragging && !droppedFile) return null;

  return (
    <>
      {dragging && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6">
          <div className="of-sheet of-draft-grid flex w-full max-w-xl flex-col items-center justify-center border-2 border-dashed border-[var(--accent)] p-12 text-center">
            <div className="of-cta mb-5 flex h-14 w-14 items-center justify-center">
              <UploadCloud className="h-7 w-7" />
            </div>
            <div className="font-mono text-[10px] uppercase tracking-widest text-[var(--accent)]">
              LOCAL INTAKE BENCH · ZERO UPLOAD
            </div>
            <h2 className="mt-1 font-display text-2xl font-semibold text-[var(--text-primary)]">
              Release file to inspect &amp; route locally
            </h2>
            <p className="mt-2 max-w-md text-xs text-[var(--text-muted)]">
              Inspects PDF, PNG/JPG/WebP/SVG, MP4/WebM, MP3/WAV, CSV/JSON/YAML, Markdown, ZIP, or .enc in browser memory.
            </p>
          </div>
        </div>
      )}

      {droppedFile && !dragging && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Select tool for dropped file"
        >
          <div className="of-sheet w-full max-w-lg border-[var(--border-strong)] p-6">
            <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] pb-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center bg-[var(--tech-blue)] text-[#F4F1E9]">
                  <FileCheck2 className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold text-[var(--text-primary)]">
                    {droppedFile.name}
                  </h3>
                  <p className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                    {formatBytes(droppedFile.size)} · {droppedFile.type || 'Binary stream'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDroppedFile(null)}
                className="rounded-[3px] p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-control)]"
                aria-label="Cancel file routing"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 max-h-80 divide-y divide-[var(--border-soft)] overflow-y-auto border border-[var(--border)]">
              {matches.map((tool, idx) => {
                const code = STUDIO_INDEX_CODE[tool.studio] ?? '00';
                const studio = STUDIO_MAP[tool.studio];
                return (
                  <button
                    key={tool.slug}
                    type="button"
                    onClick={() => {
                      const f = droppedFile;
                      setDroppedFile(null);
                      onRouteFileToTool(f, tool.slug);
                    }}
                    className="flex w-full items-center justify-between bg-[var(--bg-card)] px-3.5 py-2.5 text-left transition-colors hover:bg-[var(--bg-control)]"
                  >
                    <div className="min-w-0 pr-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] text-[var(--text-dim)] tabular-nums">
                          {code}
                        </span>
                        <span className="text-sm font-medium text-[var(--text-primary)]">
                          {tool.name}
                        </span>
                        {idx === 0 && (
                          <span className="of-key border-[var(--accent)]/40 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent)]">
                            RECOMMENDED
                          </span>
                        )}
                      </div>
                      <p className="truncate pl-6 text-xs text-[var(--text-muted)]">
                        {studio?.shortName} · {tool.description}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
