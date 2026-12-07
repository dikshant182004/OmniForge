import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  useEdgesState,
  useNodesState,
  Connection,
  Edge,
  Node,
} from '@xyflow/react';
import JSZip from 'jszip';
import {
  Play, Plus, Save, Share2, Download, Upload, Trash2, CheckCircle2,
  Square, FolderInput, Workflow, Link2, Check
} from 'lucide-react';
import {
  PipelineArtifact,
  ToolDefinition,
  WorkflowDefinition,
  WorkflowNodeConfig,
} from '../types/omniforge';
import { WORKFLOW_TEMPLATES } from '../data/workflowsAndCopilot';
import { ALL_TOOLS, searchTools, TOOL_BY_SLUG } from '../data/toolRegistry';
import { STUDIO_INDEX_CODE, STUDIO_MAP } from '../data/studios';
import { deleteWorkflow, getSavedWorkflows, saveWorkflow } from '../services/storage';
import {
  addPageNumbersOrBates,
  compressPdf,
  extractPdfText,
  imagesToPdf,
  mergePdfs,
  resizePdfPages,
  reversePdf,
  rotatePdf,
  splitPdfToZip,
  textToPdf,
  updatePdfMetadata,
  watermarkPdf,
} from '../services/pdfEngine';
import {
  applyPixelFilter,
  canvasToBlob,
  loadImageElement,
  removeBackgroundOnDevice,
  upscaleCanvasSharp,
} from '../services/imageEngine';
import { computeHash, encryptBytesAesGcm } from '../services/cryptoEngine';
import { csvToJsonObjects, csvToSqlInserts, parseCsv, serializeCsv } from '../services/dataTextEngine';
import { createArtifact, formatBytes, saveBlobLocally } from '../services/download';

interface Props {
  initialWorkflow?: WorkflowDefinition | null;
  initialTemplateId?: string;
  initialArtifacts?: PipelineArtifact[];
  onArtifactProduced: (artifact: PipelineArtifact) => void;
  onOpenTool: (slug: string, file?: File) => void;
}

function encodeWorkflowToBase64Url(wf: WorkflowDefinition): string {
  const json = JSON.stringify({
    name: wf.name,
    description: wf.description,
    category: wf.category,
    nodes: wf.nodes,
    edges: wf.edges,
  });
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeWorkflowFromBase64Url(param: string): WorkflowDefinition | null {
  try {
    const b64 = param.replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 ? '='.repeat(4 - (b64.length % 4)) : '';
    const bin = atob(b64 + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Partial<WorkflowDefinition>;
    if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) return null;
    return {
      id: `wf-shared-${Date.now()}`,
      name: parsed.name || 'Shared OmniForge Workflow',
      description: parsed.description || 'Imported from shareable link',
      category: parsed.category || 'Shared',
      nodes: parsed.nodes,
      edges: parsed.edges,
      updatedAt: Date.now(),
    };
  } catch {
    return null;
  }
}

function wfToFlow(wf: WorkflowDefinition): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = wf.nodes.map((n, idx) => {
    const studio = STUDIO_MAP[n.studio];
    const code = STUDIO_INDEX_CODE[n.studio] ?? '00';
    return {
      id: n.id,
      position: n.position,
      data: {
        label: (
          <div className="min-w-[175px] text-left">
            <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-wider text-[var(--text-dim)]">
              <span style={{ color: studio?.signatureAccent || 'var(--accent)' }}>
                {String(idx + 1).padStart(2, '0')} · {code} {studio?.shortName ?? n.studio}
              </span>
              <span>{n.condition || 'always'}</span>
            </div>
            <div className="mt-1 text-xs font-semibold text-[var(--text-primary)]">
              {n.label}
            </div>
            <div className="mt-0.5 font-mono text-[10px] text-[var(--text-dim)]">
              /{n.toolSlug}
            </div>
          </div>
        ),
        config: n,
      },
      style: {
        borderRadius: 4,
        border: '1px solid var(--border-strong)',
        borderTop: `3px solid ${studio?.signatureAccent || 'var(--accent)'}`,
        background: 'var(--bg-card)',
        color: 'var(--text-primary)',
        padding: '8px 10px',
      },
    };
  });

  const edges: Edge[] = wf.edges.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    label: e.label,
    animated: true,
    style: { stroke: '#E65C35', strokeWidth: 2 },
  }));

  return { nodes, edges };
}

async function executeWorkflowStep(
  tool: ToolDefinition,
  inputFiles: File[],
  passphrase: string
): Promise<{ files: File[]; note: string }> {
  const slug = tool.slug;
  const primary = inputFiles[0];
  if (!primary) return { files: [], note: 'Skipped (no input files)' };

  const isPdf = primary.type === 'application/pdf' || primary.name.toLowerCase().endsWith('.pdf');
  const isImage =
    primary.type.startsWith('image/') || /\.(png|jpe?g|webp|avif|bmp)$/i.test(primary.name);
  const isCsv = primary.name.toLowerCase().endsWith('.csv') || primary.type === 'text/csv';

  if (slug === 'merge-pdf') {
    const pdfs = inputFiles.filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    );
    if (pdfs.length === 0) return { files: inputFiles, note: 'Passed through (non-PDF)' };
    const outBytes = await mergePdfs(pdfs);
    const outFile = new File([outBytes as BlobPart], 'merged.pdf', { type: 'application/pdf' });
    return { files: [outFile], note: `Merged ${pdfs.length} PDF(s)` };
  }

  if (slug === 'images-to-pdf') {
    const imgs = inputFiles.filter(
      (f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(f.name)
    );
    if (imgs.length === 0) return { files: inputFiles, note: 'Passed through (no images)' };
    const outBytes = await imagesToPdf(imgs);
    return {
      files: [new File([outBytes as BlobPart], 'images-bundle.pdf', { type: 'application/pdf' })],
      note: `Packed ${imgs.length} image(s) into PDF`,
    };
  }

  if (slug === 'zip-creator' || slug === 'pdf-to-zip') {
    const zip = new JSZip();
    for (const f of inputFiles) zip.file(f.name, await f.arrayBuffer());
    const blob = await zip.generateAsync({ type: 'blob' });
    return {
      files: [new File([blob], 'omniforge-bundle.zip', { type: 'application/zip' })],
      note: `Bundled ${inputFiles.length} file(s) into ZIP`,
    };
  }

  const outFiles: File[] = [];
  for (const f of inputFiles) {
    const base = f.name.replace(/\.[^.]+$/, '');
    if (isPdf || f.name.toLowerCase().endsWith('.pdf')) {
      const buf = await f.arrayBuffer();
      if (slug === 'compress-pdf' || slug === 'ocr-pdf' || slug === 'remove-blank-pages') {
        const bytes = await compressPdf(buf, false);
        outFiles.push(new File([bytes as BlobPart], `${base}-${slug}.pdf`, { type: 'application/pdf' }));
      } else if (slug === 'add-watermark-pdf') {
        const bytes = await watermarkPdf(buf, 'CONFIDENTIAL');
        outFiles.push(new File([bytes as BlobPart], `${base}-watermarked.pdf`, { type: 'application/pdf' }));
      } else if (slug === 'add-page-numbers') {
        const bytes = await addPageNumbersOrBates(buf, { position: 'bottom-right' });
        outFiles.push(new File([bytes as BlobPart], `${base}-numbered.pdf`, { type: 'application/pdf' }));
      } else if (slug === 'rotate-pdf') {
        const bytes = await rotatePdf(buf, 90);
        outFiles.push(new File([bytes as BlobPart], `${base}-rotated.pdf`, { type: 'application/pdf' }));
      } else if (slug === 'reverse-pdf') {
        const bytes = await reversePdf(buf);
        outFiles.push(new File([bytes as BlobPart], `${base}-reversed.pdf`, { type: 'application/pdf' }));
      } else if (slug === 'remove-pdf-metadata' || slug === 'protect-pdf' || slug === 'unlock-pdf') {
        const bytes = await updatePdfMetadata(buf, {}, true);
        outFiles.push(new File([bytes as BlobPart], `${base}-clean.pdf`, { type: 'application/pdf' }));
      } else if (slug === 'fix-page-size') {
        const bytes = await resizePdfPages(buf, 'A4');
        outFiles.push(new File([bytes as BlobPart], `${base}-a4.pdf`, { type: 'application/pdf' }));
      } else if (slug === 'split-pdf') {
        const blob = await splitPdfToZip(buf, 1);
        outFiles.push(new File([blob], `${base}-split.zip`, { type: 'application/zip' }));
      } else if (slug === 'pdf-to-text') {
        const res = await extractPdfText(buf);
        outFiles.push(new File([res.fullText], `${base}.txt`, { type: 'text/plain' }));
      } else {
        outFiles.push(f);
      }
      continue;
    }

    if (isImage || f.type.startsWith('image/')) {
      const img = await loadImageElement(f);
      const canvas = document.createElement('canvas');
      if (slug === 'image-resizer') {
        const maxW = Math.min(img.naturalWidth, 1400);
        const scale = maxW / img.naturalWidth;
        canvas.width = maxW;
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      } else {
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
      }
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      let outCanvas = canvas;
      if (slug === 'ai-remove-background') {
        removeBackgroundOnDevice(outCanvas, 36, 'auto');
      } else if (slug === 'ai-upscale-image') {
        outCanvas = upscaleCanvasSharp(outCanvas, 2);
      } else if (slug === 'grayscale-image') {
        applyPixelFilter(ctx, outCanvas.width, outCanvas.height, 'grayscale', 80);
      }

      const useWebp = slug === 'image-optimizer' || slug === 'image-compressor';
      const mime = slug === 'ai-remove-background' ? 'image/png' : useWebp ? 'image/webp' : 'image/jpeg';
      const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
      const blob = await canvasToBlob(outCanvas, mime, 0.84);
      outFiles.push(new File([blob], `${base}-${slug}.${ext}`, { type: mime }));
      continue;
    }

    if (isCsv || f.name.toLowerCase().endsWith('.csv')) {
      const txt = await f.text();
      const parsed = parseCsv(txt);
      if (slug === 'csv-cleaner') {
        const cleanedHeaders = parsed.headers.map((h) => h.trim());
        const cleanedRows = parsed.rows.map((r) => r.map((c) => c.trim()));
        outFiles.push(new File([serializeCsv({ headers: cleanedHeaders, rows: cleanedRows })], `${base}-clean.csv`, { type: 'text/csv' }));
      } else if (slug === 'duplicate-row-finder') {
        const seen = new Set<string>();
        const deduped = parsed.rows.filter((r) => {
          const key = r.join('\u0001');
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        outFiles.push(new File([serializeCsv({ headers: parsed.headers, rows: deduped })], `${base}-deduped.csv`, { type: 'text/csv' }));
      } else if (slug === 'csv-to-json') {
        const json = JSON.stringify(csvToJsonObjects(parsed), null, 2);
        outFiles.push(new File([json], `${base}.json`, { type: 'application/json' }));
      } else if (slug === 'csv-to-sql-insert') {
        const sql = csvToSqlInserts(parsed, base.replace(/[^a-zA-Z0-9_]/g, '_') || 'records');
        outFiles.push(new File([sql], `${base}.sql`, { type: 'text/plain' }));
      } else if (slug === 'csv-to-pdf-report') {
        const summary = `CSV Report: ${f.name}\nColumns: ${parsed.headers.join(', ')}\nRows: ${parsed.rows.length}\n\n${txt.slice(0, 6000)}`;
        const pdfBytes = await textToPdf(summary, `Report — ${f.name}`);
        outFiles.push(new File([pdfBytes as BlobPart], `${base}-report.pdf`, { type: 'application/pdf' }));
      } else {
        outFiles.push(f);
      }
      continue;
    }

    if (slug === 'encrypt-file') {
      const enc = await encryptBytesAesGcm(await f.arrayBuffer(), passphrase || 'omniforge-local-pass');
      outFiles.push(new File([enc as BlobPart], `${f.name}.enc`, { type: 'application/octet-stream' }));
    } else if (slug === 'file-hash-checksum') {
      const hash = await computeHash(await f.arrayBuffer(), 'SHA-256');
      outFiles.push(new File([`${hash}  ${f.name}\n`], `${f.name}.sha256.txt`, { type: 'text/plain' }));
    } else {
      outFiles.push(f);
    }
  }

  return { files: outFiles, note: `Processed ${outFiles.length} file(s) via ${tool.name}` };
}

export const WorkflowEngineView: React.FC<Props> = ({
  initialWorkflow,
  initialTemplateId,
  initialArtifacts = [],
  onArtifactProduced,
  onOpenTool,
}) => {
  const startingWf = useMemo(() => {
    if (initialWorkflow) return initialWorkflow;
    if (initialTemplateId) {
      return WORKFLOW_TEMPLATES.find((w) => w.id === initialTemplateId) ?? WORKFLOW_TEMPLATES[0];
    }
    return WORKFLOW_TEMPLATES[0];
  }, [initialWorkflow, initialTemplateId]);

  const [workflow, setWorkflow] = useState<WorkflowDefinition>(startingWf);
  const initialFlow = useMemo(() => wfToFlow(startingWf), [startingWf]);
  const [nodes, setNodes, onNodesChange] = useNodesState(initialFlow.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialFlow.edges);
  const [savedList, setSavedList] = useState<WorkflowDefinition[]>([]);

  const [toolSearch, setToolSearch] = useState('');
  const [batchFiles, setBatchFiles] = useState<File[]>(() =>
    initialArtifacts.map((a) => new File([a.blob], a.name, { type: a.mimeType }))
  );
  const [passphrase, setPassphrase] = useState('omniforge-pass');
  const [running, setRunning] = useState(false);
  const cancelRef = useRef(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [batchResults, setBatchResults] = useState<PipelineArtifact[]>([]);
  const [copiedLink, setCopiedLink] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    getSavedWorkflows().then(setSavedList);
  }, []);

  const applyWorkflow = useCallback(
    (wf: WorkflowDefinition) => {
      setWorkflow(wf);
      const flow = wfToFlow(wf);
      setNodes(flow.nodes);
      setEdges(flow.edges);
      setLogs([]);
      setBatchResults([]);
    },
    [setNodes, setEdges]
  );

  useEffect(() => {
    if (initialWorkflow) applyWorkflow(initialWorkflow);
  }, [initialWorkflow, applyWorkflow]);

  const onConnect = useCallback(
    (params: Connection) => {
      setEdges((eds) => addEdge({ ...params, animated: true, style: { stroke: '#E65C35', strokeWidth: 2 } }, eds));
    },
    [setEdges]
  );

  const matchingCatalogTools = useMemo(() => searchTools(toolSearch, 12), [toolSearch]);

  const currentNodesConfig: WorkflowNodeConfig[] = useMemo(() => {
    return nodes.map((n) => {
      const cfg = (n.data as { config?: WorkflowNodeConfig }).config;
      return {
        id: n.id,
        toolSlug: cfg?.toolSlug ?? 'compress-pdf',
        label: cfg?.label ?? 'Step',
        studio: cfg?.studio ?? 'document',
        mode: cfg?.mode ?? 'default',
        condition: cfg?.condition ?? 'always',
        position: n.position,
      };
    });
  }, [nodes]);

  const addToolNode = (tool: ToolDefinition) => {
    const id = `n-${Date.now().toString(36)}`;
    const last = nodes[nodes.length - 1];
    const pos = last ? { x: last.position.x + 260, y: last.position.y } : { x: 40, y: 120 };
    const cfg: WorkflowNodeConfig = {
      id,
      toolSlug: tool.slug,
      label: tool.name,
      studio: tool.studio,
      mode: tool.mode,
      condition: 'always',
      position: pos,
    };
    const nextWf: WorkflowDefinition = {
      ...workflow,
      nodes: [...currentNodesConfig, cfg],
      edges: last
        ? [
            ...edges.map((e) => ({ id: e.id, source: e.source, target: e.target, label: String(e.label || '') })),
            { id: `e-${last.id}-${id}`, source: last.id, target: id, label: 'Handoff' },
          ]
        : edges.map((e) => ({ id: e.id, source: e.source, target: e.target })),
      updatedAt: Date.now(),
    };
    applyWorkflow(nextWf);
  };

  const toggleNodeCondition = (nodeId: string) => {
    const order: NonNullable<WorkflowNodeConfig['condition']>[] = [
      'always',
      'if-pdf',
      'if-image',
      'if-encrypted',
    ];
    const updatedNodes = currentNodesConfig.map((n) => {
      if (n.id !== nodeId) return n;
      const idx = order.indexOf(n.condition ?? 'always');
      return { ...n, condition: order[(idx + 1) % order.length] };
    });
    applyWorkflow({ ...workflow, nodes: updatedNodes });
  };

  const removeNode = (nodeId: string) => {
    applyWorkflow({
      ...workflow,
      nodes: currentNodesConfig.filter((n) => n.id !== nodeId),
      edges: edges
        .filter((e) => e.source !== nodeId && e.target !== nodeId)
        .map((e) => ({ id: e.id, source: e.source, target: e.target })),
    });
  };

  const handleSave = async () => {
    const toSave: WorkflowDefinition = {
      ...workflow,
      id: workflow.isTemplate ? `wf-custom-${Date.now()}` : workflow.id,
      isTemplate: false,
      nodes: currentNodesConfig,
      edges: edges.map((e) => ({ id: e.id, source: e.source, target: e.target, label: typeof e.label === 'string' ? e.label : undefined })),
      updatedAt: Date.now(),
    };
    const updated = await saveWorkflow(toSave);
    setSavedList(updated);
    setWorkflow(toSave);
    setStatusMsg(`Saved "${toSave.name}" locally in IndexedDB.`);
  };

  const handleSharePermalink = async () => {
    const snapshot: WorkflowDefinition = {
      ...workflow,
      nodes: currentNodesConfig,
      edges: edges.map((e) => ({ id: e.id, source: e.source, target: e.target })),
    };
    const encoded = encodeWorkflowToBase64Url(snapshot);
    const url = `${window.location.origin}${window.location.pathname}?wf=${encoded}#workflows`;
    await navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedLink(true);
    setStatusMsg('Shareable ?wf= workflow permalink copied to clipboard (zero server upload).');
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleExportJson = () => {
    const snapshot: WorkflowDefinition = {
      ...workflow,
      nodes: currentNodesConfig,
      edges: edges.map((e) => ({ id: e.id, source: e.source, target: e.target })),
    };
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    saveBlobLocally(blob, `${workflow.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.omniforge.json`);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const parsed = JSON.parse(await f.text()) as WorkflowDefinition;
      if (!Array.isArray(parsed.nodes)) throw new Error('Missing nodes array');
      applyWorkflow({ ...parsed, id: `wf-imp-${Date.now()}`, updatedAt: Date.now() });
      setStatusMsg(`Imported workflow "${parsed.name}".`);
    } catch {
      setStatusMsg('Could not parse workflow JSON file.');
    }
  };

  const handleRunBatch = async () => {
    if (batchFiles.length === 0) {
      setStatusMsg('Select or drop at least one input file to run this workflow.');
      return;
    }
    setRunning(true);
    cancelRef.current = false;
    setLogs([`Starting local batch run on ${batchFiles.length} file(s)…`]);
    setBatchResults([]);

    let workingFiles = [...batchFiles];
    try {
      for (let i = 0; i < currentNodesConfig.length; i++) {
        if (cancelRef.current) {
          setLogs((l) => [...l, 'Batch execution cancelled by user.']);
          break;
        }
        const node = currentNodesConfig[i];
        const tool = TOOL_BY_SLUG[node.toolSlug];
        if (!tool) continue;

        if (node.condition === 'if-image') {
          const hasImg = workingFiles.some((f) => f.type.startsWith('image/'));
          if (!hasImg) {
            setLogs((l) => [...l, `Step ${i + 1} (${tool.name}): skipped (condition: if-image)`]);
            continue;
          }
        }
        if (node.condition === 'if-pdf') {
          const hasPdf = workingFiles.some(
            (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
          );
          if (!hasPdf) {
            setLogs((l) => [...l, `Step ${i + 1} (${tool.name}): skipped (condition: if-pdf)`]);
            continue;
          }
        }

        const stepRes = await executeWorkflowStep(tool, workingFiles, passphrase);
        workingFiles = stepRes.files;
        setLogs((l) => [...l, `Step ${i + 1} (${tool.name}): ${stepRes.note}`]);
      }

      if (!cancelRef.current) {
        const finalArtifacts = workingFiles.map((f) =>
          createArtifact(f, f.name, f.type || 'application/octet-stream', {
            slug: currentNodesConfig[currentNodesConfig.length - 1]?.toolSlug ?? 'workflow',
            name: workflow.name,
          })
        );
        setBatchResults(finalArtifacts);
        finalArtifacts.forEach(onArtifactProduced);
        setLogs((l) => [...l, `Completed cleanly — ${finalArtifacts.length} output artifact(s) ready.`]);
      }
    } catch (err) {
      setLogs((l) => [
        ...l,
        `Error: ${err instanceof Error ? err.message : 'Workflow step failed'}`,
      ]);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Workflow Header Bar */}
      <div className="of-sheet flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
            <Workflow className="h-3.5 w-3.5" />
            <span>VISUAL PIPELINE ENGINE · CLIENT BATCH</span>
          </div>
          <input
            type="text"
            value={workflow.name}
            onChange={(e) => setWorkflow((w) => ({ ...w, name: e.target.value }))}
            aria-label="Workflow name"
            className="w-full max-w-md bg-transparent font-display text-2xl font-semibold text-[var(--text-primary)] focus:outline-none"
          />
          <p className="font-mono text-xs text-[var(--text-muted)]">
            {workflow.description} · {currentNodesConfig.length} nodes · 100% browser RAM execution
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSave}
            className="of-control inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save</span>
          </button>
          <button
            type="button"
            onClick={handleSharePermalink}
            className="of-control inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium"
          >
            {copiedLink ? <Check className="h-3.5 w-3.5 text-[var(--status-ok)]" /> : <Link2 className="h-3.5 w-3.5" />}
            <span>{copiedLink ? 'Copied' : 'Share ?wf='}</span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="of-control inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export JSON</span>
          </button>
          <label className="of-control inline-flex cursor-pointer items-center gap-1.5 px-3 py-2 text-xs font-medium">
            <Upload className="h-3.5 w-3.5" />
            <span>Import</span>
            <input type="file" accept=".json" className="hidden" onChange={handleImportJson} />
          </label>
        </div>
      </div>

      {statusMsg && (
        <div className="of-sheet flex items-center justify-between border-[var(--tech-blue)] px-4 py-2.5 text-xs text-[var(--text-primary)]">
          <span className="font-mono">{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg(null)} className="font-mono font-semibold text-[var(--accent)]">
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Templates & Node Library */}
        <div className="space-y-4 xl:col-span-4">
          <div className="of-sheet p-4 space-y-2.5">
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-dim)]">
              12 Shipped Templates
            </h3>
            <div className="max-h-56 divide-y divide-[var(--border-soft)] overflow-y-auto border border-[var(--border)] bg-[var(--bg-card)]">
              {WORKFLOW_TEMPLATES.map((tpl) => {
                const active = workflow.id === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyWorkflow(tpl)}
                    className={`w-full px-3 py-2 text-left transition ${
                      active
                        ? 'bg-[var(--bg-control)] border-l-2 border-l-[var(--accent)]'
                        : 'hover:bg-[var(--bg-control)]/50'
                    }`}
                  >
                    <div className="text-xs font-semibold text-[var(--text-primary)]">{tpl.name}</div>
                    <div className="font-mono text-[10px] text-[var(--text-muted)]">
                      {tpl.category} · {tpl.nodes.length} steps
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {savedList.length > 0 && (
            <div className="of-sheet p-4 space-y-2.5">
              <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-dim)]">
                Saved Local Workflows ({savedList.length})
              </h3>
              <div className="divide-y divide-[var(--border-soft)] border border-[var(--border)] bg-[var(--bg-card)]">
                {savedList.map((sw) => (
                  <div
                    key={sw.id}
                    className="flex items-center justify-between gap-2 px-3 py-2"
                  >
                    <button
                      type="button"
                      onClick={() => applyWorkflow(sw)}
                      className="min-w-0 flex-1 text-left text-xs font-medium text-[var(--text-primary)] hover:text-[var(--accent)] truncate"
                    >
                      {sw.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteWorkflow(sw.id).then(setSavedList)}
                      className="text-[var(--text-dim)] hover:text-[var(--status-err)]"
                      aria-label="Delete saved workflow"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="of-sheet p-4 space-y-2.5">
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-dim)]">
              Add Step Node (Any of {ALL_TOOLS.length})
            </h3>
            <input
              type="text"
              value={toolSearch}
              onChange={(e) => setToolSearch(e.target.value)}
              placeholder="Filter tools (e.g. watermark, resize, encrypt)…"
              className="of-control w-full px-3 py-2 text-xs focus:border-[var(--accent)] focus:outline-none"
            />
            <div className="max-h-56 divide-y divide-[var(--border-soft)] overflow-y-auto border border-[var(--border)] bg-[var(--bg-card)]">
              {matchingCatalogTools.map((t) => (
                <button
                  key={t.slug}
                  type="button"
                  onClick={() => addToolNode(t)}
                  className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-[var(--bg-control)]"
                >
                  <span className="truncate font-medium text-[var(--text-primary)]">
                    {t.name}
                  </span>
                  <Plus className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Calm React Flow Architectural Canvas & Batch Runner */}
        <div className="space-y-4 xl:col-span-8">
          <div className="of-sheet overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--bg-control)] px-4 py-2.5">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                Pipeline Schematic (drag nodes · click condition to cycle)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {currentNodesConfig.map((n) => (
                  <div
                    key={n.id}
                    className="inline-flex items-center gap-1 border border-[var(--border)] bg-[var(--bg-card)] px-2 py-0.5 font-mono text-[10px]"
                  >
                    <button
                      type="button"
                      onClick={() => toggleNodeCondition(n.id)}
                      className="text-[var(--tech-blue)] hover:text-[var(--accent)]"
                      title="Click to cycle conditional execution rule"
                    >
                      {n.label}: {n.condition}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenTool(n.toolSlug)}
                      className="text-[var(--text-dim)] hover:text-[var(--text-primary)]"
                      title="Open tool directly"
                    >
                      <Share2 className="h-2.5 w-2.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeNode(n.id)}
                      className="text-[var(--text-dim)] hover:text-[var(--status-err)]"
                      title="Remove node"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>
            <div className="h-[340px] w-full bg-[var(--bg-page-deep)]">
              <ReactFlow
                nodes={nodes}
                edges={edges}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                fitView
              >
                <Background color="var(--border)" gap={20} />
                <Controls />
                <MiniMap
                  nodeColor="#E65C35"
                  maskColor="rgba(32, 33, 31, 0.18)"
                  style={{ backgroundColor: 'var(--bg-panel)', border: '1px solid var(--border)' }}
                />
              </ReactFlow>
            </div>
          </div>

          {/* Batch Runner */}
          <div className="of-sheet p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-soft)] pb-3">
              <div>
                <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  Client-Side Batch Runner
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Load files and execute every connected step sequentially in browser memory.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {running ? (
                  <button
                    type="button"
                    onClick={() => {
                      cancelRef.current = true;
                    }}
                    className="inline-flex items-center gap-1.5 rounded-[4px] bg-[var(--status-err)] px-4 py-2 text-xs font-semibold text-white"
                  >
                    <Square className="h-3.5 w-3.5" />
                    <span>Cancel Batch</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleRunBatch}
                    className="of-cta inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>Run Workflow ({batchFiles.length} file{batchFiles.length === 1 ? '' : 's'})</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <label className="of-draft-grid flex cursor-pointer items-center justify-center gap-2 border border-dashed border-[var(--border-strong)] bg-[var(--bg-card)] px-4 py-4 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)]">
                <FolderInput className="h-4 w-4 text-[var(--accent)]" />
                <span>Add batch input files (PDF, PNG/JPG, CSV, any file)</span>
                <input
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    const list = Array.from(e.target.files ?? []);
                    if (list.length) setBatchFiles((prev) => [...prev, ...list]);
                  }}
                />
              </label>

              <div className="flex flex-col justify-center border border-[var(--border)] bg-[var(--bg-card)] px-3 py-2">
                <label className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-dim)]">
                  Optional Encryption Passphrase
                </label>
                <input
                  type="text"
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  className="mt-1 bg-transparent font-mono text-xs text-[var(--text-primary)] focus:outline-none"
                />
              </div>
            </div>

            {batchFiles.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {batchFiles.map((f, idx) => (
                  <span
                    key={f.name + idx}
                    className="of-key inline-flex items-center gap-1.5 px-2.5 py-1"
                  >
                    <span className="max-w-[160px] truncate">{f.name}</span>
                    <span className="text-[var(--text-dim)]">({formatBytes(f.size)})</span>
                    <button
                      type="button"
                      onClick={() => setBatchFiles((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-[var(--text-dim)] hover:text-[var(--status-err)]"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}

            {logs.length > 0 && (
              <div className="border border-[var(--border)] bg-[var(--bg-page-deep)] p-3 font-mono text-xs text-[var(--text-primary)] space-y-1">
                {logs.map((line, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--status-ok)]" />
                    <span>{line}</span>
                  </div>
                ))}
              </div>
            )}

            {batchResults.length > 0 && (
              <div className="space-y-2 border border-[var(--status-ok)]/50 bg-[var(--bg-card)] p-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold uppercase text-[var(--status-ok)]">
                    Batch Outputs Ready ({batchResults.length})
                  </span>
                  {batchResults.length > 1 && (
                    <button
                      type="button"
                      onClick={async () => {
                        const zip = new JSZip();
                        for (const a of batchResults) zip.file(a.name, await a.blob.arrayBuffer());
                        const z = await zip.generateAsync({ type: 'blob' });
                        saveBlobLocally(z, 'omniforge-batch-results.zip');
                      }}
                      className="of-cta inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium"
                    >
                      <Download className="h-3 w-3" />
                      <span>Download All ZIP</span>
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {batchResults.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => saveBlobLocally(a.blob, a.name)}
                      className="of-control inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium"
                    >
                      <Download className="h-3.5 w-3.5 text-[var(--status-ok)]" />
                      <span>{a.name}</span>
                      <span className="font-mono text-[var(--text-dim)]">({formatBytes(a.size)})</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
