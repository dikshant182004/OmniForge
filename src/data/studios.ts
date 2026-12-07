import { StudioMeta } from '../types/omniforge';

export const STUDIO_TILE_TINTS = ['#1F5F66', '#2E5E8A', '#4A5A52', '#3E5E6E'] as const;

export const STUDIOS: StudioMeta[] = [
  {
    id: 'document',
    name: 'Document Studio',
    shortName: 'Documents',
    tagline: 'Merge, split, OCR, scan, redact, sign, convert & secure PDFs privately.',
    definition:
      'Document Studio is a local-first PDF and office document suite running pdf-lib, pdf.js, and client-side OCR in Web Workers with zero uploads.',
    iconName: 'FileText',
    accentFrom: '#F2C94C',
    accentTo: '#E5B84B',
    signatureAccent: '#F2C94C',
    signatureMotif: 'paper-stack',
    tileTint: '#4A5A52',
    flagshipTools: ['pdf-studio', 'pdf-editor', 'merge-pdf', 'ocr-pdf', 'scan-document', 'redact-pdf'],
    targetCount: 120,
  },
  {
    id: 'image',
    name: 'Image Studio',
    shortName: 'Images',
    tagline: 'Photo editor, screenshot mockups, batch converters, and on-device AI cutouts.',
    definition:
      'Image Studio combines classic pixel/vector utilities with on-device AI background removal, 2x/4x super-resolution upscaling, and object inpainting.',
    iconName: 'Image',
    accentFrom: '#E8739A',
    accentTo: '#F472B6',
    signatureAccent: '#E8739A',
    signatureMotif: 'filmstrip',
    tileTint: '#3E5E6E',
    flagshipTools: ['photo-editor', 'screenshot-studio', 'ai-remove-background', 'ai-upscale-image', 'image-compressor', 'image-to-svg'],
    targetCount: 110,
  },
  {
    id: 'video',
    name: 'Video Studio',
    shortName: 'Video',
    tagline: 'Multitrack timeline editor, auto subtitles, compression, GIF & social reframing.',
    definition:
      'Video Studio provides frame-accurate browser video trimming, speed control, social reframing, subtitle cue editing, and multitrack timeline assembly.',
    iconName: 'Film',
    accentFrom: '#8B7CF6',
    accentTo: '#6E9BF5',
    signatureAccent: '#8B7CF6',
    signatureMotif: 'timeline-strip',
    tileTint: '#2E5E8A',
    flagshipTools: ['video-editor', 'automatic-subtitles', 'compress-video', 'video-to-gif', 'social-video-formats'],
    targetCount: 30,
  },
  {
    id: 'audio',
    name: 'Audio Studio',
    shortName: 'Audio',
    tagline: 'Multitrack podcast editor, noise reduction, speech-to-text, and tone synth.',
    definition:
      'Audio Studio runs Web Audio API DSP, waveform trimming, silence removal, noise reduction with before/after comparison, and local speech-to-text.',
    iconName: 'Headphones',
    accentFrom: '#34D399',
    accentTo: '#2BD9A9',
    signatureAccent: '#34D399',
    signatureMotif: 'waveform',
    tileTint: '#1F5F66',
    flagshipTools: ['podcast-editor', 'speech-to-text', 'noise-reduction', 'audio-trimmer', 'audio-spectrogram'],
    targetCount: 35,
  },
  {
    id: 'data',
    name: 'Data Studio',
    shortName: 'Data',
    tagline: 'CSV Studio, JSON Studio, profiling, charts, schema inference & SQL exports.',
    definition:
      'Data Studio parses, cleans, profiles, charts, and converts CSV, JSON, YAML, TSV, TypeScript interfaces, and SQL INSERT statements offline.',
    iconName: 'Database',
    accentFrom: '#4FA3E3',
    accentTo: '#2BC9F1',
    signatureAccent: '#4FA3E3',
    signatureMotif: 'grid-cells',
    tileTint: '#2E5E8A',
    flagshipTools: ['csv-studio', 'json-studio', 'csv-charts', 'jsonpath-tester', 'mock-data-generator'],
    targetCount: 45,
  },
  {
    id: 'developer',
    name: 'Developer Studio',
    shortName: 'Developer',
    tagline: 'Formatters, regex, JWT, Web Crypto keys, HTTP inspector, subnet & playgrounds.',
    definition:
      'Developer Studio delivers offline formatters, encoders, cryptographic generators, network CIDR calculators, and sandboxed HTML/CSS/JS playgrounds.',
    iconName: 'Code2',
    accentFrom: '#2BD9A9',
    accentTo: '#2BC9F1',
    signatureAccent: '#2BD9A9',
    signatureMotif: 'terminal',
    tileTint: '#1F5F66',
    flagshipTools: ['regex-tester', 'jwt-decoder', 'http-client', 'diff-checker', 'hash-generator', 'html-css-js-playground'],
    targetCount: 140,
  },
  {
    id: 'design',
    name: 'Design Studio',
    shortName: 'Design',
    tagline: 'Design Editor with templates, OKLCH color tools, CSS generators & SVG suite.',
    definition:
      'Design Studio includes a template-driven Design Editor, WCAG contrast checker, glassmorphism/mesh CSS generators, type scales, and SVG optimization.',
    iconName: 'Palette',
    accentFrom: '#F472B6',
    accentTo: '#E8739A',
    signatureAccent: '#F472B6',
    signatureMotif: 'gradient-swatch',
    tileTint: '#3E5E6E',
    flagshipTools: ['design-editor', 'color-picker', 'contrast-checker', 'gradient-generator', 'svg-optimizer'],
    targetCount: 60,
  },
  {
    id: 'text',
    name: 'Text Studio',
    shortName: 'Text',
    tagline: 'Sanitized Markdown editor, diffing, extractors, case suites & Unicode styles.',
    definition:
      'Text Studio handles sanitized Markdown authoring, regex find-and-replace, entity extraction, text redaction, and Unicode typography transformations.',
    iconName: 'Type',
    accentFrom: '#7DD3FC',
    accentTo: '#2BC9F1',
    signatureAccent: '#7DD3FC',
    signatureMotif: 'type-specimen',
    tileTint: '#3E5E6E',
    flagshipTools: ['markdown-editor', 'text-analyzer', 'text-diff', 'fancy-text-generator', 'text-redactor'],
    targetCount: 70,
  },
  {
    id: 'business',
    name: 'Business Studio',
    shortName: 'Business',
    tagline: 'GST & standard invoices, receipts, POS billing, contracts & margin calculators.',
    definition:
      'Business Studio generates printable PDF invoices, quotes, purchase orders, POS receipts, e-signable contracts, and financial ROI/ROAS calculations locally.',
    iconName: 'Briefcase',
    accentFrom: '#E5B84B',
    accentTo: '#F2C94C',
    signatureAccent: '#E5B84B',
    signatureMotif: 'invoice-card',
    tileTint: '#4A5A52',
    flagshipTools: ['invoice-generator', 'gst-invoice', 'pos-billing', 'business-contracts', 'profit-margin-calculator'],
    targetCount: 40,
  },
  {
    id: 'social',
    name: 'Social Studio',
    shortName: 'Social',
    tagline: 'Safe-area post templates, YouTube thumbnails, thread splitters & meme studio.',
    definition:
      'Social Studio creates platform-exact graphics with safe-area overlays for Instagram, X, LinkedIn, and YouTube alongside character counters and thread splitters.',
    iconName: 'Share2',
    accentFrom: '#FB9C7C',
    accentTo: '#E8739A',
    signatureAccent: '#FB9C7C',
    signatureMotif: 'safe-frame',
    tileTint: '#3E5E6E',
    flagshipTools: ['social-image-maker', 'youtube-thumbnail', 'thread-splitter', 'social-character-counter', 'meme-generator'],
    targetCount: 35,
  },
  {
    id: 'utilities',
    name: 'Utilities Hub',
    shortName: 'Utilities',
    tagline: 'Scientific calc, unit/finance/date converters, QR/barcodes & Pomodoro.',
    definition:
      'Utilities Hub groups scientific math, unit conversions, compound interest and EMI calculators, world clocks, QR/barcode generation, and acoustic tools.',
    iconName: 'Calculator',
    accentFrom: '#2BC9F1',
    accentTo: '#56C1F2',
    signatureAccent: '#2BC9F1',
    signatureMotif: 'constellation',
    tileTint: '#1F5F66',
    flagshipTools: ['scientific-calculator-pro', 'qr-code-generator', 'barcode-generator', 'compound-interest', 'pomodoro-timer'],
    targetCount: 95,
  },
  {
    id: 'security',
    name: 'Security Vault',
    shortName: 'Security',
    tagline: 'AES-256-GCM file encryption, 2FA TOTP, SSH/RSA keys, EXIF strip & redaction.',
    definition:
      'Security Vault executes Web Crypto AES-256-GCM encryption, Ed25519/RSA key generation, TOTP codes, EXIF stripping, and permanent document redaction.',
    iconName: 'ShieldCheck',
    accentFrom: '#F87171',
    accentTo: '#FB9C7C',
    signatureAccent: '#F87171',
    signatureMotif: 'vault-shield',
    tileTint: '#4A5A52',
    flagshipTools: ['password-generator', 'encrypt-file', 'totp-generator', 'key-pair-generator', 'exif-remover'],
    targetCount: 45,
  },
  {
    id: 'product',
    name: 'Product & Files Studio',
    shortName: 'Product & Files',
    tagline: 'Screen recorder, device mockups, ZIP archives, P2P share, review & whiteboard.',
    definition:
      'Product & Files Studio unifies screen recording, device framing, magic-byte file inspection, ZIP tools, encrypted P2P WebRTC file transfer, and Share-for-Review.',
    iconName: 'Layers',
    accentFrom: '#6E9BF5',
    accentTo: '#8B7CF6',
    signatureAccent: '#6E9BF5',
    signatureMotif: 'browser-chrome',
    tileTint: '#2E5E8A',
    flagshipTools: ['screen-recorder', 'device-mockups', 'p2p-file-share', 'share-for-review', 'collab-whiteboard', 'zip-creator'],
    targetCount: 25,
  },
];

export const STUDIO_MAP: Record<string, StudioMeta> = Object.fromEntries(
  STUDIOS.map((s) => [s.id, s])
);

export function getToolRating(slug: string): string {
  let hash = 0;
  for (let i = 0; i < slug.length; i++) {
    hash = (hash * 31 + slug.charCodeAt(i)) >>> 0;
  }
  const tenths = 6 + (hash % 4); // 4.6 .. 4.9
  return `4.${tenths}`;
}

export function getToolTileTint(slug: string, studioId: string): string {
  const st = STUDIO_MAP[studioId];
  if (!st) return STUDIO_TILE_TINTS[0];
  let sum = 0;
  for (let i = 0; i < slug.length; i++) sum += slug.charCodeAt(i);
  const idx = (STUDIO_TILE_TINTS.indexOf(st.tileTint as typeof STUDIO_TILE_TINTS[number]) + (sum % 2)) % STUDIO_TILE_TINTS.length;
  return STUDIO_TILE_TINTS[Math.max(0, idx)];
}
