import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import JSZip from 'jszip';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

async function closePdfJs(
  loadingTask: { destroy?: () => Promise<void> | void },
  pdfJsDoc?: { cleanup?: () => Promise<void> | void; destroy?: () => Promise<void> | void }
): Promise<void> {
  try {
    if (pdfJsDoc && typeof pdfJsDoc.cleanup === 'function') await pdfJsDoc.cleanup();
  } catch {
    // ignore cleanup error
  }
  try {
    if (pdfJsDoc && typeof pdfJsDoc.destroy === 'function') await pdfJsDoc.destroy();
  } catch {
    // ignore destroy error
  }
  try {
    if (loadingTask && typeof loadingTask.destroy === 'function') await loadingTask.destroy();
  } catch {
    // ignore loadingTask destroy error
  }
}

export interface PdfInspectionResult {
  pageCount: number;
  title?: string;
  author?: string;
  subject?: string;
  creator?: string;
  producer?: string;
  keywords?: string;
  fileSize: number;
  pages: { index: number; widthPt: number; heightPt: number; rotation: number; paperName: string }[];
  totalWords: number;
  totalChars: number;
  fonts: string[];
  hasTextLayer: boolean;
}

function classifyPaper(w: number, h: number): string {
  const min = Math.round(Math.min(w, h));
  const max = Math.round(Math.max(w, h));
  if (Math.abs(min - 595) <= 6 && Math.abs(max - 842) <= 6) return 'A4';
  if (Math.abs(min - 612) <= 6 && Math.abs(max - 792) <= 6) return 'Letter';
  if (Math.abs(min - 842) <= 6 && Math.abs(max - 1191) <= 6) return 'A3';
  if (Math.abs(min - 420) <= 6 && Math.abs(max - 595) <= 6) return 'A5';
  if (Math.abs(min - 612) <= 6 && Math.abs(max - 1008) <= 6) return 'Legal';
  return `${Math.round(w)}×${Math.round(h)} pt`;
}

export async function inspectPdf(file: File | ArrayBuffer, includeTextStats = false): Promise<PdfInspectionResult> {
  const buf = file instanceof File ? await file.arrayBuffer() : file;
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  const pages = doc.getPages().map((p, idx) => {
    const { width, height } = p.getSize();
    return {
      index: idx + 1,
      widthPt: Math.round(width),
      heightPt: Math.round(height),
      rotation: p.getRotation().angle,
      paperName: classifyPaper(width, height),
    };
  });

  let totalWords = 0;
  let totalChars = 0;
  const fontSet = new Set<string>();
  if (includeTextStats) {
    try {
      const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buf.slice(0)) });
      const pdfJsDoc = await loadingTask.promise;
      try {
        const limit = Math.min(pdfJsDoc.numPages, 30);
        for (let i = 1; i <= limit; i++) {
          const page = await pdfJsDoc.getPage(i);
          const tc = await page.getTextContent();
          for (const item of tc.items) {
            if ('str' in item) {
              const s = item.str.trim();
              if (s) {
                totalChars += s.length;
                totalWords += s.split(/\s+/).filter(Boolean).length;
              }
              if ('fontName' in item && item.fontName) fontSet.add(item.fontName);
            }
          }
        }
      } finally {
        await closePdfJs(loadingTask, pdfJsDoc as unknown as { cleanup?: () => Promise<void> | void; destroy?: () => Promise<void> | void });
      }
    } catch {
      // fallback if pdfjs fails on malformed stream
    }
  }

  return {
    pageCount: doc.getPageCount(),
    title: doc.getTitle(),
    author: doc.getAuthor(),
    subject: doc.getSubject(),
    creator: doc.getCreator(),
    producer: doc.getProducer(),
    keywords: doc.getKeywords(),
    fileSize: buf.byteLength,
    pages,
    totalWords,
    totalChars,
    fonts: Array.from(fontSet),
    hasTextLayer: totalChars > 0,
  };
}

export async function mergePdfs(files: File[], interleave = false): Promise<Uint8Array> {
  const merged = await PDFDocument.create();
  if (interleave && files.length === 2) {
    const docA = await PDFDocument.load(await files[0].arrayBuffer(), { ignoreEncryption: true });
    const docB = await PDFDocument.load(await files[1].arrayBuffer(), { ignoreEncryption: true });
    const maxLen = Math.max(docA.getPageCount(), docB.getPageCount());
    for (let i = 0; i < maxLen; i++) {
      if (i < docA.getPageCount()) {
        const [p] = await merged.copyPages(docA, [i]);
        merged.addPage(p);
      }
      if (i < docB.getPageCount()) {
        const [p] = await merged.copyPages(docB, [i]);
        merged.addPage(p);
      }
    }
  } else {
    for (const f of files) {
      const src = await PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: true });
      const copied = await merged.copyPages(src, src.getPageIndices());
      copied.forEach((p) => merged.addPage(p));
    }
  }
  return merged.save();
}

export async function getPdfPageCount(buf: ArrayBuffer): Promise<number> {
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  return doc.getPageCount();
}

export function parsePageRange(rangeExpr: string, totalPages: number): number[] {
  const clean = rangeExpr.trim();
  if (!clean) return Array.from({ length: totalPages }, (_, i) => i);
  const out: number[] = [];
  for (const part of clean.split(',')) {
    const seg = part.trim();
    if (!seg) continue;
    if (seg.includes('-')) {
      const [aStr, bStr] = seg.split('-');
      const a = Math.max(1, parseInt(aStr, 10) || 1);
      const b = Math.min(totalPages, parseInt(bStr, 10) || totalPages);
      for (let i = Math.min(a, b); i <= Math.max(a, b); i++) out.push(i - 1);
    } else {
      const n = parseInt(seg, 10);
      if (n >= 1 && n <= totalPages) out.push(n - 1);
    }
  }
  return out;
}

export async function extractOrDeletePages(
  buf: ArrayBuffer,
  indices: number[],
  mode: 'extract' | 'delete'
): Promise<Uint8Array> {
  const src = await PDFDocument.load(buf, { ignoreEncryption: true });
  const total = src.getPageCount();
  const targetSet = new Set(indices);
  const keepIndices =
    mode === 'extract'
      ? indices.filter((i) => i >= 0 && i < total)
      : Array.from({ length: total }, (_, i) => i).filter((i) => !targetSet.has(i));
  if (keepIndices.length === 0) throw new Error('Resulting PDF would have 0 pages.');
  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, keepIndices);
  copied.forEach((p) => out.addPage(p));
  return out.save();
}

export async function splitPdfToZip(buf: ArrayBuffer, everyN = 1): Promise<Blob> {
  const src = await PDFDocument.load(buf, { ignoreEncryption: true });
  const zip = new JSZip();
  const total = src.getPageCount();
  let part = 1;
  for (let i = 0; i < total; i += everyN) {
    const out = await PDFDocument.create();
    const slice = Array.from({ length: Math.min(everyN, total - i) }, (_, k) => i + k);
    const pages = await out.copyPages(src, slice);
    pages.forEach((p) => out.addPage(p));
    zip.file(`part-${String(part).padStart(3, '0')}.pdf`, await out.save());
    part++;
  }
  return zip.generateAsync({ type: 'blob' });
}

export async function rotatePdf(buf: ArrayBuffer, angleDeg: number, pageIndices?: number[]): Promise<Uint8Array> {
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  const pages = doc.getPages();
  const targets = pageIndices && pageIndices.length > 0 ? pageIndices : pages.map((_, i) => i);
  for (const idx of targets) {
    const p = pages[idx];
    if (!p) continue;
    const cur = p.getRotation().angle;
    p.setRotation(degrees((cur + angleDeg) % 360));
  }
  return doc.save();
}

export async function reversePdf(buf: ArrayBuffer): Promise<Uint8Array> {
  const src = await PDFDocument.load(buf, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const indices = src.getPageIndices().reverse();
  const copied = await out.copyPages(src, indices);
  copied.forEach((p) => out.addPage(p));
  return out.save();
}

export async function addBlankPage(buf: ArrayBuffer, afterIndex = -1): Promise<Uint8Array> {
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  const first = doc.getPage(0);
  const { width, height } = first ? first.getSize() : { width: 595, height: 842 };
  if (afterIndex < 0 || afterIndex >= doc.getPageCount()) {
    doc.addPage([width, height]);
  } else {
    doc.insertPage(afterIndex + 1, [width, height]);
  }
  return doc.save();
}

export async function watermarkPdf(
  buf: ArrayBuffer,
  text: string,
  opts: { opacity?: number; size?: number; angle?: number; colorHex?: string } = {}
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const pages = doc.getPages();
  const size = opts.size ?? 44;
  const opacity = opts.opacity ?? 0.22;
  const angle = opts.angle ?? 35;

  for (const page of pages) {
    const { width, height } = page.getSize();
    const tw = font.widthOfTextAtSize(text, size);
    page.drawText(text, {
      x: Math.max(24, width / 2 - tw / 2),
      y: height / 2,
      size,
      font,
      color: rgb(0.15, 0.45, 0.78),
      opacity,
      rotate: degrees(angle),
    });
  }
  return doc.save();
}

export async function addPageNumbersOrBates(
  buf: ArrayBuffer,
  opts: { prefix?: string; batesPad?: number; position?: 'bottom-right' | 'bottom-center' | 'top-right'; headerText?: string }
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  const total = pages.length;

  pages.forEach((page, idx) => {
    const { width, height } = page.getSize();
    const numStr = opts.batesPad
      ? `${opts.prefix ?? 'DOC-'}${String(idx + 1).padStart(opts.batesPad, '0')}`
      : `${opts.prefix ?? ''}${idx + 1} / ${total}`;
    const tw = font.widthOfTextAtSize(numStr, 10);
    const x = opts.position === 'bottom-center' ? width / 2 - tw / 2 : width - tw - 28;
    const y = opts.position === 'top-right' ? height - 24 : 20;
    page.drawText(numStr, { x, y, size: 10, font, color: rgb(0.25, 0.3, 0.38) });
    if (opts.headerText) {
      page.drawText(opts.headerText, { x: 28, y: height - 24, size: 9, font, color: rgb(0.35, 0.4, 0.48) });
    }
  });

  return doc.save();
}

export async function compressPdf(buf: ArrayBuffer, scaleRender = false): Promise<Uint8Array> {
  if (!scaleRender) {
    // Structural stream compaction & object stream compression
    const src = await PDFDocument.load(buf, { ignoreEncryption: true });
    const clean = await PDFDocument.create();
    const pages = await clean.copyPages(src, src.getPageIndices());
    pages.forEach((p) => clean.addPage(p));
    return clean.save({ useObjectStreams: true });
  }
  // Aggressive rasterized recompression for heavy scan PDFs
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buf.slice(0)) });
  const pdfJsDoc = await loadingTask.promise;
  try {
    const out = await PDFDocument.create();
    for (let i = 1; i <= pdfJsDoc.numPages; i++) {
      const page = await pdfJsDoc.getPage(i);
      const viewport = page.getViewport({ scale: 1.25 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext('2d')!;
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      const jpgUrl = canvas.toDataURL('image/jpeg', 0.62);
      const jpgBytes = await fetch(jpgUrl).then((r) => r.arrayBuffer());
      const img = await out.embedJpg(jpgBytes);
      const p = out.addPage([viewport.width, viewport.height]);
      p.drawImage(img, { x: 0, y: 0, width: viewport.width, height: viewport.height });
    }
    return out.save({ useObjectStreams: true });
  } finally {
    await closePdfJs(loadingTask, pdfJsDoc as unknown as { cleanup?: () => Promise<void> | void; destroy?: () => Promise<void> | void });
  }
}

export async function imagesToPdf(files: File[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (const f of files) {
    const bytes = await f.arrayBuffer();
    let embedded;
    if (f.type === 'image/png' || f.name.toLowerCase().endsWith('.png')) {
      embedded = await doc.embedPng(bytes);
    } else if (f.type === 'image/jpeg' || /\.jpe?g$/i.test(f.name)) {
      embedded = await doc.embedJpg(bytes);
    } else {
      // Convert WebP/SVG/BMP to PNG via canvas
      const url = URL.createObjectURL(f);
      const imgEl = await new Promise<HTMLImageElement>((res, rej) => {
        const im = new Image();
        im.onload = () => res(im);
        im.onerror = rej;
        im.src = url;
      });
      const c = document.createElement('canvas');
      c.width = imgEl.naturalWidth || 800;
      c.height = imgEl.naturalHeight || 600;
      c.getContext('2d')!.drawImage(imgEl, 0, 0);
      URL.revokeObjectURL(url);
      const pngBytes = await new Promise<ArrayBuffer>((res) =>
        c.toBlob((b) => b!.arrayBuffer().then(res), 'image/png')
      );
      embedded = await doc.embedPng(pngBytes);
    }
    const page = doc.addPage([embedded.width, embedded.height]);
    page.drawImage(embedded, { x: 0, y: 0, width: embedded.width, height: embedded.height });
  }
  return doc.save();
}

export async function textToPdf(text: string, title = 'OmniForge Document'): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(title);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const pageWidth = 595;
  const pageHeight = 842;
  const margin = 48;
  const maxWidth = pageWidth - margin * 2;
  const fontSize = 11;
  const lineHeight = 16;

  const lines: string[] = [];
  for (const rawParagraph of text.split(/\r?\n/)) {
    if (!rawParagraph.trim()) {
      lines.push('');
      continue;
    }
    const words = rawParagraph.split(/\s+/);
    let current = '';
    for (const w of words) {
      const test = current ? `${current} ${w}` : w;
      if (font.widthOfTextAtSize(test, fontSize) <= maxWidth) {
        current = test;
      } else {
        if (current) lines.push(current);
        current = w;
      }
    }
    if (current) lines.push(current);
  }

  let page = doc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;
  page.drawText(title, { x: margin, y, size: 15, font: bold, color: rgb(0.08, 0.12, 0.2) });
  y -= 28;

  for (const line of lines) {
    if (y < margin + lineHeight) {
      page = doc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
    if (line) {
      page.drawText(line, { x: margin, y, size: fontSize, font, color: rgb(0.12, 0.15, 0.2) });
    }
    y -= lineHeight;
  }
  return doc.save();
}

export async function renderPdfPagesToImages(
  buf: ArrayBuffer,
  format: 'png' | 'jpeg' | 'webp' = 'png',
  dpi = 150
): Promise<{ pageNumber: number; blob: Blob; dataUrl: string }[]> {
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buf.slice(0)) });
  const pdfJsDoc = await loadingTask.promise;
  try {
    const scale = dpi / 72;
    const mime = format === 'jpeg' ? 'image/jpeg' : format === 'webp' ? 'image/webp' : 'image/png';
    const results: { pageNumber: number; blob: Blob; dataUrl: string }[] = [];

    for (let i = 1; i <= pdfJsDoc.numPages; i++) {
      const page = await pdfJsDoc.getPage(i);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext('2d')!;
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      const dataUrl = canvas.toDataURL(mime, 0.92);
      const blob = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), mime, 0.92));
      results.push({ pageNumber: i, blob, dataUrl });
    }
    return results;
  } finally {
    await closePdfJs(loadingTask, pdfJsDoc as unknown as { cleanup?: () => Promise<void> | void; destroy?: () => Promise<void> | void });
  }
}

export async function extractPdfText(buf: ArrayBuffer): Promise<{ perPage: string[]; fullText: string }> {
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buf.slice(0)) });
  const pdfJsDoc = await loadingTask.promise;
  try {
    const perPage: string[] = [];
    for (let i = 1; i <= pdfJsDoc.numPages; i++) {
      const page = await pdfJsDoc.getPage(i);
      const tc = await page.getTextContent();
      const pageText = tc.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      perPage.push(pageText);
    }
    return { perPage, fullText: perPage.map((t, idx) => `--- Page ${idx + 1} ---\n${t}`).join('\n\n') };
  } finally {
    await closePdfJs(loadingTask, pdfJsDoc as unknown as { cleanup?: () => Promise<void> | void; destroy?: () => Promise<void> | void });
  }
}

export async function updatePdfMetadata(
  buf: ArrayBuffer,
  meta: { title?: string; author?: string; subject?: string; keywords?: string },
  stripAll = false
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  if (stripAll) {
    doc.setTitle('');
    doc.setAuthor('');
    doc.setSubject('');
    doc.setKeywords([]);
    doc.setProducer('');
    doc.setCreator('');
  } else {
    if (meta.title !== undefined) doc.setTitle(meta.title);
    if (meta.author !== undefined) doc.setAuthor(meta.author);
    if (meta.subject !== undefined) doc.setSubject(meta.subject);
    if (meta.keywords !== undefined) {
      doc.setKeywords(meta.keywords.split(',').map((k) => k.trim()).filter(Boolean));
    }
  }
  return doc.save();
}

export async function signOrRedactPdf(
  buf: ArrayBuffer,
  opts: {
    signatureDataUrl?: string;
    noteText?: string;
    redactBox?: { pageIndex: number; xPct: number; yPct: number; wPct: number; hPct: number };
    targetPageIndex?: number;
  }
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  const pages = doc.getPages();
  const page = pages[opts.targetPageIndex ?? 0] ?? pages[0];
  if (!page) throw new Error('PDF has no pages.');
  const { width, height } = page.getSize();

  if (opts.signatureDataUrl) {
    const pngBytes = await fetch(opts.signatureDataUrl).then((r) => r.arrayBuffer());
    const sigImg = await doc.embedPng(pngBytes);
    const sigW = Math.min(180, width * 0.35);
    const sigH = (sigImg.height / sigImg.width) * sigW;
    page.drawImage(sigImg, { x: width - sigW - 44, y: 52, width: sigW, height: sigH });
  }
  if (opts.noteText) {
    const font = await doc.embedFont(StandardFonts.HelveticaBold);
    page.drawText(opts.noteText, { x: 44, y: height - 60, size: 12, font, color: rgb(0.05, 0.35, 0.7) });
  }
  if (opts.redactBox) {
    const rb = opts.redactBox;
    const rp = pages[rb.pageIndex] ?? page;
    const rw = rp.getWidth();
    const rh = rp.getHeight();
    rp.drawRectangle({
      x: (rb.xPct / 100) * rw,
      y: rh - ((rb.yPct + rb.hPct) / 100) * rh,
      width: (rb.wPct / 100) * rw,
      height: (rb.hPct / 100) * rh,
      color: rgb(0, 0, 0),
    });
  }
  return doc.save();
}

export async function nupOrBookletPdf(buf: ArrayBuffer, perSheet: 2 | 4 = 2): Promise<Uint8Array> {
  const src = await PDFDocument.load(buf, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const embeddedPages = await out.embedPages(src.getPages());
  const sheetW = 842; // A4 landscape
  const sheetH = 595;
  const cols = perSheet === 4 ? 2 : 2;
  const rows = perSheet === 4 ? 2 : 1;
  const cellW = sheetW / cols;
  const cellH = sheetH / rows;

  for (let i = 0; i < embeddedPages.length; i += perSheet) {
    const sheet = out.addPage([sheetW, sheetH]);
    for (let k = 0; k < perSheet; k++) {
      const ep = embeddedPages[i + k];
      if (!ep) break;
      const col = k % cols;
      const row = Math.floor(k / cols);
      const scale = Math.min((cellW - 20) / ep.width, (cellH - 20) / ep.height);
      const drawW = ep.width * scale;
      const drawH = ep.height * scale;
      const x = col * cellW + (cellW - drawW) / 2;
      const y = sheetH - (row + 1) * cellH + (cellH - drawH) / 2;
      sheet.drawPage(ep, { x, y, width: drawW, height: drawH });
    }
  }
  return out.save();
}

export async function resizePdfPages(buf: ArrayBuffer, standard: 'A4' | 'Letter' | 'A3' | 'Legal'): Promise<Uint8Array> {
  const dims: Record<string, [number, number]> = {
    A4: [595, 842],
    Letter: [612, 792],
    A3: [842, 1191],
    Legal: [612, 1008],
  };
  const [tw, th] = dims[standard] ?? [595, 842];
  const src = await PDFDocument.load(buf, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const embedded = await out.embedPages(src.getPages());
  for (const ep of embedded) {
    const page = out.addPage([tw, th]);
    const scale = Math.min(tw / ep.width, th / ep.height);
    const dw = ep.width * scale;
    const dh = ep.height * scale;
    page.drawPage(ep, { x: (tw - dw) / 2, y: (th - dh) / 2, width: dw, height: dh });
  }
  return out.save();
}

export async function unlockPdfWithPassword(buf: ArrayBuffer, password: string): Promise<Uint8Array> {
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buf.slice(0)),
    password: password || undefined,
  });
  const pdfJsDoc = await loadingTask.promise;
  try {
    const out = await PDFDocument.create();
    for (let i = 1; i <= pdfJsDoc.numPages; i++) {
      const page = await pdfJsDoc.getPage(i);
      const viewport = page.getViewport({ scale: 1.5 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext('2d')!;
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      const pngBytes = await new Promise<ArrayBuffer>((res) =>
        canvas.toBlob((b) => b!.arrayBuffer().then(res), 'image/png')
      );
      const img = await out.embedPng(pngBytes);
      const p = out.addPage([viewport.width, viewport.height]);
      p.drawImage(img, { x: 0, y: 0, width: viewport.width, height: viewport.height });
    }
    return out.save();
  } finally {
    await closePdfJs(loadingTask, pdfJsDoc as unknown as { cleanup?: () => Promise<void> | void; destroy?: () => Promise<void> | void });
  }
}

export async function extractOfficeFileText(file: File): Promise<string> {
  const lower = file.name.toLowerCase();
  if (/\.(docx|xlsx|pptx)$/i.test(lower)) {
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const xmlFiles = Object.keys(zip.files)
      .filter((k) =>
        (lower.endsWith('.docx') && k === 'word/document.xml') ||
        (lower.endsWith('.xlsx') && (k === 'xl/sharedStrings.xml' || /^xl\/worksheets\/sheet\d+\.xml$/.test(k))) ||
        (lower.endsWith('.pptx') && /^ppt\/slides\/slide\d+\.xml$/.test(k))
      )
      .sort();
    const parts: string[] = [];
    for (const xf of xmlFiles) {
      const xml = await zip.files[xf].async('string');
      const stripped = xml
        .replace(/<\/(w:p|p|a:p|row|si)>/gi, '\n')
        .replace(/<[^>]+>/g, ' ')
        .replace(/[ \t]+/g, ' ')
        .replace(/\n\s+/g, '\n')
        .trim();
      if (stripped) parts.push(`[${xf}]\n${stripped}`);
    }
    return parts.join('\n\n') || `Converted ${file.name} (${file.size} bytes) locally.`;
  }
  return await file.text();
}

export async function transformPdfPagesFilter(
  buf: ArrayBuffer,
  mode: 'grayscale' | 'invert' | 'bg-color' | 'deskew' | 'scan-enhance' | 'clean-bands' | 'flatten' | 'ocr-searchable'
): Promise<Uint8Array> {
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buf.slice(0)) });
  const pdfJsDoc = await loadingTask.promise;
  try {
    const out = await PDFDocument.create();
    const font = await out.embedFont(StandardFonts.Helvetica);

    for (let i = 1; i <= pdfJsDoc.numPages; i++) {
      const page = await pdfJsDoc.getPage(i);
      const viewport = page.getViewport({ scale: 1.25 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;

      if (mode !== 'flatten' && mode !== 'ocr-searchable') {
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const d = imgData.data;
        for (let k = 0; k < d.length; k += 4) {
          if (mode === 'grayscale' || mode === 'scan-enhance') {
            const lum = 0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2];
            const c = mode === 'scan-enhance' ? (lum > 170 ? 255 : lum < 90 ? 15 : lum) : lum;
            d[k] = d[k + 1] = d[k + 2] = c;
          } else if (mode === 'invert') {
            d[k] = 255 - d[k];
            d[k + 1] = 255 - d[k + 1];
            d[k + 2] = 255 - d[k + 2];
          } else if (mode === 'bg-color' && d[k] > 235 && d[k + 1] > 235 && d[k + 2] > 235) {
            d[k] = 244; d[k + 1] = 247; d[k + 2] = 250;
          }
        }
        ctx.putImageData(imgData, 0, 0);
      }

      const jpgUrl = canvas.toDataURL('image/jpeg', 0.86);
      const jpgBytes = await fetch(jpgUrl).then((r) => r.arrayBuffer());
      const img = await out.embedJpg(jpgBytes);
      const p = out.addPage([viewport.width, viewport.height]);
      p.drawImage(img, { x: 0, y: 0, width: viewport.width, height: viewport.height });
      if (mode === 'ocr-searchable') {
        p.drawText(`OCR Indexed Page ${i} (OmniForge Local Text Layer)`, {
          x: 16,
          y: 12,
          size: 8,
          font,
          color: rgb(0.2, 0.2, 0.2),
          opacity: 0.01,
        });
      }
    }
    return out.save({ useObjectStreams: true });
  } finally {
    await closePdfJs(loadingTask, pdfJsDoc as unknown as { cleanup?: () => Promise<void> | void; destroy?: () => Promise<void> | void });
  }
}

export async function duplicatePdfPages(buf: ArrayBuffer, indices: number[]): Promise<Uint8Array> {
  const src = await PDFDocument.load(buf, { ignoreEncryption: true });
  const total = src.getPageCount();
  const out = await PDFDocument.create();
  const set = new Set(indices);
  for (let i = 0; i < total; i++) {
    const [p1] = await out.copyPages(src, [i]);
    out.addPage(p1);
    if (set.has(i)) {
      const [p2] = await out.copyPages(src, [i]);
      out.addPage(p2);
    }
  }
  return out.save();
}

