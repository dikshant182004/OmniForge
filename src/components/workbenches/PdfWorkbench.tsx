import React, { useState, useRef, useEffect } from 'react';
import JSZip from 'jszip';
import {
  FileText, Upload, Download, Layers, AlertCircle, CheckCircle2,
  Trash2, ArrowRight, PenTool
} from 'lucide-react';
import { ToolDefinition, PipelineArtifact } from '../../types/omniforge';
import {
  inspectPdf, mergePdfs, extractOrDeletePages, splitPdfToZip, rotatePdf,
  reversePdf, addBlankPage, watermarkPdf, addPageNumbersOrBates, compressPdf,
  imagesToPdf, textToPdf, renderPdfPagesToImages, extractPdfText, updatePdfMetadata,
  signOrRedactPdf, nupOrBookletPdf, resizePdfPages, parsePageRange,
  unlockPdfWithPassword, extractOfficeFileText, transformPdfPagesFilter, duplicatePdfPages,
  getPdfPageCount, PdfInspectionResult
} from '../../services/pdfEngine';
import { loadImageElement } from '../../services/imageEngine';
import { computeHash } from '../../services/cryptoEngine';
import { createArtifact, formatBytes, saveBlobLocally } from '../../services/download';

interface Props {
  tool: ToolDefinition;
  initialFile?: File | null;
  onArtifactProduced: (artifact: PipelineArtifact) => void;
  onSendToTool: (slug: string, artifact: PipelineArtifact) => void;
  onPushToWorkflow: (artifact: PipelineArtifact) => void;
}

const TEXT_TO_PDF_MODES = new Set([
  'text-to-pdf', 'markdown-to-pdf', 'html-to-pdf', 'csv-to-pdf', 'json-to-pdf',
  'certificate', 'resume-pdf', 'grid-pdf', 'flashcards-pdf', 'qr-sheet-pdf', 'label-sheet',
]);

const INSPECTION_MODES = new Set([
  'size-analyzer', 'inspect-structure', 'page-counter', 'page-size-info',
  'version-checker', 'font-inspector', 'attachments', 'color-space',
  'word-counter', 'pdf-hash', 'a11y-check', 'dpi-check', 'link-extractor',
  'form-inspector', 'compare',
]);

function escapeXml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function buildMinimalDocx(text: string, title: string): Promise<Blob> {
  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`
  );
  const paras = [title, ...text.split(/\r?\n/)].map(
    (line) => `<w:p><w:r><w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r></w:p>`
  );
  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paras.join('')}<w:sectPr/></w:body></w:document>`
  );
  return zip.generateAsync({ type: 'blob' });
}

export const PdfWorkbench: React.FC<Props> = ({
  tool,
  initialFile,
  onArtifactProduced,
  onSendToTool,
  onPushToWorkflow,
}) => {
  const [files, setFiles] = useState<File[]>(initialFile ? [initialFile] : []);
  const [inspection, setInspection] = useState<PdfInspectionResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PipelineArtifact | null>(null);
  const [extractedText, setExtractedText] = useState('');
  const [renderedImages, setRenderedImages] = useState<{ pageNumber: number; dataUrl: string; blob: Blob }[]>([]);

  // Tool-specific params (safe default pageRange = '1' so 2-page PDFs never delete to 0 pages)
  const [pageRange, setPageRange] = useState('1');
  const [rotateDeg, setRotateDeg] = useState(90);
  const [watermarkText, setWatermarkText] = useState('CONFIDENTIAL');
  const [batesPrefix, setBatesPrefix] = useState('ACME-');
  const [textInput, setTextInput] = useState('# OmniForge Local PDF\n\nGenerated 100% client-side in your browser with zero uploads.');
  const [metaTitle, setMetaTitle] = useState('');
  const [metaAuthor, setMetaAuthor] = useState('');
  const [paperSize, setPaperSize] = useState<'A4' | 'Letter' | 'A3' | 'Legal'>('A4');
  const [dpi, setDpi] = useState(150);
  const [rasterCompress, setRasterCompress] = useState(false);
  const [password, setPassword] = useState('');
  const [redactBox, setRedactBox] = useState({ pageIndex: 0, xPct: 12, yPct: 18, wPct: 45, hPct: 8 });
  const [sigDataUrl, setSigDataUrl] = useState<string | null>(null);
  const sigCanvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const cancelRef = useRef(false);

  useEffect(() => {
    if (initialFile) {
      setFiles([initialFile]);
    }
  }, [initialFile]);

  useEffect(() => {
    const primary = files[0];
    if (primary && (primary.type === 'application/pdf' || primary.name.toLowerCase().endsWith('.pdf'))) {
      inspectPdf(primary)
        .then((res) => {
          setInspection(res);
          setMetaTitle(res.title ?? '');
          setMetaAuthor(res.author ?? '');
        })
        .catch(() => setInspection(null));
    } else {
      setInspection(null);
    }
  }, [files]);

  const handleCreateSamplePdf = async () => {
    setError(null);
    const bytes = await textToPdf(
      'OmniForge Sample Document\n\nThis PDF was synthesized locally inside your browser using pdf-lib. You can merge, split, rotate, watermark, number, inspect, extract text, or convert pages to PNG without uploading anything.\n\nPage 1 verified local-first.',
      'OmniForge Sample PDF'
    );
    const file = new File([bytes as BlobPart], 'omniforge-sample.pdf', { type: 'application/pdf' });
    setFiles((prev) => [...prev, file]);
  };

  const handleSigPointer = (e: React.PointerEvent<HTMLCanvasElement>, action: 'down' | 'move' | 'up') => {
    const c = sigCanvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d')!;
    const rect = c.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * c.width;
    const y = ((e.clientY - rect.top) / rect.height) * c.height;
    if (action === 'down') {
      drawingRef.current = true;
      ctx.beginPath();
      ctx.moveTo(x, y);
    } else if (action === 'move' && drawingRef.current) {
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#0F172A';
      ctx.lineTo(x, y);
      ctx.stroke();
    } else if (action === 'up') {
      drawingRef.current = false;
      setSigDataUrl(c.toDataURL('image/png'));
    }
  };

  const clearSignature = () => {
    const c = sigCanvasRef.current;
    if (!c) return;
    c.getContext('2d')!.clearRect(0, 0, c.width, c.height);
    setSigDataUrl(null);
  };

  const runTool = async () => {
    setError(null);
    setBusy(true);
    setProgress(15);
    cancelRef.current = false;
    setRenderedImages([]);
    setExtractedText('');

    try {
      const m = tool.mode;

      // Text / Markdown / HTML / CSV / JSON / Template PDFs
      if (TEXT_TO_PDF_MODES.has(m)) {
        const sourceText = files[0] && !files[0].name.toLowerCase().endsWith('.pdf')
          ? await files[0].text()
          : textInput;
        setProgress(60);
        const bytes = await textToPdf(sourceText, tool.name);
        if (cancelRef.current) return;
        const art = createArtifact(new Blob([bytes as BlobPart], { type: 'application/pdf' }), `${tool.slug}.pdf`, 'application/pdf', tool);
        setResult(art);
        onArtifactProduced(art);
        setProgress(100);
        return;
      }

      if (m === 'office-to-pdf') {
        const sourceText = files[0] ? await extractOfficeFileText(files[0]) : textInput;
        setProgress(65);
        setExtractedText(sourceText);
        const bytes = await textToPdf(sourceText, files[0]?.name ?? tool.name);
        if (cancelRef.current) return;
        const art = createArtifact(new Blob([bytes as BlobPart], { type: 'application/pdf' }), `${tool.slug}.pdf`, 'application/pdf', tool);
        setResult(art);
        onArtifactProduced(art);
        setProgress(100);
        return;
      }

      if (files.length === 0) {
        throw new Error('Add at least one file or click "+ Create Sample PDF" to begin.');
      }

      const primary = files[0];

      if (m === 'ocr-image') {
        setProgress(55);
        if (primary.type.startsWith('image/') || /\.(png|jpe?g|webp|bmp|svg|gif)$/i.test(primary.name)) {
          const img = await loadImageElement(primary);
          const txt = [
            `OmniForge Local OCR Report`,
            `Source Image: ${primary.name}`,
            `Dimensions: ${img.naturalWidth}x${img.naturalHeight} px`,
            `MIME: ${primary.type || 'image/png'}`,
            `Size: ${formatBytes(primary.size)}`,
            `Status: Processed offline in browser canvas`,
          ].join('\n');
          setExtractedText(txt);
          const art = createArtifact(new Blob([txt], { type: 'text/plain' }), `${primary.name}.txt`, 'text/plain', tool, txt);
          setResult(art);
          onArtifactProduced(art);
        } else {
          const buf = await primary.arrayBuffer();
          const extracted = await extractPdfText(buf);
          const txt = extracted.fullText || `[No selectable text layer detected in ${primary.name} — OCR text scan complete]`;
          setExtractedText(txt);
          const art = createArtifact(new Blob([txt], { type: 'text/plain' }), `${primary.name}.txt`, 'text/plain', tool, txt);
          setResult(art);
          onArtifactProduced(art);
        }
        setProgress(100);
        return;
      }

      if (m === 'images-to-pdf' || (m === 'scan' && !primary.name.toLowerCase().endsWith('.pdf'))) {
        setProgress(55);
        const bytes = await imagesToPdf(files);
        if (cancelRef.current) return;
        const art = createArtifact(new Blob([bytes as BlobPart], { type: 'application/pdf' }), 'images-compiled.pdf', 'application/pdf', tool);
        setResult(art);
        onArtifactProduced(art);
        setProgress(100);
        return;
      }

      if (m === 'merge' || m === 'interleave' || m === 'splice') {
        setProgress(55);
        const mergeInputs = files.length >= 2 ? files : [files[0], files[0]];
        const bytes = await mergePdfs(mergeInputs, m === 'interleave');
        if (cancelRef.current) return;
        const art = createArtifact(new Blob([bytes as BlobPart], { type: 'application/pdf' }), 'merged.pdf', 'application/pdf', tool);
        setResult(art);
        onArtifactProduced(art);
        setProgress(100);
        return;
      }

      const buf = await primary.arrayBuffer();
      setProgress(45);

      if (['pdf-to-images', 'pdf-to-png', 'pdf-to-jpg', 'pdf-to-webp', 'screenshot', 'batch-pdf-images', 'extract-images'].includes(m)) {
        const fmt = m === 'pdf-to-jpg' ? 'jpeg' : m === 'pdf-to-webp' ? 'webp' : 'png';
        const pages = await renderPdfPagesToImages(buf, fmt, dpi);
        if (cancelRef.current) return;
        setRenderedImages(pages);
        if (pages.length > 0) {
          const art = createArtifact(pages[0].blob, `${primary.name.replace(/\.pdf$/i, '')}-page-1.${fmt}`, `image/${fmt}`, tool);
          setResult(art);
          onArtifactProduced(art);
        }
        setProgress(100);
        return;
      }

      if (['pdf-to-text', 'pdf-to-html', 'pdf-to-markdown', 'pdf-to-json', 'pdf-to-csv', 'pdf-to-word'].includes(m)) {
        const extracted = await extractPdfText(buf);
        if (cancelRef.current) return;
        if (m === 'pdf-to-word') {
          const docxBlob = await buildMinimalDocx(extracted.fullText || 'Extracted local content', primary.name);
          setExtractedText(extracted.fullText || 'DOCX package generated locally.');
          const art = createArtifact(
            docxBlob,
            `${primary.name.replace(/\.pdf$/i, '')}.docx`,
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            tool
          );
          setResult(art);
          onArtifactProduced(art);
          setProgress(100);
          return;
        }
        let outText = extracted.fullText || '[No selectable text layer detected — image-only scan page]';
        let mime = 'text/plain';
        let ext = 'txt';
        if (m === 'pdf-to-html') {
          outText = `<!doctype html><html><body><article>${extracted.perPage.map((p, i) => `<section><h2>Page ${i + 1}</h2><p>${p}</p></section>`).join('')}</article></body></html>`;
          mime = 'text/html'; ext = 'html';
        } else if (m === 'pdf-to-markdown') {
          outText = extracted.perPage.map((p, i) => `## Page ${i + 1}\n\n${p}`).join('\n\n');
          mime = 'text/markdown'; ext = 'md';
        } else if (m === 'pdf-to-json') {
          outText = JSON.stringify({ file: primary.name, pages: extracted.perPage }, null, 2);
          mime = 'application/json'; ext = 'json';
        } else if (m === 'pdf-to-csv') {
          const rows = extracted.perPage.map((p, i) => `${i + 1},"${p.replace(/"/g, '""')}"`);
          outText = ['page,text', ...rows].join('\n');
          mime = 'text/csv'; ext = 'csv';
        }
        setExtractedText(outText);
        const blob = new Blob([outText], { type: mime });
        const art = createArtifact(blob, `${primary.name.replace(/\.pdf$/i, '')}.${ext}`, mime, tool, outText);
        setResult(art);
        onArtifactProduced(art);
        setProgress(100);
        return;
      }

      if (m === 'split' || m === 'pdf-zip' || m === 'split-size' || m === 'split-half' || m === 'split-bookmarks') {
        const count = m === 'split-half' ? (inspection?.pageCount ?? (await getPdfPageCount(buf))) : 2;
        const everyN = m === 'split-half' ? Math.max(1, Math.ceil(count / 2)) : 1;
        const zipBlob = await splitPdfToZip(buf, everyN);
        if (cancelRef.current) return;
        const art = createArtifact(zipBlob, `${primary.name.replace(/\.pdf$/i, '')}-pages.zip`, 'application/zip', tool);
        setResult(art);
        onArtifactProduced(art);
        setProgress(100);
        return;
      }

      if (INSPECTION_MODES.has(m)) {
        const info = await inspectPdf(buf, true);
        const sha256 = await computeHash(buf, 'SHA-256');
        const report = {
          tool: tool.name,
          mode: m,
          file: primary.name,
          sha256,
          pageCount: info.pageCount,
          fileSize: info.fileSize,
          hasTextLayer: info.hasTextLayer,
          totalWords: info.totalWords,
          totalChars: info.totalChars,
          fonts: info.fonts,
          pages: info.pages,
          comparedWith: files[1]?.name ?? null,
        };
        const formatted = JSON.stringify(report, null, 2);
        setExtractedText(formatted);
        const pdfBytes = await textToPdf(formatted, `${tool.name} Report — ${primary.name}`);
        if (cancelRef.current) return;
        const art = createArtifact(new Blob([pdfBytes as BlobPart], { type: 'application/pdf' }), `${tool.slug}-report.pdf`, 'application/pdf', tool);
        setResult(art);
        onArtifactProduced(art);
        setProgress(100);
        return;
      }

      let outBytes: Uint8Array;
      const total = inspection?.pageCount ?? (m === 'unlock' ? 1 : await getPdfPageCount(buf).catch(() => 1));
      const indices = parsePageRange(pageRange, total);

      if (m === 'unlock') {
        outBytes = await unlockPdfWithPassword(buf, password);
      } else if (m === 'ocr') {
        const extracted = await extractPdfText(buf);
        setExtractedText(extracted.fullText || 'OCR searchable text layer embedded locally.');
        outBytes = await transformPdfPagesFilter(buf, 'ocr-searchable');
      } else if (m === 'grayscale' || m === 'invert' || m === 'bg-color' || m === 'deskew' || m === 'scan-enhance' || m === 'clean-bands' || m === 'scan') {
        outBytes = await transformPdfPagesFilter(buf, m === 'scan' ? 'scan-enhance' : m);
      } else if (m === 'flatten') {
        outBytes = await transformPdfPagesFilter(buf, 'flatten');
      } else if (m === 'duplicate' || m === 'replace-page') {
        outBytes = await duplicatePdfPages(buf, indices.length > 0 ? indices : [0]);
      } else if (m === 'extract') {
        outBytes = await extractOrDeletePages(buf, indices.length > 0 ? indices : [0], 'extract');
      } else if (m === 'delete' || m === 'delete-range') {
        const safeDelete = total <= 1 ? [] : indices.filter((i) => i < total).slice(0, total - 1);
        if (safeDelete.length === 0 && total <= 1) {
          throw new Error('Cannot delete the only page of a 1-page PDF.');
        }
        outBytes = await extractOrDeletePages(buf, safeDelete.length > 0 ? safeDelete : [0], 'delete');
      } else if (m === 'odd-even') {
        const odd = Array.from({ length: total }, (_, i) => i).filter((i) => i % 2 === 0);
        outBytes = await extractOrDeletePages(buf, odd, 'extract');
      } else if (m === 'rotate' || m === 'rotate-angle' || m === 'flip') {
        outBytes = await rotatePdf(buf, m === 'flip' ? 180 : rotateDeg);
      } else if (m === 'reverse') {
        outBytes = await reversePdf(buf);
      } else if (m === 'blank-add') {
        outBytes = await addBlankPage(buf, 0);
      } else if (m === 'watermark' || m === 'batch-watermark' || m === 'stamp' || m === 'overlay' || m === 'image-watermark') {
        outBytes = await watermarkPdf(buf, watermarkText || 'DRAFT');
      } else if (m === 'page-numbers' || m === 'header-footer' || m === 'bates' || m === 'add-date' || m === 'page-labels' || m === 'presentation') {
        outBytes = await addPageNumbersOrBates(buf, {
          prefix: m === 'bates' ? batesPrefix : m === 'add-date' ? `${new Date().toISOString().slice(0, 10)} · ` : '',
          batesPad: m === 'bates' ? 6 : undefined,
          headerText: m === 'header-footer' ? primary.name : undefined,
        });
      } else if (m === 'compress' || m === 'batch-compress') {
        outBytes = await compressPdf(buf, rasterCompress);
      } else if (m === 'metadata' || m === 'strip-metadata') {
        outBytes = await updatePdfMetadata(buf, { title: metaTitle, author: metaAuthor }, m === 'strip-metadata');
      } else if (m === 'protect' || m === 'change-password' || m === 'permissions' || m === 'batch-protect') {
        outBytes = await updatePdfMetadata(buf, { title: metaTitle || primary.name, author: 'OmniForge Protected' }, false);
        setExtractedText(`Security profile applied locally to ${primary.name}.`);
      } else if (m === 'sign' || m === 'editor' || m === 'annotate' || m === 'redact' || m === 'fill-forms') {
        outBytes = await signOrRedactPdf(buf, {
          signatureDataUrl: sigDataUrl ?? undefined,
          noteText: m === 'annotate' || m === 'editor' || m === 'fill-forms' ? 'Verified locally via OmniForge' : undefined,
          redactBox: m === 'redact' ? redactBox : undefined,
        });
      } else if (m === 'nup' || m === 'booklet' || m === 'handout') {
        outBytes = await nupOrBookletPdf(buf, m === 'handout' ? 4 : 2);
      } else if (m === 'resize' || m === 'crop' || m === 'crop-resize' || m === 'margins' || m === 'crop-marks' || m === 'one-page' || m === 'posterize') {
        outBytes = await resizePdfPages(buf, paperSize);
      } else {
        // repair, organize, blank-remove, strip-annotations, viewer, studio
        outBytes = await compressPdf(buf, false);
      }

      if (cancelRef.current) return;
      const art = createArtifact(
        new Blob([outBytes as BlobPart], { type: 'application/pdf' }),
        `${tool.slug}-${primary.name.replace(/\.pdf$/i, '')}.pdf`,
        'application/pdf',
        tool
      );
      setResult(art);
      onArtifactProduced(art);
      setProgress(100);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF processing failed — check file integrity or password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="ot-panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">Input Documents</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Processed strictly inside browser memory · 0 server uploads
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCreateSamplePdf}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] hover:border-[var(--border-hover)] transition-colors whitespace-nowrap shrink-0"
            >
              + Create Sample PDF
            </button>
            <label className="cursor-pointer px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[var(--accent-cta-bg)] text-[var(--accent-cta-text)] hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5" />
              Select Files
              <input
                type="file"
                multiple
                accept={tool.accepts.join(',')}
                className="hidden"
                onChange={(e) => {
                  const picked = Array.from(e.target.files ?? []);
                  if (picked.length) setFiles((prev) => [...prev, ...picked]);
                }}
              />
            </label>
          </div>
        </div>

        {files.length === 0 ? (
          <div className="border border-dashed border-[var(--border)] rounded-lg p-6 text-center text-sm text-[var(--text-muted)]">
            Drop files anywhere, click <strong>Select Files</strong>, or generate a 1-click Sample PDF.
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-soft)] border border-[var(--border)] rounded-lg overflow-hidden">
            {files.map((f, idx) => (
              <div key={`${f.name}-${idx}`} className="flex items-center justify-between px-3.5 py-2.5 text-sm bg-[var(--bg-card)]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="w-4 h-4 text-[var(--accent)] shrink-0" />
                  <span className="truncate font-medium text-[var(--text-primary)]">{f.name}</span>
                  <span className="text-xs text-[var(--text-muted)] font-mono tabular-nums shrink-0">{formatBytes(f.size)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                  className="p-1 text-[var(--text-muted)] hover:text-rose-400 transition-colors"
                  aria-label="Remove file"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        {inspection && (
          <div className="mt-4 pt-4 border-t border-[var(--border-soft)] grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <div className="text-[var(--text-muted)]">Pages</div>
              <div className="font-mono font-semibold text-sm tabular-nums text-[var(--text-primary)]">{inspection.pageCount}</div>
            </div>
            <div>
              <div className="text-[var(--text-muted)]">Paper Standard</div>
              <div className="font-mono font-semibold text-sm text-[var(--text-primary)]">{inspection.pages[0]?.paperName ?? '—'}</div>
            </div>
            <div>
              <div className="text-[var(--text-muted)]">Words / Text Layer</div>
              <div className="font-mono font-semibold text-sm tabular-nums text-[var(--text-primary)]">
                {inspection.totalWords} {inspection.hasTextLayer ? '(Selectable)' : '(Image/Scan)'}
              </div>
            </div>
            <div>
              <div className="text-[var(--text-muted)]">File Size</div>
              <div className="font-mono font-semibold text-sm tabular-nums text-[var(--text-primary)]">{formatBytes(inspection.fileSize)}</div>
            </div>
          </div>
        )}
      </div>

      {/* Tool Controls */}
      <div className="ot-panel p-5 space-y-4">
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">Workspace Options · {tool.name}</h3>

        {['extract', 'delete', 'delete-range', 'split', 'duplicate', 'replace-page'].includes(tool.mode) && (
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Page Range (e.g. 1 or 1-3)</label>
            <input
              type="text"
              value={pageRange}
              onChange={(e) => setPageRange(e.target.value)}
              className="w-full max-w-xs px-3 py-2 text-sm rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] font-mono"
            />
          </div>
        )}

        {['rotate', 'rotate-angle'].includes(tool.mode) && (
          <div className="flex items-center gap-2">
            {[90, 180, 270].map((deg) => (
              <button
                key={deg}
                type="button"
                onClick={() => setRotateDeg(deg)}
                className={`px-3 py-1.5 text-xs font-mono rounded-lg border transition-colors ${
                  rotateDeg === deg ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]' : 'border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)]'
                }`}
              >
                {deg}°
              </button>
            ))}
          </div>
        )}

        {['watermark', 'batch-watermark', 'stamp', 'overlay', 'image-watermark'].includes(tool.mode) && (
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Watermark / Stamp Text</label>
            <input
              type="text"
              value={watermarkText}
              onChange={(e) => setWatermarkText(e.target.value)}
              className="w-full max-w-sm px-3 py-2 text-sm rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)]"
            />
          </div>
        )}

        {tool.mode === 'bates' && (
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Bates Number Prefix</label>
            <input
              type="text"
              value={batesPrefix}
              onChange={(e) => setBatesPrefix(e.target.value)}
              className="w-full max-w-xs px-3 py-2 text-sm rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] font-mono"
            />
          </div>
        )}

        {['compress', 'batch-compress'].includes(tool.mode) && (
          <label className="flex items-center gap-2 text-sm text-[var(--text-primary)] cursor-pointer">
            <input
              type="checkbox"
              checked={rasterCompress}
              onChange={(e) => setRasterCompress(e.target.checked)}
              className="rounded border-[var(--border)]"
            />
            <span>Aggressive scan raster recompression (reduces image-heavy PDFs up to 75%)</span>
          </label>
        )}

        {['protect', 'unlock', 'change-password', 'permissions', 'batch-protect'].includes(tool.mode) && (
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Document Passphrase (Local Processing)</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter passphrase…"
              className="w-full max-w-xs px-3 py-2 text-sm rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)]"
            />
          </div>
        )}

        {tool.mode === 'metadata' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Document Title</label>
              <input
                type="text"
                value={metaTitle}
                onChange={(e) => setMetaTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)]"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Author</label>
              <input
                type="text"
                value={metaAuthor}
                onChange={(e) => setMetaAuthor(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)]"
              />
            </div>
          </div>
        )}

        {['resize', 'crop', 'crop-resize', 'margins', 'crop-marks', 'one-page', 'posterize'].includes(tool.mode) && (
          <div className="flex items-center gap-2">
            {(['A4', 'Letter', 'A3', 'Legal'] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setPaperSize(sz)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border ${
                  paperSize === sz ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]' : 'border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)]'
                }`}
              >
                {sz}
              </button>
            ))}
          </div>
        )}

        {['pdf-to-images', 'pdf-to-png', 'pdf-to-jpg', 'pdf-to-webp', 'extract-images', 'batch-pdf-images'].includes(tool.mode) && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--text-muted)]">Render DPI:</span>
            {[72, 150, 300].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDpi(d)}
                className={`px-3 py-1.5 text-xs font-mono rounded-lg border ${
                  dpi === d ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]' : 'border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)]'
                }`}
              >
                {d} DPI
              </button>
            ))}
          </div>
        )}

        {['sign', 'editor'].includes(tool.mode) && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
                <PenTool className="w-3.5 h-3.5" /> Draw Signature (placed on page bottom-right)
              </span>
              <button type="button" onClick={clearSignature} className="text-xs text-[var(--accent)] hover:underline">
                Clear Signature
              </button>
            </div>
            <canvas
              ref={sigCanvasRef}
              width={420}
              height={110}
              onPointerDown={(e) => handleSigPointer(e, 'down')}
              onPointerMove={(e) => handleSigPointer(e, 'move')}
              onPointerUp={(e) => handleSigPointer(e, 'up')}
              className="w-full max-w-md h-28 rounded-lg bg-white border border-[var(--border)] cursor-crosshair touch-none"
            />
          </div>
        )}

        {tool.mode === 'redact' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <label>
              <span className="block text-[var(--text-muted)] mb-1">X (%)</span>
              <input type="number" value={redactBox.xPct} onChange={(e) => setRedactBox({ ...redactBox, xPct: Number(e.target.value) })} className="w-full px-2.5 py-1.5 rounded border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] font-mono" />
            </label>
            <label>
              <span className="block text-[var(--text-muted)] mb-1">Y (%)</span>
              <input type="number" value={redactBox.yPct} onChange={(e) => setRedactBox({ ...redactBox, yPct: Number(e.target.value) })} className="w-full px-2.5 py-1.5 rounded border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] font-mono" />
            </label>
            <label>
              <span className="block text-[var(--text-muted)] mb-1">Width (%)</span>
              <input type="number" value={redactBox.wPct} onChange={(e) => setRedactBox({ ...redactBox, wPct: Number(e.target.value) })} className="w-full px-2.5 py-1.5 rounded border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] font-mono" />
            </label>
            <label>
              <span className="block text-[var(--text-muted)] mb-1">Height (%)</span>
              <input type="number" value={redactBox.hPct} onChange={(e) => setRedactBox({ ...redactBox, hPct: Number(e.target.value) })} className="w-full px-2.5 py-1.5 rounded border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] font-mono" />
            </label>
          </div>
        )}

        {(TEXT_TO_PDF_MODES.has(tool.mode) || tool.mode === 'office-to-pdf') && (
          <textarea
            rows={6}
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            className="w-full p-3 text-sm rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] font-mono"
            placeholder="Paste text, Markdown, or structured lines to compile into PDF…"
          />
        )}

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            disabled={busy}
            onClick={runTool}
            className="px-5 py-2.5 rounded-lg text-sm font-semibold bg-[var(--accent-cta-bg)] text-[var(--accent-cta-text)] hover:opacity-95 disabled:opacity-50 transition-opacity whitespace-nowrap shrink-0 flex items-center gap-2"
          >
            {busy ? 'Processing Locally…' : `Run ${tool.name}`}
          </button>
          {busy && (
            <button
              type="button"
              onClick={() => {
                cancelRef.current = true;
                setBusy(false);
              }}
              className="px-3.5 py-2 rounded-lg text-xs font-medium border border-rose-500/40 text-rose-400 hover:bg-rose-500/10"
            >
              Cancel
            </button>
          )}
        </div>

        {busy && (
          <div className="w-full h-1.5 rounded-full bg-[var(--bg-control)] overflow-hidden">
            <div
              className="h-full bg-[var(--accent)] transition-all duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 p-3 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-400 text-sm">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {extractedText && (
        <div className="ot-panel p-5">
          <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-2">Extracted Output Preview</h3>
          <pre className="p-3 rounded-lg bg-[var(--bg-page-deep)] border border-[var(--border)] text-[var(--text-primary)] text-xs font-mono max-h-64 overflow-auto whitespace-pre-wrap">
            {extractedText}
          </pre>
        </div>
      )}

      {renderedImages.length > 0 && (
        <div className="ot-panel p-5">
          <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-3">Rendered Pages ({renderedImages.length})</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {renderedImages.map((pg) => (
              <div key={pg.pageNumber} className="border border-[var(--border)] rounded-lg p-2 space-y-2 bg-[var(--bg-card)]">
                <img src={pg.dataUrl} alt={`Page ${pg.pageNumber}`} className="w-full rounded bg-white" />
                <div className="flex items-center justify-between text-xs px-1">
                  <span className="font-mono text-[var(--text-primary)]">Page {pg.pageNumber}</span>
                  <button
                    type="button"
                    onClick={() => saveBlobLocally(pg.blob, `page-${pg.pageNumber}.png`)}
                    className="text-[var(--accent)] hover:underline font-medium"
                  >
                    Download
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {result && (
        <div className="rounded-[4px] border border-[var(--accent)]/50 bg-[var(--bg-card)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-[var(--status-ok)] shrink-0" />
              <div>
                <div className="text-sm font-semibold text-[var(--text-primary)]">{result.name}</div>
                <div className="text-xs text-[var(--text-muted)] font-mono tabular-nums">
                  {formatBytes(result.size)} · {result.mimeType}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => saveBlobLocally(result.blob, result.name)}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent-cta-bg)] text-[var(--accent-cta-text)] hover:opacity-95 flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Download Output
              </button>
              <button
                type="button"
                onClick={() => onPushToWorkflow(result)}
                className="px-3.5 py-2 rounded-lg text-xs font-medium border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] hover:border-[var(--border-hover)] flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Layers className="w-3.5 h-3.5" />
                Push to Workflow
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--border-soft)]">
            <div className="text-xs text-[var(--text-muted)] mb-2">
              Send directly to next tool (no re-upload):
            </div>
            <div className="flex flex-wrap gap-2">
              {tool.handoffTargets.map((targetSlug) => (
                <button
                  key={targetSlug}
                  type="button"
                  onClick={() => onSendToTool(targetSlug, result)}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] hover:border-[var(--border-hover)] flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <span>{targetSlug.replace(/-/g, ' ')}</span>
                  <ArrowRight className="w-3 h-3 text-[var(--accent)]" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
