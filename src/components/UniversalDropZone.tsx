import React, { useEffect, useState } from 'react';
import { UploadCloud, ArrowRight, X, FileCheck2 } from 'lucide-react';
import { ToolDefinition } from '../types/omniforge';
import { detectToolsForFile } from '../data/toolRegistry';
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-6 backdrop-blur-md">
          <div className="ot-panel relative flex w-full max-w-xl flex-col items-center justify-center border-2 border-dashed border-[var(--accent)] p-12 text-center">
            <div className="relative mb-5 flex h-16 w-16 items-center justify-center">
              <span className="ot-drop-ripple absolute inset-0 rounded-2xl border-2 border-[var(--accent)]" aria-hidden="true" />
              <div className="ot-cta relative flex h-16 w-16 items-center justify-center rounded-2xl">
                <UploadCloud className="h-8 w-8" />
              </div>
            </div>
            <h2 className="text-xl font-bold text-[var(--text-primary)]">Drop to open locally in OmniForge</h2>
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              Auto-detects PDF, images, video, audio, CSV, JSON, YAML, Markdown, ZIP, or .enc — zero server uploads.
            </p>
          </div>
        </div>
      )}

      {droppedFile && !dragging && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Select tool for dropped file"
        >
          <div className="ot-panel w-full max-w-lg p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#1F5F66] text-[#F2F5F5]">
                  <FileCheck2 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[var(--text-primary)] break-all">
                    {droppedFile.name}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    {formatBytes(droppedFile.size)} · {droppedFile.type || 'Binary / custom extension'} · Choose a workbench
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDroppedFile(null)}
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-control)]"
                aria-label="Cancel file routing"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid max-h-80 grid-cols-1 gap-2 overflow-y-auto pr-1">
              {matches.map((tool, idx) => (
                <button
                  key={tool.slug}
                  type="button"
                  onClick={() => {
                    const f = droppedFile;
                    setDroppedFile(null);
                    onRouteFileToTool(f, tool.slug);
                  }}
                  className="ot-card ot-card-hover flex items-center justify-between px-3.5 py-2.5 text-left"
                >
                  <div className="min-w-0 pr-3">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-[var(--text-primary)]">
                        {tool.name}
                      </span>
                      {idx === 0 && (
                        <span className="text-[11px] font-medium text-[var(--accent)]">
                          Recommended
                        </span>
                      )}
                    </div>
                    <p className="truncate text-xs text-[var(--text-muted)]">
                      {tool.description}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
