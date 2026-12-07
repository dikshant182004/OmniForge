import { StudioMeta } from '../types/omniforge';

export const STUDIO_TILE_TINTS = ['#466B78', '#5E5546', '#3B584B', '#524D47'] as const;

export const STUDIOS: StudioMeta[] = [
  {
    id: 'document',
    name: 'Document Studio',
    shortName: 'Documents',
    tagline: 'Merge, split, OCR, scan, redact, sign, convert & secure PDFs privately.',
    definition:
      'Document Studio is a local-first PDF and office document suite running pdf-lib, pdf.js, and client-side OCR in Web Workers with zero uploads.',
    iconName: 'FileText',
    accentFrom: '#A85C28',
    accentTo: '#C96E32',
    signatureAccent: '#A85C28',
    signatureMotif: 'paper-stack',
    tileTint: '#5E5546',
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
    accentFrom: '#B44332',
    accentTo: '#D95743',
    signatureAccent: '#B44332',
    signatureMotif: 'filmstrip',
    tileTint: '#466B78',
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
    accentFrom: '#3B567D',
    accentTo: '#4E72A4',
    signatureAccent: '#3B567D',
    signatureMotif: 'timeline-strip',
    tileTint: '#3F5A66',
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
    accentFrom: '#2B6E4F',
    accentTo: '#3D8C66',
    signatureAccent: '#2B6E4F',
    signatureMotif: 'waveform',
    tileTint: '#3B584B',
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
    accentFrom: '#466B78',
    accentTo: '#5C8594',
    signatureAccent: '#466B78',
    signatureMotif: 'grid-cells',
    tileTint: '#466B78',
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
    accentFrom: '#2F5C58',
    accentTo: '#407A75',
    signatureAccent: '#2F5C58',
    signatureMotif: 'terminal',
    tileTint: '#3B584B',
    flagshipTools: ['regex-tester', 'jwt-decoder', 'http-client', 'diff-checker', 'hash-generator', 'html-css-js-playground'],
    targetCount: 140,
  },
  {
    id: 'design',
    name: 'Design Studio',
    shortName: 'Design',
    tagline: 'Design Editor with templates, OKLCH color tools, CSS generators & SVG suite.',
    definition:
      'Design Studio includes a template-driven Design Editor, WCAG contrast checker, mesh CSS generators, type scales, and SVG optimization.',
    iconName: 'Palette',
    accentFrom: '#8E435A',
    accentTo: '#B35975',
    signatureAccent: '#8E435A',
    signatureMotif: 'gradient-swatch',
    tileTint: '#524D47',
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
    accentFrom: '#4A5B6B',
    accentTo: '#62768A',
    signatureAccent: '#4A5B6B',
    signatureMotif: 'type-specimen',
    tileTint: '#3F5A66',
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
    accentFrom: '#8C671E',
    accentTo: '#B28429',
    signatureAccent: '#8C671E',
    signatureMotif: 'invoice-card',
    tileTint: '#5E5546',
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
    accentFrom: '#C24D2C',
    accentTo: '#E65C35',
    signatureAccent: '#C24D2C',
    signatureMotif: 'safe-frame',
    tileTint: '#524D47',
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
    accentFrom: '#466B78',
    accentTo: '#598494',
    signatureAccent: '#466B78',
    signatureMotif: 'constellation',
    tileTint: '#466B78',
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
    accentFrom: '#992F2F',
    accentTo: '#BF3E3E',
    signatureAccent: '#992F2F',
    signatureMotif: 'vault-shield',
    tileTint: '#524D47',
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
    accentFrom: '#4C5678',
    accentTo: '#626F99',
    signatureAccent: '#4C5678',
    signatureMotif: 'browser-chrome',
    tileTint: '#3F5A66',
    flagshipTools: ['screen-recorder', 'device-mockups', 'p2p-file-share', 'share-for-review', 'collab-whiteboard', 'zip-creator'],
    targetCount: 25,
  },
];

export const STUDIO_MAP: Record<string, StudioMeta> = Object.fromEntries(
  STUDIOS.map((s) => [s.id, s])
);

export const STUDIO_INDEX_CODE: Record<string, string> = Object.fromEntries(
  STUDIOS.map((s, idx) => [s.id, String(idx + 1).padStart(2, '0')])
);

export function getToolTileTint(slug: string, studioId: string): string {
  const st = STUDIO_MAP[studioId];
  if (!st) return STUDIO_TILE_TINTS[0];
  let sum = 0;
  for (let i = 0; i < slug.length; i++) sum += slug.charCodeAt(i);
  const idx = (STUDIO_TILE_TINTS.indexOf(st.tileTint as typeof STUDIO_TILE_TINTS[number]) + (sum % 2)) % STUDIO_TILE_TINTS.length;
  return STUDIO_TILE_TINTS[Math.max(0, idx)];
}
