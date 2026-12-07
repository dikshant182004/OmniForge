import { ALL_TOOLS } from '../src/data/toolRegistry';
import { ToolDefinition } from '../src/types/omniforge';
import { OutputFormat, VerifyOptions } from './verify';

export interface ToolQaSpec {
  slug: string;
  name: string;
  studio: string;
  engine: string;
  mode: string;
  route: string;
  fixtures: string[];
  password?: string;
  actionButtonPattern: string;
  verify: VerifyOptions;
}

function getActionLabel(tool: ToolDefinition): string {
  if (tool.engine === 'p2p-share') return 'Export Pairing Card';
  if (tool.engine === 'business-workbench') {
    if (tool.mode === 'qr') return 'Generate QR PNG';
    if (tool.mode === 'barcode') return 'Generate Barcode SVG';
    if (tool.mode === 'vcard') return 'Generate vCard';
    return 'Generate Printable PDF';
  }
  if (tool.engine === 'design-workbench' || tool.engine === 'social-workbench') {
    const socialTextModes = new Set([
      'char-counter', 'thread-split', 'caption-fmt', 'line-break', 'hashtag-fmt',
      'extract-hash', 'extract-mentions', 'url-clean', 'utm-build', 'alt-text',
      'fancy-all', 'fancy-bold', 'fancy-italic', 'fancy-cursive', 'fancy-strike',
      'fancy-upside', 'fancy-smallcaps', 'fancy-bubble', 'qr',
    ]);
    if (socialTextModes.has(tool.mode)) return `Run ${tool.name}`;
    return 'Render & Export';
  }
  if (tool.engine === 'security-workbench') return `Execute ${tool.name}`;
  if (tool.engine === 'utilities-workbench') {
    if (['qr-gen', 'qr-wifi', 'qr-vcard', 'qr', 'vcard', 'qr-scan'].includes(tool.mode)) return 'Export High-Res PNG';
    if (['barcode', 'ean13', 'upca'].includes(tool.mode)) return 'Export Barcode SVG';
    if (['pomodoro', 'timer', 'stopwatch'].includes(tool.mode)) return 'Export Session Log';
    if (['compound', 'simple-interest', 'cagr', 'loan', 'emi', 'mortgage', 'sip', 'inflation', 'savings-goal', 'rule72', 'discount', 'tip', 'split-bill', 'unit-price', 'tax', 'salary', 'roi', 'freelance-rate'].includes(tool.mode)) return 'Calculate & Export Report';
    return `Run ${tool.name}`;
  }
  if (tool.engine === 'product-workbench' && tool.mode === 'whiteboard') return 'Export Board PNG';
  return `Run ${tool.name}`;
}

function resolveSpec(tool: ToolDefinition): { fixtures: string[]; password?: string; verify: VerifyOptions } {
  const m = tool.mode;
  const eng = tool.engine;

  if (eng === 'p2p-share') {
    return { fixtures: ['sample.txt'], verify: { format: 'json' } };
  }

  if (eng === 'pdf-workbench') {
    if (['text-to-pdf', 'markdown-to-pdf', 'html-to-pdf', 'csv-to-pdf', 'json-to-pdf', 'certificate', 'resume-pdf', 'grid-pdf', 'flashcards-pdf', 'qr-sheet-pdf', 'label-sheet'].includes(m)) {
      return { fixtures: [], verify: { format: 'pdf', minPages: 1 } };
    }
    if (m === 'office-to-pdf') return { fixtures: ['sample.docx'], verify: { format: 'pdf', minPages: 1 } };
    if (m === 'images-to-pdf') return { fixtures: ['sample.png'], verify: { format: 'pdf', minPages: 1 } };
    if (m === 'scan') return { fixtures: ['scanned-like.pdf'], verify: { format: 'pdf', minPages: 1 } };
    if (m === 'unlock') return { fixtures: ['encrypted.pdf'], password: 'test123', verify: { format: 'pdf', minPages: 1 } };
    if (m === 'merge' || m === 'interleave' || m === 'splice') return { fixtures: ['sample.pdf', 'sample.pdf'], verify: { format: 'pdf', minPages: 4 } };
    if (m === 'compare') return { fixtures: ['sample.pdf', 'scanned-like.pdf'], verify: { format: 'pdf', minPages: 1 } };
    if (m === 'ocr-image') return { fixtures: ['sample.png'], verify: { format: 'text' } };
    if (m === 'pdf-to-text') return { fixtures: ['sample.pdf'], verify: { format: 'text' } };
    if (m === 'pdf-to-html') return { fixtures: ['sample.pdf'], verify: { format: 'html' } };
    if (m === 'pdf-to-markdown') return { fixtures: ['sample.pdf'], verify: { format: 'md' } };
    if (m === 'pdf-to-json') return { fixtures: ['sample.pdf'], verify: { format: 'json' } };
    if (m === 'pdf-to-csv') return { fixtures: ['sample.pdf'], verify: { format: 'csv' } };
    if (m === 'pdf-to-word') return { fixtures: ['sample.pdf'], verify: { format: 'docx', minZipEntries: 3 } };
    if (['pdf-to-images', 'pdf-to-png', 'screenshot', 'batch-pdf-images', 'extract-images'].includes(m)) return { fixtures: ['sample.pdf'], verify: { format: 'png', minWidth: 100 } };
    if (m === 'pdf-to-jpg') return { fixtures: ['sample.pdf'], verify: { format: 'jpeg', minWidth: 100 } };
    if (m === 'pdf-to-webp') return { fixtures: ['sample.pdf'], verify: { format: 'webp', minWidth: 100 } };
    if (['split', 'pdf-zip', 'split-size', 'split-half', 'split-bookmarks'].includes(m)) return { fixtures: ['sample.pdf'], verify: { format: 'zip', minZipEntries: 2 } };
    return { fixtures: ['sample.pdf'], verify: { format: 'pdf', minPages: 1 } };
  }

  if (eng === 'image-workbench' || eng === 'image-ai') {
    if (['mesh-gradient', 'bg-gen', 'pattern-gen', 'noise-gen', 'placeholder', 'letter-favicon', 'css-pattern', 'webcam'].includes(m)) {
      return { fixtures: [], verify: { format: 'png' } };
    }
    if (m === 'pdf-to-images' || m === 'extract-pdf-images') return { fixtures: ['sample.pdf'], verify: { format: 'png', minWidth: 100 } };
    if (m === 'images-to-pdf') return { fixtures: ['sample.png'], verify: { format: 'pdf', minPages: 1 } };
    if (m === 'to-ico') return { fixtures: ['sample.png'], verify: { format: 'ico' } };
    if (m === 'gif-maker') return { fixtures: ['sample.png'], verify: { format: 'gif' } };
    if (m === 'to-svg') return { fixtures: ['sample.png'], verify: { format: 'svg' } };
    if (m === 'to-ascii' || m === 'to-base64') return { fixtures: ['sample.png'], verify: { format: 'text' } };
    if (['favicon', 'app-icons', 'split-grid', 'batch-resize', 'batch-convert', 'batch-compress', 'batch-all', 'batch-transform', 'batch-rotate', 'batch-crop'].includes(m)) {
      return { fixtures: ['sample.png'], verify: { format: 'zip', minZipEntries: 1 } };
    }
    if (m === 'svg-to-png') return { fixtures: ['sample.svg'], verify: { format: 'png' } };
    if (m === 'convert-png' || ['ai-remove-bg', 'remove-solid-bg', 'remove-white-bg', 'circle-crop', 'rounded', 'signature-extract', 'gif-frames', 'exif', 'metadata', 'dimensions', 'compare'].includes(m)) {
      return { fixtures: ['sample.png'], verify: { format: 'png' } };
    }
    if (m === 'convert-jpg') return { fixtures: ['sample.png'], verify: { format: 'jpeg' } };
    if (m === 'convert-webp' || m === 'optimize-webp') return { fixtures: ['sample.png'], verify: { format: 'webp' } };
    // Default ImageWorkbench format is webp unless png/jpg in slug/mode
    const defFmt: OutputFormat = m.includes('png') || tool.isAI ? 'png' : m.includes('jpg') ? 'jpeg' : 'webp';
    return { fixtures: [m === 'chroma-key' ? 'sample.png' : m === 'compare' ? 'sample.png' : 'sample.png'], verify: { format: defFmt } };
  }

  if (eng === 'video-workbench') {
    if (m === 'subtitles' || m === 'subtitle-convert') return { fixtures: [], verify: { format: 'text' } };
    if (['metadata', 'bitrate-calc', 'chapters'].includes(m)) return { fixtures: ['sample.webm'], verify: { format: 'json' } };
    if (m === 'extract-audio') return { fixtures: ['sample.wav'], verify: { format: 'wav' } };
    if (['to-gif', 'images-to-gif', 'boomerang'].includes(m)) return { fixtures: ['sample.webm'], verify: { format: 'gif' } };
    if (['extract-frames', 'thumbnails'].includes(m)) return { fixtures: ['sample.webm'], verify: { format: 'png' } };
    return { fixtures: ['sample.webm'], verify: { format: 'webm', minBytes: 500 } };
  }

  if (eng === 'audio-workbench') {
    if (m === 'speech-to-text' || m === 'subtitles') return { fixtures: ['sample.wav'], verify: { format: 'text' } };
    if (['tone', 'noise-synth', 'noise', 'sweep', 'binaural', 'dtmf', 'metronome'].includes(m)) return { fixtures: [], verify: { format: 'wav' } };
    return { fixtures: ['sample.wav'], verify: { format: 'wav' } };
  }

  if (eng === 'data-workbench') {
    if (['csv-studio', 'csv-analyzer', 'csv-validate', 'csv-charts', 'csv-to-json', 'csv-pivot', 'ndjson', 'stats', 'stddev', 'percentile', 'json-studio', 'json-format', 'json-validate', 'json-tree', 'json-schema', 'json-minify', 'json-sort', 'json-flatten', 'json-unflatten', 'jsonpath', 'xml-json', 'mock-data', 'mock-json'].includes(m)) {
      return { fixtures: [], verify: { format: 'json' } };
    }
    if (m === 'csv-to-tsv') return { fixtures: [], verify: { format: 'tsv' } };
    if (m === 'csv-sql' || m === 'json-sql') return { fixtures: [], verify: { format: 'sql' } };
    if (m === 'csv-md') return { fixtures: [], verify: { format: 'md' } };
    if (['yaml-json', 'json-to-yaml'].includes(m)) return { fixtures: [], verify: { format: 'yaml' } };
    if (['csv-cleaner', 'csv-dedupe', 'csv-format', 'csv-missing', 'csv-col-split', 'csv-col-merge', 'csv-sort-filter', 'csv-delimiter', 'tsv-to-csv', 'json-to-csv', 'json-table', 'mock-csv'].includes(m)) {
      return { fixtures: [], verify: { format: 'csv' } };
    }
    return { fixtures: [], verify: { format: 'text' } };
  }

  if (eng === 'dev-workbench') {
    if (['code-image', 'placeholder', 'og-image', 'sprite-sheet'].includes(m)) return { fixtures: [], verify: { format: 'png' } };
    if (m === 'favicon' || m === 'app-icons') return { fixtures: [], verify: { format: 'zip', minZipEntries: 5 } };
    if (m === 'html-pdf') return { fixtures: [], verify: { format: 'pdf', minPages: 1 } };
    if (m === 'img-base64') return { fixtures: ['sample.png'], verify: { format: 'text' } };
    if (m === 'file-hash') return { fixtures: ['sample.pdf'], verify: { format: 'text' } };
    if (['json-format', 'json-validate', 'json-tree', 'json-schema', 'json-minify', 'json-sort', 'json-flatten', 'json-unflatten', 'jsonpath', 'jwt-decode', 'cidr', 'subnet-split', 'ip-range-cidr', 'url-parse', 'query-parse', 'query-build', 'github-url', 'http-status', 'http-headers', 'mime-lookup', 'ascii-table', 'ua-inspect', 'browser-info', 'key-inspect', 'cors-check', 'mock-json', 'mock-data'].includes(m)) {
      return { fixtures: [], verify: { format: 'json' } };
    }
    if (['csv-sql', 'json-sql', 'sql-insert'].includes(m)) return { fixtures: [], verify: { format: 'sql' } };
    if (['mock-csv'].includes(m)) return { fixtures: [], verify: { format: 'csv' } };
    if (['xml-format', 'xml-validate'].includes(m)) return { fixtures: [], verify: { format: 'xml' } };
    if (['color-picker', 'contrast', 'clamp', 'px-rem', 'viewport', 'grid8', 'golden'].includes(m)) return { fixtures: [], verify: { format: 'css' } };
    return { fixtures: [], verify: { format: 'text' } };
  }

  if (eng === 'text-workbench') {
    if (m === 'pdf-text') return { fixtures: ['sample.pdf'], verify: { format: 'text', mustContain: 'OmniForge' } };
    if (m === 'img-ascii') return { fixtures: ['sample.png'], verify: { format: 'text' } };
    if (m === 'text-pdf' || m === 'md-pdf') return { fixtures: [], verify: { format: 'pdf', minPages: 1 } };
    if (m === 'md-to-html') return { fixtures: [], verify: { format: 'html' } };
    return { fixtures: [], verify: { format: 'text' } };
  }

  if (eng === 'design-workbench') {
    const cssTextModes = new Set([
      'color-picker', 'palette-gen', 'gradient-gen', 'shadow-gen', 'radius-gen',
      'contrast', 'type-scale', 'font-pair', 'font-inspect', 'spacing', 'text-shadow',
      'glassmorphism', 'neumorphism', 'neobrutalism', 'button-gen', 'blob-gen',
      'noise-css', 'pattern-css', 'clamp', 'responsive-font', 'px-rem', 'viewport',
      'grid8', 'golden', 'css-format', 'css-play', 'tokens', 'bezier', 'lorem',
      'aspect-ratio', 'dpi-print',
    ]);
    if (['svg-view', 'svg-opt', 'svg-inspect'].includes(m)) return { fixtures: ['sample.svg'], verify: { format: 'svg' } };
    if (m === 'svg-png') return { fixtures: ['sample.svg'], verify: { format: 'png' } };
    if (m === 'font-inspect') return { fixtures: ['sample.ttf'], verify: { format: 'css' } };
    if (cssTextModes.has(m)) return { fixtures: [], verify: { format: 'css' } };
    return { fixtures: [], verify: { format: 'png' } };
  }

  if (eng === 'social-workbench') {
    const textModes = new Set([
      'char-counter', 'thread-split', 'caption-fmt', 'line-break', 'hashtag-fmt',
      'extract-hash', 'extract-mentions', 'url-clean', 'utm-build', 'alt-text',
      'fancy-all', 'fancy-bold', 'fancy-italic', 'fancy-cursive', 'fancy-strike',
      'fancy-upside', 'fancy-smallcaps', 'fancy-bubble',
    ]);
    if (textModes.has(m)) return { fixtures: [], verify: { format: 'text' } };
    return { fixtures: [], verify: { format: 'png' } };
  }

  if (eng === 'business-workbench') {
    if (m === 'qr') return { fixtures: [], verify: { format: 'png' } };
    if (m === 'barcode') return { fixtures: [], verify: { format: 'svg' } };
    if (m === 'vcard') return { fixtures: [], verify: { format: 'text', mustContain: 'BEGIN:VCARD' } };
    return { fixtures: [], verify: { format: 'pdf', minPages: 1 } };
  }

  if (eng === 'utilities-workbench') {
    if (['qr-gen', 'qr-wifi', 'qr-vcard', 'qr', 'vcard', 'qr-scan'].includes(m)) return { fixtures: [], verify: { format: 'png' } };
    if (['barcode', 'ean13', 'upca'].includes(m)) return { fixtures: [], verify: { format: 'svg' } };
    if (['tone', 'noise', 'metronome'].includes(m)) return { fixtures: [], verify: { format: 'wav' } };
    return { fixtures: [], verify: { format: 'text' } };
  }

  if (eng === 'security-workbench') {
    if (m === 'encrypt-file' || m === 'decrypt-file') return { fixtures: ['sample.txt'], verify: { format: 'binary', minBytes: 16 } };
    if (m === 'file-hash' || m === 'sha-manifest' || m === 'file-inspect') return { fixtures: ['sample.pdf'], verify: { format: 'text' } };
    if (m === 'exif-strip' || m === 'img-redact') return { fixtures: ['sample.png'], verify: { format: 'png' } };
    if (m === 'pdf-unlock') return { fixtures: ['encrypted.pdf'], password: 'test123', verify: { format: 'pdf', minPages: 1 } };
    if (['pdf-strip-meta', 'pdf-redact', 'pdf-protect', 'pdf-chpass', 'pdf-perms'].includes(m)) return { fixtures: ['sample.pdf'], verify: { format: 'pdf', minPages: 1 } };
    if (m === 'svg-sanitize') return { fixtures: ['sample.svg'], verify: { format: 'svg' } };
    return { fixtures: [], verify: { format: 'text' } };
  }

  if (eng === 'product-workbench') {
    if (m === 'zip-create' || m === 'batch-rename' || m === 'wf-runner') return { fixtures: ['sample.txt', 'sample.json'], verify: { format: 'zip', minZipEntries: 1 } };
    if (m === 'zip-extract' || m === 'zip-browse') return { fixtures: ['sample.zip'], verify: { format: 'json' } };
    if (m === 'share-review' || m === 'encrypt-file' || m === 'decrypt-file') return { fixtures: ['sample.txt'], verify: { format: 'binary', minBytes: 16 } };
    if (['device-mockups', 'contact-sheet', 'batch-img', 'screen-recorder', 'whiteboard'].includes(m)) return { fixtures: m === 'whiteboard' ? [] : ['sample.png'], verify: { format: 'png' } };
    return { fixtures: ['sample.txt'], verify: { format: 'text' } };
  }

  return { fixtures: [], verify: { format: 'text' } };
}

export const QA_REGISTRY: ToolQaSpec[] = ALL_TOOLS.map((tool) => {
  const { fixtures, password, verify } = resolveSpec(tool);
  return {
    slug: tool.slug,
    name: tool.name,
    studio: tool.studio,
    engine: tool.engine,
    mode: tool.mode,
    route: `#tool/${tool.slug}`,
    fixtures,
    password,
    actionButtonPattern: getActionLabel(tool),
    verify,
  };
});

if (QA_REGISTRY.length !== ALL_TOOLS.length) {
  throw new Error(`QA registry coverage mismatch: ${QA_REGISTRY.length} !== ${ALL_TOOLS.length}`);
}
