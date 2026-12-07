import { ToolDefinition, StudioId } from '../types/omniforge';
import { DOCUMENT_TOOLS } from './catalog/documentTools';
import { IMAGE_TOOLS } from './catalog/imageTools';
import { VIDEO_TOOLS, AUDIO_TOOLS } from './catalog/mediaTools';
import { DATA_TOOLS, DEVELOPER_TOOLS } from './catalog/dataDevTools';
import { DESIGN_TOOLS, TEXT_TOOLS } from './catalog/designTextTools';
import {
  BUSINESS_TOOLS,
  SOCIAL_TOOLS,
  UTILITIES_TOOLS,
  SECURITY_TOOLS,
  PRODUCT_TOOLS,
} from './catalog/bizSocialSecUtilProdTools';

export const ALL_TOOLS: ToolDefinition[] = [
  ...DOCUMENT_TOOLS,
  ...IMAGE_TOOLS,
  ...VIDEO_TOOLS,
  ...AUDIO_TOOLS,
  ...DATA_TOOLS,
  ...DEVELOPER_TOOLS,
  ...DESIGN_TOOLS,
  ...TEXT_TOOLS,
  ...BUSINESS_TOOLS,
  ...SOCIAL_TOOLS,
  ...UTILITIES_TOOLS,
  ...SECURITY_TOOLS,
  ...PRODUCT_TOOLS,
];

export const TOOL_BY_SLUG: Record<string, ToolDefinition> = Object.fromEntries(
  ALL_TOOLS.map((t) => [t.slug, t])
);

export function getToolsByStudio(studioId: StudioId): ToolDefinition[] {
  return ALL_TOOLS.filter((t) => t.studio === studioId);
}

export function getFlagshipTools(): ToolDefinition[] {
  return ALL_TOOLS.filter((t) => t.isFlagship);
}

export const CURATED_MOST_USED_SLUGS = [
  'pdf-studio',
  'merge-pdf',
  'compress-pdf',
  'ocr-pdf',
  'photo-editor',
  'ai-remove-background',
  'image-compressor',
  'screenshot-studio',
  'video-editor',
  'podcast-editor',
  'csv-studio',
  'json-studio',
  'regex-tester',
  'jwt-decoder',
  'design-editor',
  'markdown-editor',
  'invoice-generator',
  'qr-code-generator',
  'password-generator',
  'encrypt-file',
  'p2p-file-share',
  'screen-recorder',
];

export function detectToolsForFile(file: File): ToolDefinition[] {
  const name = file.name.toLowerCase();
  const mime = file.type.toLowerCase();

  if (name.endsWith('.enc')) {
    return ['decrypt-file', 'file-hash-checksum', 'file-inspector']
      .map((s) => TOOL_BY_SLUG[s])
      .filter(Boolean);
  }
  if (name.endsWith('.ofreview')) {
    return ['share-for-review', 'file-inspector']
      .map((s) => TOOL_BY_SLUG[s])
      .filter(Boolean);
  }
  if (mime === 'application/pdf' || name.endsWith('.pdf')) {
    return [
      'pdf-studio',
      'compress-pdf',
      'merge-pdf',
      'split-pdf',
      'ocr-pdf',
      'sign-pdf',
      'add-watermark-pdf',
      'redact-pdf',
      'protect-pdf',
      'pdf-to-images',
      'pdf-to-text',
    ]
      .map((s) => TOOL_BY_SLUG[s])
      .filter(Boolean);
  }
  if (mime === 'image/svg+xml' || name.endsWith('.svg')) {
    return ['svg-viewer', 'svg-optimizer', 'svg-to-png', 'svg-inspector', 'favicon-generator']
      .map((s) => TOOL_BY_SLUG[s])
      .filter(Boolean);
  }
  if (mime.startsWith('image/') || /\.(png|jpe?g|webp|avif|bmp|gif)$/.test(name)) {
    return [
      'photo-editor',
      'ai-remove-background',
      'ai-upscale-image',
      'image-compressor',
      'image-converter',
      'image-resizer',
      'screenshot-studio',
      'remove-image-metadata',
      'images-to-pdf',
      'ocr-image-to-text',
    ]
      .map((s) => TOOL_BY_SLUG[s])
      .filter(Boolean);
  }
  if (mime.startsWith('video/') || /\.(mp4|webm|mov|mkv|avi)$/.test(name)) {
    return [
      'video-editor',
      'compress-video',
      'trim-crop-video',
      'automatic-subtitles',
      'video-to-gif',
      'extract-audio-from-video',
      'video-frame-extractor',
      'social-video-formats',
    ]
      .map((s) => TOOL_BY_SLUG[s])
      .filter(Boolean);
  }
  if (mime.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|flac)$/.test(name)) {
    return [
      'podcast-editor',
      'audio-trimmer',
      'noise-reduction',
      'speech-to-text',
      'audio-inspector',
      'audio-to-wav',
      'normalize-audio',
    ]
      .map((s) => TOOL_BY_SLUG[s])
      .filter(Boolean);
  }
  if (name.endsWith('.csv') || name.endsWith('.tsv') || mime === 'text/csv') {
    return ['csv-studio', 'csv-analyzer', 'csv-cleaner', 'csv-charts', 'csv-to-json', 'csv-to-sql-insert', 'csv-to-pdf-report']
      .map((s) => TOOL_BY_SLUG[s])
      .filter(Boolean);
  }
  if (name.endsWith('.json') || mime === 'application/json') {
    return ['json-studio', 'json-formatter', 'json-validator', 'jsonpath-tester', 'json-to-csv', 'json-to-typescript', 'yaml-to-json']
      .map((s) => TOOL_BY_SLUG[s])
      .filter(Boolean);
  }
  if (name.endsWith('.yaml') || name.endsWith('.yml')) {
    return ['yaml-to-json', 'yaml-formatter'].map((s) => TOOL_BY_SLUG[s]).filter(Boolean);
  }
  if (name.endsWith('.zip') || mime.includes('zip')) {
    return ['zip-extractor', 'archive-browser', 'file-inspector', 'file-hash-checksum']
      .map((s) => TOOL_BY_SLUG[s])
      .filter(Boolean);
  }
  if (name.endsWith('.md') || name.endsWith('.markdown')) {
    return ['markdown-editor', 'markdown-preview', 'markdown-to-html', 'markdown-to-pdf', 'text-analyzer']
      .map((s) => TOOL_BY_SLUG[s])
      .filter(Boolean);
  }
  if (/\.(docx|pptx|xlsx|odt|rtf)$/.test(name)) {
    return ['document-to-pdf', 'file-inspector', 'encrypt-file', 'p2p-file-share']
      .map((s) => TOOL_BY_SLUG[s])
      .filter(Boolean);
  }
  if (/\.(ttf|otf|woff2?)$/.test(name)) {
    return ['font-preview-inspector', 'file-inspector'].map((s) => TOOL_BY_SLUG[s]).filter(Boolean);
  }
  return ['file-inspector', 'hex-viewer-files', 'file-hash-checksum', 'encrypt-file', 'zip-creator', 'p2p-file-share', 'text-cleaner']
    .map((s) => TOOL_BY_SLUG[s])
    .filter(Boolean);
}

export function searchTools(query: string, limit = 30): ToolDefinition[] {
  const q = query.trim().toLowerCase();
  if (!q) return ALL_TOOLS.filter((t) => t.isFlagship).slice(0, limit);
  const terms = q.split(/\s+/).filter(Boolean);
  const scored: { tool: ToolDefinition; score: number }[] = [];
  for (const tool of ALL_TOOLS) {
    const nameL = tool.name.toLowerCase();
    const slugL = tool.slug.toLowerCase();
    const descL = tool.description.toLowerCase();
    const shelfL = tool.shelf.toLowerCase();
    let score = 0;
    for (const term of terms) {
      if (nameL === term || slugL === term) score += 100;
      else if (nameL.startsWith(term)) score += 45;
      else if (nameL.includes(term)) score += 25;
      else if (slugL.includes(term)) score += 18;
      else if (shelfL.includes(term)) score += 12;
      else if (descL.includes(term)) score += 8;
      else {
        score = -1;
        break;
      }
    }
    if (score > 0) {
      if (tool.isFlagship) score += 6;
      scored.push({ tool, score });
    }
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.tool);
}
