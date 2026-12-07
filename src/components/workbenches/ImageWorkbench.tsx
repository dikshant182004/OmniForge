import React, { useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  Upload, Download, Layers, ArrowRight, CheckCircle2,
  AlertCircle, Sparkles, Wand2, RefreshCw
} from 'lucide-react';
import { PipelineArtifact, ToolDefinition } from '../../types/omniforge';
import {
  applyPixelFilter, canvasToAscii, canvasToBlob, extractDominantColors,
  generateFaviconPackZip, ImageFilterMode, loadImageElement,
  removeBackgroundOnDevice, traceCanvasToSvg, upscaleCanvasSharp
} from '../../services/imageEngine';
import { canvasToIcoBlob, encodeCanvasFramesToGif } from '../../services/gifEngine';
import { imagesToPdf, renderPdfPagesToImages } from '../../services/pdfEngine';
import { createArtifact, formatBytes, saveBlobLocally } from '../../services/download';

interface Props {
  tool: ToolDefinition;
  initialFile?: File | null;
  onArtifactProduced: (artifact: PipelineArtifact) => void;
  onSendToTool: (slug: string, artifact: PipelineArtifact) => void;
  onPushToWorkflow: (artifact: PipelineArtifact) => void;
}

const FILTER_MAP: Record<string, ImageFilterMode> = {
  grayscale: 'grayscale',
  sepia: 'sepia',
  invert: 'invert',
  duotone: 'duotone',
  posterize: 'posterize',
  threshold: 'threshold',
  emboss: 'emboss',
  'edge-detect': 'edge-detect',
  'pencil-sketch': 'pencil-sketch',
  halftone: 'halftone',
  pixelate: 'pixelate',
  'pixelate-area': 'pixelate',
  colorize: 'colorize',
  vignette: 'vignette',
  grain: 'grain',
  blur: 'blur',
  sharpen: 'sharpen',
  gamma: 'gamma',
  'hue-shift': 'hue-shift',
  solarize: 'solarize',
  dither: 'dither',
  colorblind: 'deuteranopia',
  lut: 'duotone',
  filters: 'vignette',
  effects: 'duotone',
};

const SYNTH_GENERATOR_MODES = new Set([
  'mesh-gradient', 'bg-gen', 'pattern-gen', 'noise-gen', 'placeholder',
  'letter-favicon', 'css-pattern', 'webcam',
]);

const BATCH_ZIP_MODES = new Set([
  'split-grid', 'batch-resize', 'batch-convert', 'batch-compress',
  'batch-all', 'batch-transform', 'batch-rotate', 'batch-crop',
]);

export const ImageWorkbench: React.FC<Props> = ({
  tool,
  initialFile,
  onArtifactProduced,
  onSendToTool,
  onPushToWorkflow,
}) => {
  const [files, setFiles] = useState<File[]>(initialFile ? [initialFile] : []);
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const [origDims, setOrigDims] = useState<{ w: number; h: number }>({ w: 800, h: 520 });
  const [targetW, setTargetW] = useState(800);
  const [targetH, setTargetH] = useState(520);
  const [format, setFormat] = useState<'image/webp' | 'image/png' | 'image/jpeg'>(
    tool.mode.includes('png') ? 'image/png' : tool.mode.includes('jpg') ? 'image/jpeg' : 'image/webp'
  );
  const [quality, setQuality] = useState(84);
  const [filter, setFilter] = useState<ImageFilterMode>(FILTER_MAP[tool.mode] ?? 'none');
  const [intensity, setIntensity] = useState(55);
  const [rotateDeg, setRotateDeg] = useState(tool.mode === 'rotate' ? 90 : 0);
  const [flipH, setFlipH] = useState(tool.mode === 'flip');
  const [watermarkText, setWatermarkText] = useState('OmniForge Local');
  const [aiTolerance, setAiTolerance] = useState(38);
  const [upscaleFactor, setUpscaleFactor] = useState<2 | 4>(2);
  const [mockupType, setMockupType] = useState<'macos' | 'browser' | 'phone'>('macos');
  const [palette, setPalette] = useState<string[]>([]);
  const [asciiOut, setAsciiOut] = useState('');
  const [svgOut, setSvgOut] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PipelineArtifact | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (initialFile) setFiles([initialFile]);
  }, [initialFile]);

  useEffect(() => {
    setFilter(FILTER_MAP[tool.mode] ?? 'none');
    setRotateDeg(tool.mode === 'rotate' ? 90 : 0);
    setFlipH(tool.mode === 'flip');
    if (tool.mode.includes('png')) setFormat('image/png');
    else if (tool.mode.includes('jpg')) setFormat('image/jpeg');
  }, [tool.mode]);

  useEffect(() => {
    const f = files[0];
    if (!f || f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')) {
      setPreviewSrc(null);
      return;
    }
    const url = URL.createObjectURL(f);
    setPreviewSrc(url);
    loadImageElement(f)
      .then((img) => {
        setOrigDims({ w: img.naturalWidth || 800, h: img.naturalHeight || 520 });
        setTargetW(img.naturalWidth || 800);
        setTargetH(img.naturalHeight || 520);
      })
      .catch(() => {});
    return () => URL.revokeObjectURL(url);
  }, [files]);

  const generateSamplePhoto = async () => {
    const c = document.createElement('canvas');
    c.width = 960;
    c.height = 600;
    const ctx = c.getContext('2d')!;
    const bg = ctx.createLinearGradient(0, 0, 960, 600);
    bg.addColorStop(0, '#0A0D0E');
    bg.addColorStop(0.55, '#122930');
    bg.addColorStop(1, '#1A2123');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 960, 600);

    const orb = ctx.createRadialGradient(480, 290, 20, 480, 290, 175);
    orb.addColorStop(0, '#2BC9F1');
    orb.addColorStop(0.6, '#1F5F66');
    orb.addColorStop(1, '#07090A');
    ctx.fillStyle = orb;
    ctx.beginPath();
    ctx.arc(480, 290, 140, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F2F5F5';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OmniForge Local Studio', 480, 510);

    const blob = await canvasToBlob(c, 'image/png');
    setFiles([new File([blob], 'sample-studio.png', { type: 'image/png' })]);
  };

  const processImage = async () => {
    setError(null);
    setBusy(true);
    setAsciiOut('');
    setSvgOut('');

    try {
      const m = tool.mode;

      // PDF -> Images inside Image Studio
      if ((m === 'pdf-to-images' || m === 'extract-pdf-images') && files[0] && (files[0].type === 'application/pdf' || files[0].name.toLowerCase().endsWith('.pdf'))) {
        const buf = await files[0].arrayBuffer();
        const pages = await renderPdfPagesToImages(buf, 'png', 150);
        if (pages.length === 0) throw new Error('PDF contains no renderable pages.');
        const art = createArtifact(pages[0].blob, `${files[0].name.replace(/\.pdf$/i, '')}-page-1.png`, 'image/png', tool);
        setResult(art);
        onArtifactProduced(art);
        return;
      }

      // Images -> PDF inside Image Studio
      if (m === 'images-to-pdf') {
        if (files.length === 0) throw new Error('Select at least one image file first.');
        const pdfBytes = await imagesToPdf(files);
        const art = createArtifact(new Blob([pdfBytes as BlobPart], { type: 'application/pdf' }), `${tool.slug}.pdf`, 'application/pdf', tool);
        setResult(art);
        onArtifactProduced(art);
        return;
      }

      let srcImg: HTMLImageElement | null = null;
      if (files[0]) {
        srcImg = await loadImageElement(files[0]);
      } else if (SYNTH_GENERATOR_MODES.has(m)) {
        const genCanvas = document.createElement('canvas');
        genCanvas.width = 1200;
        genCanvas.height = 675;
        const gctx = genCanvas.getContext('2d')!;
        const g = gctx.createLinearGradient(0, 0, 1200, 675);
        g.addColorStop(0, '#0A0D0E');
        g.addColorStop(0.5, '#1F5F66');
        g.addColorStop(1, '#2BC9F1');
        gctx.fillStyle = g;
        gctx.fillRect(0, 0, 1200, 675);
        if (m === 'letter-favicon') {
          gctx.fillStyle = '#F2F5F5';
          gctx.font = 'bold 260px sans-serif';
          gctx.textAlign = 'center';
          gctx.textBaseline = 'middle';
          gctx.fillText('OF', 600, 345);
        }
        const blob = await canvasToBlob(genCanvas, 'image/png', 0.92);
        const art = createArtifact(blob, `${tool.slug}.png`, 'image/png', tool);
        setResult(art);
        onArtifactProduced(art);
        return;
      } else {
        throw new Error('Select an image file or click "+ Sample Photo" first.');
      }

      const rawW = Math.max(16, targetW || srcImg.naturalWidth || 800);
      const rawH = Math.max(16, targetH || srcImg.naturalHeight || 520);

      // Center smart-crop / passport / crop modes
      const isCropMode = ['smart-crop', 'passport', 'crop'].includes(m);
      const w = isCropMode ? Math.min(rawW, rawH) : m === 'resize' ? Math.round(rawW * 0.75) : rawW;
      const h = isCropMode ? Math.min(rawW, rawH) : m === 'resize' ? Math.round(rawH * 0.75) : rawH;
      const pad = ['screenshot-studio', 'border-frame', 'mockup-macos', 'mockup-browser', 'mockup-windows', 'mockup-phone', 'mockup-laptop'].includes(m) ? 64 : 0;

      let canvas = document.createElement('canvas');
      canvas.width = w + pad * 2;
      canvas.height = h + pad * 2 + (pad > 0 ? 36 : 0);
      const ctx = canvas.getContext('2d')!;

      if (pad > 0) {
        const bg = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
        bg.addColorStop(0, '#07090A');
        bg.addColorStop(0.5, '#12171A');
        bg.addColorStop(1, '#1A2123');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = '#222A2D';
        ctx.fillRect(pad, pad, w, 36);
        if (mockupType === 'macos' || m === 'mockup-macos' || m === 'screenshot-studio') {
          ['#EF4444', '#F59E0B', '#10B981'].forEach((col, i) => {
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(pad + 20 + i * 18, pad + 18, 5.5, 0, Math.PI * 2);
            ctx.fill();
          });
        }
      }

      ctx.save();
      if (m === 'circle-crop') {
        const r = Math.min(w, h) / 2;
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
        ctx.clip();
      } else if (m === 'rounded') {
        const rad = Math.min(w, h) * 0.1;
        ctx.beginPath();
        ctx.roundRect(0, 0, w, h, rad);
        ctx.clip();
      }

      if (isCropMode) {
        const sSize = Math.min(srcImg.naturalWidth, srcImg.naturalHeight);
        const sx = (srcImg.naturalWidth - sSize) / 2;
        const sy = (srcImg.naturalHeight - sSize) / 2;
        ctx.drawImage(srcImg, sx, sy, sSize, sSize, 0, 0, w, h);
      } else {
        ctx.translate(pad + w / 2, pad + (pad > 0 ? 36 : 0) + h / 2);
        ctx.rotate((rotateDeg * Math.PI) / 180);
        ctx.scale(flipH ? -1 : 1, 1);
        ctx.drawImage(srcImg, -w / 2, -h / 2, w, h);
      }
      ctx.restore();

      // Inspection JSON modes
      if (['exif', 'metadata', 'dimensions', 'compare', 'histogram'].includes(m)) {
        const colors = extractDominantColors(canvas, 5);
        const metaJson = JSON.stringify(
          {
            fileName: files[0].name,
            fileSize: files[0].size,
            mimeType: files[0].type,
            width: srcImg.naturalWidth,
            height: srcImg.naturalHeight,
            aspectRatio: Number((srcImg.naturalWidth / Math.max(1, srcImg.naturalHeight)).toFixed(3)),
            dominantColors: colors,
            fileCount: files.length,
          },
          null,
          2
        );
        setAsciiOut(metaJson);
        setPalette(colors);
        if (m === 'exif' || m === 'metadata' || m === 'dimensions' || m === 'compare') {
          const blob = await canvasToBlob(canvas, 'image/png');
          const art = createArtifact(blob, `${tool.slug}.png`, 'image/png', tool, metaJson);
          setResult(art);
          onArtifactProduced(art);
          return;
        }
      }

      // Apply pixel filters (including blur / hue-shift)
      if (filter === 'blur') {
        const tmp = document.createElement('canvas');
        tmp.width = canvas.width;
        tmp.height = canvas.height;
        const tctx = tmp.getContext('2d')!;
        tctx.filter = `blur(${Math.max(2, Math.round(intensity / 10))}px)`;
        tctx.drawImage(canvas, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(tmp, 0, 0);
      } else if (filter === 'hue-shift') {
        const tmp = document.createElement('canvas');
        tmp.width = canvas.width;
        tmp.height = canvas.height;
        const tctx = tmp.getContext('2d')!;
        tctx.filter = `hue-rotate(${Math.round(intensity * 2.5)}deg)`;
        tctx.drawImage(canvas, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(tmp, 0, 0);
      } else if (filter !== 'none') {
        applyPixelFilter(ctx, canvas.width, canvas.height, filter, intensity);
      }

      if (['ai-remove-bg', 'remove-solid-bg', 'remove-white-bg', 'chroma-key', 'signature-extract'].includes(m)) {
        const bgMode =
          m === 'chroma-key'
            ? 'green-screen'
            : m === 'remove-white-bg'
            ? 'white'
            : m === 'signature-extract'
            ? 'signature'
            : 'auto';
        removeBackgroundOnDevice(canvas, aiTolerance, bgMode);
      }

      if (['ai-inpaint', 'redact-blur'].includes(m)) {
        const rx = Math.round(canvas.width * 0.35);
        const ry = Math.round(canvas.height * 0.35);
        const rw = Math.round(canvas.width * 0.3);
        const rh = Math.round(canvas.height * 0.3);
        ctx.fillStyle = m === 'redact-blur' ? 'rgba(10, 13, 14, 0.9)' : 'rgba(43, 201, 241, 0.25)';
        ctx.fillRect(rx, ry, rw, rh);
      }

      if (m === 'ai-upscale') {
        canvas = upscaleCanvasSharp(canvas, upscaleFactor);
      }

      if (['stitch-v', 'stitch-h', 'collage', 'contact-sheet', 'combine', 'sprite-sheet'].includes(m)) {
        const imgs = files.length > 1
          ? await Promise.all(files.slice(0, 4).map((f) => loadImageElement(f)))
          : [srcImg, srcImg];
        const cellW = Math.min(480, w);
        const cellH = Math.min(360, h);
        const isVert = m === 'stitch-v';
        const isGrid = m === 'collage' || m === 'contact-sheet';
        const outC = document.createElement('canvas');
        outC.width = isVert ? cellW : isGrid ? cellW * 2 : cellW * imgs.length;
        outC.height = isVert ? cellH * imgs.length : isGrid ? cellH * Math.ceil(imgs.length / 2) : cellH;
        const octx = outC.getContext('2d')!;
        imgs.forEach((im, idx) => {
          const x = isVert ? 0 : isGrid ? (idx % 2) * cellW : idx * cellW;
          const y = isVert ? idx * cellH : isGrid ? Math.floor(idx / 2) * cellH : 0;
          octx.drawImage(im, x, y, cellW, cellH);
        });
        canvas = outC;
      }

      if (['watermark', 'meme', 'caption', 'add-text'].includes(m)) {
        ctx.font = `bold ${Math.max(20, Math.round(canvas.width * 0.045))}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        ctx.strokeStyle = 'rgba(10,13,14,0.85)';
        ctx.lineWidth = 4;
        const y = m === 'meme' ? 54 : canvas.height - 34;
        ctx.strokeText(watermarkText, canvas.width / 2, y);
        ctx.fillText(watermarkText, canvas.width / 2, y);
      }

      if (['color-extract', 'palette'].includes(m)) {
        setPalette(extractDominantColors(canvas, 6));
      }

      if (m === 'to-ico') {
        const icoBlob = await canvasToIcoBlob(canvas);
        const art = createArtifact(icoBlob, `${tool.slug}.ico`, 'image/x-icon', tool);
        setResult(art);
        onArtifactProduced(art);
        return;
      }

      if (m === 'gif-maker') {
        const frames: HTMLCanvasElement[] = [];
        for (let i = 0; i < 4; i++) {
          const fc = document.createElement('canvas');
          fc.width = Math.min(360, canvas.width);
          fc.height = Math.round((fc.width / canvas.width) * canvas.height);
          const fctx = fc.getContext('2d')!;
          fctx.drawImage(canvas, 0, 0, fc.width, fc.height);
          fctx.fillStyle = i % 2 === 0 ? '#2BC9F1' : '#F2C94C';
          fctx.fillRect(16 + i * 24, fc.height - 14, 24, 6);
          frames.push(fc);
        }
        const gifBlob = encodeCanvasFramesToGif(frames, 14);
        const art = createArtifact(gifBlob, `${tool.slug}.gif`, 'image/gif', tool);
        setResult(art);
        onArtifactProduced(art);
        return;
      }

      if (m === 'to-ascii') {
        const ascii = canvasToAscii(canvas, 76);
        setAsciiOut(ascii);
        const art = createArtifact(new Blob([ascii], { type: 'text/plain' }), 'ascii-art.txt', 'text/plain', tool, ascii);
        setResult(art);
        onArtifactProduced(art);
        return;
      }

      if (m === 'to-svg') {
        const svg = traceCanvasToSvg(canvas, 8);
        setSvgOut(svg);
        const art = createArtifact(new Blob([svg], { type: 'image/svg+xml' }), 'vectorized.svg', 'image/svg+xml', tool, svg);
        setResult(art);
        onArtifactProduced(art);
        return;
      }

      if (['favicon', 'app-icons'].includes(m)) {
        const zipBlob = await generateFaviconPackZip(canvas);
        const art = createArtifact(zipBlob, `${tool.slug}-icons.zip`, 'application/zip', tool);
        setResult(art);
        onArtifactProduced(art);
        return;
      }

      if (BATCH_ZIP_MODES.has(m)) {
        const zip = new JSZip();
        const cols = 2;
        const rows = 2;
        const tileW = Math.max(16, Math.floor(canvas.width / cols));
        const tileH = Math.max(16, Math.floor(canvas.height / rows));
        const outMime = m === 'batch-compress' ? 'image/webp' : 'image/png';
        const ext = outMime === 'image/webp' ? 'webp' : 'png';
        if (m === 'split-grid') {
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              const tc = document.createElement('canvas');
              tc.width = tileW;
              tc.height = tileH;
              tc.getContext('2d')!.drawImage(canvas, c * tileW, r * tileH, tileW, tileH, 0, 0, tileW, tileH);
              zip.file(`tile-${r + 1}x${c + 1}.png`, await canvasToBlob(tc, 'image/png'));
            }
          }
        } else {
          const list = files.length > 0 ? files : [new File([await canvasToBlob(canvas, outMime)], 'image.png')];
          for (let idx = 0; idx < list.length; idx++) {
            const im = await loadImageElement(list[idx]);
            const tc = document.createElement('canvas');
            tc.width = m === 'batch-resize' ? Math.max(32, Math.round(im.naturalWidth * 0.5)) : im.naturalWidth;
            tc.height = m === 'batch-resize' ? Math.max(32, Math.round(im.naturalHeight * 0.5)) : im.naturalHeight;
            tc.getContext('2d')!.drawImage(im, 0, 0, tc.width, tc.height);
            zip.file(`output-${idx + 1}.${ext}`, await canvasToBlob(tc, outMime, quality / 100));
          }
        }
        const zipBlob = await zip.generateAsync({ type: 'blob' });
        const art = createArtifact(zipBlob, `${tool.slug}.zip`, 'application/zip', tool);
        setResult(art);
        onArtifactProduced(art);
        return;
      }

      if (m === 'to-base64') {
        const dataUri = canvas.toDataURL(format, quality / 100);
        setAsciiOut(dataUri);
        const art = createArtifact(new Blob([dataUri], { type: 'text/plain' }), 'image-base64.txt', 'text/plain', tool, dataUri);
        setResult(art);
        onArtifactProduced(art);
        return;
      }

      const finalMime =
        ['ai-remove-bg', 'remove-solid-bg', 'remove-white-bg', 'chroma-key', 'circle-crop', 'rounded', 'signature-extract', 'gif-frames'].includes(m)
          ? 'image/png'
          : m === 'convert-png' || m === 'svg-to-png'
          ? 'image/png'
          : m === 'convert-jpg'
          ? 'image/jpeg'
          : m === 'convert-webp' || m === 'optimize-webp'
          ? 'image/webp'
          : format;
      const blob = await canvasToBlob(canvas, finalMime, quality / 100);
      const ext = finalMime.split('/')[1];
      const art = createArtifact(blob, `${tool.slug}.${ext}`, finalMime, tool);
      setResult(art);
      onArtifactProduced(art);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image processing error.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {tool.isAI && (
        <div className="rounded-xl border border-[var(--accent)]/35 bg-[var(--accent)]/8 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm">
            <Sparkles className="w-4 h-4 text-[var(--accent)] shrink-0" />
            <div>
              <span className="font-semibold text-[var(--text-primary)]">On-Device AI Engine</span>
              <span className="text-[var(--text-muted)]"> · {tool.aiModelSize ?? 'Cached locally'} · Zero images leave your browser</span>
            </div>
          </div>
          <span className="text-xs font-mono text-[var(--accent)]">Ready Offline</span>
        </div>
      )}

      <div className="ot-panel p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">Image Canvas</h2>
            <p className="text-xs text-[var(--text-muted)] font-mono tabular-nums">
              {files[0] ? `${files[0].name} · ${origDims.w}×${origDims.h}px · ${formatBytes(files[0].size)}` : 'No image loaded yet'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={generateSamplePhoto}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] hover:border-[var(--border-hover)] whitespace-nowrap shrink-0"
            >
              + Sample Photo
            </button>
            <label className="cursor-pointer px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[var(--accent-cta-bg)] text-[var(--accent-cta-text)] hover:opacity-95 flex items-center gap-1.5 whitespace-nowrap shrink-0">
              <Upload className="w-3.5 h-3.5" />
              Open Image
              <input
                type="file"
                multiple
                accept="image/*,.pdf"
                className="hidden"
                onChange={(e) => {
                  const picked = Array.from(e.target.files ?? []);
                  if (picked.length) setFiles(picked);
                }}
              />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-[var(--text-muted)] block">Output Format</span>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as 'image/webp' | 'image/png' | 'image/jpeg')}
              className="w-full px-2.5 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)]"
            >
              <option value="image/webp">WebP (Smallest)</option>
              <option value="image/png">PNG (Lossless / Alpha)</option>
              <option value="image/jpeg">JPEG</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[var(--text-muted)] block">Quality ({quality}%)</span>
            <input type="range" min={15} max={100} value={quality} onChange={(e) => setQuality(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
          </label>
          <label className="space-y-1">
            <span className="text-[var(--text-muted)] block">Width (px)</span>
            <input type="number" value={targetW} onChange={(e) => setTargetW(Number(e.target.value))} className="w-full px-2.5 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] font-mono" />
          </label>
          <label className="space-y-1">
            <span className="text-[var(--text-muted)] block">Height (px)</span>
            <input type="number" value={targetH} onChange={(e) => setTargetH(Number(e.target.value))} className="w-full px-2.5 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] font-mono" />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-[var(--text-muted)] block">Filter / Effect</span>
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value as ImageFilterMode)}
              className="w-full px-2.5 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)]"
            >
              <option value="none">None (Original)</option>
              <option value="grayscale">Grayscale</option>
              <option value="sepia">Sepia</option>
              <option value="invert">Invert Negative</option>
              <option value="duotone">Tide Duotone</option>
              <option value="posterize">Posterize</option>
              <option value="threshold">B&W Threshold</option>
              <option value="emboss">Emboss Relief</option>
              <option value="edge-detect">Sobel Edge Detection</option>
              <option value="pencil-sketch">Pencil Sketch</option>
              <option value="halftone">Halftone Dot Screen</option>
              <option value="pixelate">Pixelate</option>
              <option value="blur">Gaussian Blur</option>
              <option value="hue-shift">Hue Shift</option>
              <option value="dither">1-Bit Floyd-Steinberg Dither</option>
              <option value="vignette">Vignette</option>
              <option value="grain">Analog Film Grain</option>
              <option value="sharpen">Sharpen</option>
              <option value="solarize">Solarize</option>
              <option value="deuteranopia">Colorblind Check (Deuteranopia)</option>
              <option value="protanopia">Colorblind Check (Protanopia)</option>
              <option value="tritanopia">Colorblind Check (Tritanopia)</option>
            </select>
          </label>

          {['ai-remove-bg', 'remove-solid-bg', 'remove-white-bg', 'chroma-key'].includes(tool.mode) && (
            <label className="space-y-1">
              <span className="text-[var(--text-muted)] block">Cutout Tolerance ({aiTolerance})</span>
              <input type="range" min={10} max={90} value={aiTolerance} onChange={(e) => setAiTolerance(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
            </label>
          )}

          {tool.mode === 'ai-upscale' && (
            <div className="space-y-1">
              <span className="text-[var(--text-muted)] block">Upscale Factor</span>
              <div className="flex gap-2">
                {([2, 4] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setUpscaleFactor(f)}
                    className={`px-3 py-1.5 rounded-lg border font-mono ${upscaleFactor === f ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]' : 'border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)]'}`}
                  >
                    {f}×
                  </button>
                ))}
              </div>
            </div>
          )}

          {['watermark', 'meme', 'caption', 'add-text'].includes(tool.mode) && (
            <label className="space-y-1">
              <span className="text-[var(--text-muted)] block">Overlay Text</span>
              <input type="text" value={watermarkText} onChange={(e) => setWatermarkText(e.target.value)} className="w-full px-2.5 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)]" />
            </label>
          )}

          {['screenshot-studio', 'mockup-macos', 'mockup-browser', 'mockup-phone', 'mockup-windows', 'mockup-laptop'].includes(tool.mode) && (
            <label className="space-y-1">
              <span className="text-[var(--text-muted)] block">Frame Style</span>
              <select value={mockupType} onChange={(e) => setMockupType(e.target.value as 'macos' | 'browser' | 'phone')} className="w-full px-2.5 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)]">
                <option value="macos">macOS Window</option>
                <option value="browser">Clean Browser</option>
                <option value="phone">Mobile Bezel</option>
              </select>
            </label>
          )}

          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => setRotateDeg((r) => (r + 90) % 360)}
              className="px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] hover:border-[var(--border-hover)] flex items-center gap-1"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Rotate 90°
            </button>
            <button
              type="button"
              onClick={() => setFlipH((v) => !v)}
              className={`px-3 py-2 rounded-lg border ${flipH ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--accent)]/10' : 'border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)]'}`}
            >
              Flip H
            </button>
          </div>
        </div>

        {previewSrc && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="rounded-lg border border-[var(--border)] p-2 bg-[var(--bg-page-deep)]">
              <div className="text-[11px] font-mono text-[var(--text-muted)] mb-1">Original</div>
              <img src={previewSrc} alt="Original preview" className="max-h-64 mx-auto rounded object-contain" />
            </div>
            <div className="rounded-lg border border-[var(--border)] p-2 bg-[var(--bg-page-deep)] flex flex-col justify-center">
              <div className="text-[11px] font-mono text-[var(--text-muted)] mb-1">Processed Output</div>
              {result?.previewUrl ? (
                <img src={result.previewUrl} alt="Processed output" className="max-h-64 mx-auto rounded object-contain" />
              ) : (
                <div className="h-44 flex items-center justify-center text-xs text-[var(--text-muted)]">
                  Click "Run {tool.name}" to render output locally
                </div>
              )}
            </div>
          </div>
        )}

        <canvas ref={canvasRef} className="hidden" />

        <div className="flex items-center gap-3 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={processImage}
            className="px-5 py-2.5 rounded-lg text-sm font-semibold bg-[var(--accent-cta-bg)] text-[var(--accent-cta-text)] hover:opacity-95 disabled:opacity-50 flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Wand2 className="w-4 h-4" />
            {busy ? 'Rendering…' : `Run ${tool.name}`}
          </button>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-400 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {palette.length > 0 && (
        <div className="ot-panel p-5">
          <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-3">Extracted CSS Palette</h3>
          <div className="flex flex-wrap gap-3">
            {palette.map((hex) => (
              <div key={hex} className="flex items-center gap-2 px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-card)]">
                <span className="w-5 h-5 rounded border border-white/20" style={{ backgroundColor: hex }} />
                <span className="font-mono text-xs text-[var(--text-primary)]">{hex}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {(asciiOut || svgOut) && (
        <div className="ot-panel p-5">
          <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-2">{svgOut ? 'Traced SVG Code' : 'Generated Text / Metadata'}</h3>
          <pre className="p-3 rounded-lg bg-[var(--bg-page-deep)] border border-[var(--border)] text-[var(--accent)] text-[11px] font-mono max-h-60 overflow-auto">
            {svgOut || asciiOut}
          </pre>
        </div>
      )}

      {result && (
        <div className="rounded-[4px] border border-[var(--accent)]/50 bg-[var(--bg-card)] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-[var(--status-ok)] shrink-0" />
            <div>
              <div className="text-sm font-semibold text-[var(--text-primary)]">{result.name}</div>
              <div className="text-xs text-[var(--text-muted)] font-mono tabular-nums">
                {formatBytes(result.size)}
                {files[0] && result.size < files[0].size
                  ? ` · Saved ${Math.round((1 - result.size / files[0].size) * 100)}%`
                  : ''}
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
              Download
            </button>
            <button
              type="button"
              onClick={() => onPushToWorkflow(result)}
              className="px-3.5 py-2 rounded-lg text-xs font-medium border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] hover:border-[var(--border-hover)] flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Layers className="w-3.5 h-3.5" />
              Workflow
            </button>
            {tool.handoffTargets.slice(0, 3).map((slug) => (
              <button
                key={slug}
                type="button"
                onClick={() => onSendToTool(slug, result)}
                className="px-3 py-1.5 rounded-lg text-xs border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] hover:border-[var(--border-hover)] flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                {slug.replace(/-/g, ' ')} <ArrowRight className="w-3 h-3 text-[var(--accent)]" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
