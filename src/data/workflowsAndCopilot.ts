import { CopilotRecommendation, WorkflowDefinition } from '../types/omniforge';
import { TOOL_BY_SLUG } from './toolRegistry';

export const WORKFLOW_TEMPLATES: WorkflowDefinition[] = [
  {
    id: 'wf-merge-compress',
    name: 'Merge, Compress & Download PDF',
    description: 'Join multiple PDFs in custom order, optimize streams, and export a single compact PDF.',
    category: 'Document Studio',
    isTemplate: true,
    updatedAt: 1764800000000,
    nodes: [
      { id: 'n1', toolSlug: 'merge-pdf', label: 'Merge PDFs', studio: 'document', mode: 'merge', condition: 'always', position: { x: 40, y: 120 } },
      { id: 'n2', toolSlug: 'compress-pdf', label: 'Compress PDF', studio: 'document', mode: 'compress', condition: 'always', position: { x: 320, y: 120 } },
    ],
    edges: [{ id: 'e1-2', source: 'n1', target: 'n2', label: 'PDF Blob' }],
  },
  {
    id: 'wf-scan-cleanup',
    name: 'Scan Cleanup (Blank Removal + OCR + Compress)',
    description: 'Strip empty scan pages, run local OCR text indexing, and compress for sharing.',
    category: 'Document Studio',
    isTemplate: true,
    updatedAt: 1764800000000,
    nodes: [
      { id: 'n1', toolSlug: 'remove-blank-pages', label: 'Remove Blank Pages', studio: 'document', mode: 'blank-remove', condition: 'always', position: { x: 40, y: 120 } },
      { id: 'n2', toolSlug: 'ocr-pdf', label: 'OCR PDF', studio: 'document', mode: 'ocr', condition: 'always', position: { x: 310, y: 120 } },
      { id: 'n3', toolSlug: 'compress-pdf', label: 'Compress PDF', studio: 'document', mode: 'compress', condition: 'always', position: { x: 580, y: 120 } },
    ],
    edges: [
      { id: 'e1-2', source: 'n1', target: 'n2', label: 'Cleaned PDF' },
      { id: 'e2-3', source: 'n2', target: 'n3', label: 'Searchable PDF' },
    ],
  },
  {
    id: 'wf-number-watermark',
    name: 'Number & Watermark Legal Bundle',
    description: 'Unlock if encrypted, add bottom-right page numbers, and stamp a diagonal DRAFT watermark.',
    category: 'Document Studio',
    isTemplate: true,
    updatedAt: 1764800000000,
    nodes: [
      { id: 'n1', toolSlug: 'unlock-pdf', label: 'Unlock if Encrypted', studio: 'document', mode: 'unlock', condition: 'if-encrypted', position: { x: 40, y: 120 } },
      { id: 'n2', toolSlug: 'add-page-numbers', label: 'Add Page Numbers', studio: 'document', mode: 'page-numbers', condition: 'always', position: { x: 310, y: 120 } },
      { id: 'n3', toolSlug: 'add-watermark-pdf', label: 'Add Watermark', studio: 'document', mode: 'watermark', condition: 'always', position: { x: 580, y: 120 } },
    ],
    edges: [
      { id: 'e1-2', source: 'n1', target: 'n2', label: 'Unlocked' },
      { id: 'e2-3', source: 'n2', target: 'n3', label: 'Numbered' },
    ],
  },
  {
    id: 'wf-photos-resize-pdf',
    name: 'Photos → Strip EXIF → Resize → PDF',
    description: 'Clean camera location tags, resize photos to web dimensions, and compile into a PDF.',
    category: 'Cross-Studio',
    isTemplate: true,
    updatedAt: 1764800000000,
    nodes: [
      { id: 'n1', toolSlug: 'remove-image-metadata', label: 'Strip Image EXIF', studio: 'image', mode: 'strip-metadata', condition: 'if-image', position: { x: 40, y: 120 } },
      { id: 'n2', toolSlug: 'image-resizer', label: 'Resize Photos', studio: 'image', mode: 'resize', condition: 'always', position: { x: 310, y: 120 } },
      { id: 'n3', toolSlug: 'images-to-pdf', label: 'Images to PDF', studio: 'document', mode: 'images-to-pdf', condition: 'always', position: { x: 580, y: 120 } },
    ],
    edges: [
      { id: 'e1-2', source: 'n1', target: 'n2', label: 'Clean Image' },
      { id: 'e2-3', source: 'n2', target: 'n3', label: 'Sized Image' },
    ],
  },
  {
    id: 'wf-protect-batch',
    name: 'Protect a PDF Batch into ZIP',
    description: 'Strip hidden metadata, lock each PDF with a passphrase, and pack into a ZIP.',
    category: 'Security & Document',
    isTemplate: true,
    updatedAt: 1764800000000,
    nodes: [
      { id: 'n1', toolSlug: 'remove-pdf-metadata', label: 'Strip PDF Metadata', studio: 'document', mode: 'strip-metadata', condition: 'always', position: { x: 40, y: 120 } },
      { id: 'n2', toolSlug: 'protect-pdf', label: 'Protect PDF', studio: 'document', mode: 'protect', condition: 'always', position: { x: 310, y: 120 } },
      { id: 'n3', toolSlug: 'pdf-to-zip', label: 'Bundle to ZIP', studio: 'document', mode: 'pdf-zip', condition: 'always', position: { x: 580, y: 120 } },
    ],
    edges: [
      { id: 'e1-2', source: 'n1', target: 'n2' },
      { id: 'e2-3', source: 'n2', target: 'n3' },
    ],
  },
  {
    id: 'wf-clean-photos',
    name: 'Clean Photos for Private Sharing',
    description: 'Remove GPS/EXIF metadata, compress to WebP/JPEG, and package or share safely.',
    category: 'Image Studio',
    isTemplate: true,
    updatedAt: 1764800000000,
    nodes: [
      { id: 'n1', toolSlug: 'remove-image-metadata', label: 'Strip EXIF & GPS', studio: 'image', mode: 'strip-metadata', condition: 'always', position: { x: 40, y: 120 } },
      { id: 'n2', toolSlug: 'image-compressor', label: 'Compress Image', studio: 'image', mode: 'compress', condition: 'always', position: { x: 320, y: 120 } },
    ],
    edges: [{ id: 'e1-2', source: 'n1', target: 'n2', label: 'Privacy-Safe' }],
  },
  {
    id: 'wf-ocr-archive',
    name: 'OCR → Searchable Archive + SHA-256 Manifest',
    description: 'OCR scanned documents, normalize to A4, and generate a verifiable SHA-256 digest.',
    category: 'OmniForge Exclusive',
    isTemplate: true,
    updatedAt: 1764800000000,
    nodes: [
      { id: 'n1', toolSlug: 'ocr-pdf', label: 'OCR PDF', studio: 'document', mode: 'ocr', condition: 'always', position: { x: 40, y: 120 } },
      { id: 'n2', toolSlug: 'fix-page-size', label: 'Normalize A4', studio: 'document', mode: 'resize', condition: 'always', position: { x: 310, y: 120 } },
      { id: 'n3', toolSlug: 'file-hash-checksum', label: 'SHA-256 Checksum', studio: 'security', mode: 'file-hash', condition: 'always', position: { x: 580, y: 120 } },
    ],
    edges: [
      { id: 'e1-2', source: 'n1', target: 'n2' },
      { id: 'e2-3', source: 'n2', target: 'n3' },
    ],
  },
  {
    id: 'wf-video-subtitles-gif',
    name: 'Video → Auto Subtitles → Looping GIF Clip',
    description: 'Generate speech captions from a clip, trim highlights, and export a captioned GIF loop.',
    category: 'Video & AI',
    isTemplate: true,
    updatedAt: 1764800000000,
    nodes: [
      { id: 'n1', toolSlug: 'automatic-subtitles', label: 'Auto Subtitles', studio: 'video', mode: 'subtitles', condition: 'always', position: { x: 40, y: 120 } },
      { id: 'n2', toolSlug: 'trim-crop-video', label: 'Trim Highlight', studio: 'video', mode: 'trim-crop', condition: 'always', position: { x: 310, y: 120 } },
      { id: 'n3', toolSlug: 'video-to-gif', label: 'Export GIF', studio: 'video', mode: 'to-gif', condition: 'always', position: { x: 580, y: 120 } },
    ],
    edges: [
      { id: 'e1-2', source: 'n1', target: 'n2' },
      { id: 'e2-3', source: 'n2', target: 'n3' },
    ],
  },
  {
    id: 'wf-podcast-transcript',
    name: 'Podcast → Noise Reduction → Normalize → Transcript',
    description: 'Denoise voice recordings, normalize loudness, and transcribe timestamped show notes.',
    category: 'Audio & AI',
    isTemplate: true,
    updatedAt: 1764800000000,
    nodes: [
      { id: 'n1', toolSlug: 'noise-reduction', label: 'Noise Reduction', studio: 'audio', mode: 'noise-reduction', condition: 'always', position: { x: 40, y: 120 } },
      { id: 'n2', toolSlug: 'normalize-audio', label: 'Normalize Loudness', studio: 'audio', mode: 'normalize', condition: 'always', position: { x: 310, y: 120 } },
      { id: 'n3', toolSlug: 'speech-to-text', label: 'Speech to Text', studio: 'audio', mode: 'speech-to-text', condition: 'always', position: { x: 580, y: 120 } },
    ],
    edges: [
      { id: 'e1-2', source: 'n1', target: 'n2' },
      { id: 'e2-3', source: 'n2', target: 'n3' },
    ],
  },
  {
    id: 'wf-remove-bg-web',
    name: 'Product Photo → AI Remove BG → WebP Export',
    description: 'Cut out product backgrounds on-device, resize for storefront, and optimize to WebP.',
    category: 'Image & AI',
    isTemplate: true,
    updatedAt: 1764800000000,
    nodes: [
      { id: 'n1', toolSlug: 'ai-remove-background', label: 'AI Remove Background', studio: 'image', mode: 'ai-remove-bg', condition: 'always', position: { x: 40, y: 120 } },
      { id: 'n2', toolSlug: 'image-resizer', label: 'Resize Product Shot', studio: 'image', mode: 'resize', condition: 'always', position: { x: 310, y: 120 } },
      { id: 'n3', toolSlug: 'image-optimizer', label: 'Optimize WebP', studio: 'image', mode: 'optimize-webp', condition: 'always', position: { x: 580, y: 120 } },
    ],
    edges: [
      { id: 'e1-2', source: 'n1', target: 'n2' },
      { id: 'e2-3', source: 'n2', target: 'n3' },
    ],
  },
  {
    id: 'wf-csv-pdf-report',
    name: 'CSV → Clean & Dedupe → PDF Report',
    description: 'Clean messy spreadsheet rows, remove duplicates, and export a formatted PDF summary.',
    category: 'Data & Document',
    isTemplate: true,
    updatedAt: 1764800000000,
    nodes: [
      { id: 'n1', toolSlug: 'csv-cleaner', label: 'Clean CSV', studio: 'data', mode: 'csv-cleaner', condition: 'always', position: { x: 40, y: 120 } },
      { id: 'n2', toolSlug: 'duplicate-row-finder', label: 'Remove Duplicates', studio: 'data', mode: 'csv-dedupe', condition: 'always', position: { x: 310, y: 120 } },
      { id: 'n3', toolSlug: 'csv-to-pdf-report', label: 'CSV to PDF Report', studio: 'document', mode: 'csv-to-pdf', condition: 'always', position: { x: 580, y: 120 } },
    ],
    edges: [
      { id: 'e1-2', source: 'n1', target: 'n2' },
      { id: 'e2-3', source: 'n2', target: 'n3' },
    ],
  },
  {
    id: 'wf-batch-encrypt-p2p',
    name: 'Batch Zip → AES-256 Encrypt → P2P Share',
    description: 'Bundle sensitive documents into a ZIP, encrypt with AES-256-GCM, and send peer-to-peer.',
    category: 'Security & Collab',
    isTemplate: true,
    updatedAt: 1764800000000,
    nodes: [
      { id: 'n1', toolSlug: 'zip-creator', label: 'ZIP Creator', studio: 'product', mode: 'zip-create', condition: 'always', position: { x: 40, y: 120 } },
      { id: 'n2', toolSlug: 'encrypt-file', label: 'AES-256 Encrypt', studio: 'security', mode: 'encrypt-file', condition: 'always', position: { x: 310, y: 120 } },
      { id: 'n3', toolSlug: 'p2p-file-share', label: 'P2P File Share', studio: 'product', mode: 'p2p-share', condition: 'always', position: { x: 580, y: 120 } },
    ],
    edges: [
      { id: 'e1-2', source: 'n1', target: 'n2' },
      { id: 'e2-3', source: 'n2', target: 'n3' },
    ],
  },
];

export const COPILOT_SAMPLE_GOALS = [
  'Make this scanned PDF searchable and small',
  'Remove background from product photos and optimize for web',
  'Strip GPS location from photos and turn them into one PDF',
  'Clean my CSV, remove duplicates, and export a PDF report',
  'Clean voice noise from my podcast recording and transcribe it',
  'Redact confidential info from a PDF, watermark it, and encrypt it',
  'Zip my files, encrypt with AES-256, and send P2P to another device',
  'Generate auto subtitles for a video and turn a clip into a GIF',
];

export function planFromNaturalLanguage(rawGoal: string): CopilotRecommendation {
  const goal = rawGoal.trim();
  const lower = goal.toLowerCase();

  const rules: {
    match: RegExp;
    summary: string;
    confidence: number;
    slugs: { slug: string; reason: string }[];
  }[] = [
    {
      match: /(scan|ocr|searchable).*(pdf|compress|small)|(pdf).*(searchable|ocr)/,
      summary: 'Clean empty pages from the scan, run local OCR text recognition, and compress the resulting PDF.',
      confidence: 0.96,
      slugs: [
        { slug: 'remove-blank-pages', reason: 'Removes accidental blank scanner pages first' },
        { slug: 'ocr-pdf', reason: 'Extracts searchable text layer on-device' },
        { slug: 'compress-pdf', reason: 'Shrinks PDF byte size for easy sharing' },
      ],
    },
    {
      match: /(remove|cut).*(background|bg).*((web|webp|resize|compress|png))|(product photo|background)/,
      summary: 'Isolate the subject on-device, resize to storefront dimensions, and export optimized WebP.',
      confidence: 0.95,
      slugs: [
        { slug: 'ai-remove-background', reason: 'Segments subject onto clean transparency' },
        { slug: 'image-resizer', reason: 'Standardizes dimensions with aspect lock' },
        { slug: 'image-optimizer', reason: 'Compresses output into lightweight WebP' },
      ],
    },
    {
      match: /(photo|image|pic).*(pdf)|((gps|exif|metadata).*(pdf))/,
      summary: 'Strip private EXIF/GPS metadata from photos, normalize dimensions, and compile into a single PDF.',
      confidence: 0.94,
      slugs: [
        { slug: 'remove-image-metadata', reason: 'Strips camera serial numbers and GPS coordinates' },
        { slug: 'image-resizer', reason: 'Balances image resolution before PDF packing' },
        { slug: 'images-to-pdf', reason: 'Combines all photos into a clean paginated PDF' },
      ],
    },
    {
      match: /(podcast|audio|voice).*(noise|clean|transcrib|text|subtitle)/,
      summary: 'Filter background hum, normalize spoken loudness, and transcribe timestamped text on-device.',
      confidence: 0.93,
      slugs: [
        { slug: 'noise-reduction', reason: 'Reduces static and room noise locally' },
        { slug: 'normalize-audio', reason: 'Evens out vocal peak levels' },
        { slug: 'speech-to-text', reason: 'Generates timestamped transcript locally' },
      ],
    },
    {
      match: /(csv|spreadsheet|data).*(clean|dedup|chart|pdf|sql|json)/,
      summary: 'Sanitize CSV rows, eliminate exact duplicates, and generate a formatted PDF report or SQL export.',
      confidence: 0.92,
      slugs: [
        { slug: 'csv-cleaner', reason: 'Trims whitespace and normalizes column headers' },
        { slug: 'duplicate-row-finder', reason: 'Detects and strips duplicate records' },
        { slug: lower.includes('sql') ? 'csv-to-sql-insert' : lower.includes('json') ? 'csv-to-json' : 'csv-to-pdf-report', reason: 'Exports cleaned dataset in target format' },
      ],
    },
    {
      match: /(redact|watermark|confidential|secret).*(pdf)|(pdf).*(lock|protect|encrypt|sign)/,
      summary: 'Permanently redact confidential regions, stamp a watermark, and lock the PDF with a password.',
      confidence: 0.93,
      slugs: [
        { slug: 'redact-pdf', reason: 'Blacks out and flattens sensitive information' },
        { slug: 'add-watermark-pdf', reason: 'Marks pages CONFIDENTIAL or DRAFT' },
        { slug: 'protect-pdf', reason: 'Locks the final PDF locally' },
      ],
    },
    {
      match: /(encrypt|zip|p2p|send|share|transfer)/,
      summary: 'Bundle files into a ZIP archive, encrypt locally with AES-256-GCM, and transfer peer-to-peer.',
      confidence: 0.91,
      slugs: [
        { slug: 'zip-creator', reason: 'Packages files cleanly into a single archive' },
        { slug: 'encrypt-file', reason: 'Applies client-side AES-256-GCM encryption' },
        { slug: 'p2p-file-share', reason: 'Streams directly browser-to-browser without server storage' },
      ],
    },
    {
      match: /(video|clip|reel).*(subtitle|caption|gif|trim|compress)/,
      summary: 'Generate editable subtitle cues, trim the highlight segment, and export as a looping GIF or compressed video.',
      confidence: 0.9,
      slugs: [
        { slug: 'automatic-subtitles', reason: 'Produces editable SRT/VTT captions locally' },
        { slug: 'trim-crop-video', reason: 'Trims clip range and target aspect ratio' },
        { slug: lower.includes('gif') ? 'video-to-gif' : 'compress-video', reason: 'Exports final lightweight video or GIF' },
      ],
    },
  ];

  const foundRule = rules.find((r) => r.match.test(lower));
  let matchedPlan: {
    summary: string;
    confidence: number;
    slugs: { slug: string; reason: string }[];
  };

  if (foundRule) {
    matchedPlan = {
      summary: foundRule.summary,
      confidence: foundRule.confidence,
      slugs: foundRule.slugs,
    };
  } else {
    // Dynamic keyword matching across ALL tools
    const tokens = lower.split(/[^a-z0-9]+/).filter((w) => w.length > 2);
    const hits: { slug: string; reason: string }[] = [];
    for (const key of Object.keys(TOOL_BY_SLUG)) {
      const t = TOOL_BY_SLUG[key];
      const hay = `${t.name} ${t.description} ${t.shelf}`.toLowerCase();
      if (tokens.some((tok) => hay.includes(tok))) {
        hits.push({ slug: t.slug, reason: `Matches "${t.name}" in ${t.studio} Studio` });
        if (hits.length >= 3) break;
      }
    }
    if (hits.length === 0) {
      hits.push(
        { slug: 'file-inspector', reason: 'Inspects file signature and metadata locally' },
        { slug: 'compress-pdf', reason: 'Optimizes PDF or media outputs without uploads' }
      );
    }
    matchedPlan = {
      summary: `Proposed a ${hits.length}-step local-first chain tailored to "${goal}".`,
      confidence: 0.78,
      slugs: hits,
    };
  }

  const steps = matchedPlan.slugs
    .map((item) => {
      const tool = TOOL_BY_SLUG[item.slug];
      if (!tool) return null;
      return {
        toolSlug: tool.slug,
        toolName: tool.name,
        studio: tool.studio,
        reason: item.reason,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const workflowTemplate: WorkflowDefinition = {
    id: `wf-copilot-${Date.now()}`,
    name: `Copilot: ${goal.slice(0, 46)}${goal.length > 46 ? '…' : ''}`,
    description: matchedPlan.summary,
    category: 'AI Copilot Plan',
    updatedAt: Date.now(),
    nodes: steps.map((s, idx) => ({
      id: `n${idx + 1}`,
      toolSlug: s.toolSlug,
      label: s.toolName,
      studio: s.studio,
      mode: TOOL_BY_SLUG[s.toolSlug]?.mode ?? 'default',
      condition: 'always',
      position: { x: 40 + idx * 270, y: 120 },
    })),
    edges: steps.slice(0, -1).map((_, idx) => ({
      id: `e${idx + 1}-${idx + 2}`,
      source: `n${idx + 1}`,
      target: `n${idx + 2}`,
      label: 'Handoff',
    })),
  };

  return {
    goal,
    summary: matchedPlan.summary,
    confidence: matchedPlan.confidence,
    steps,
    workflowTemplate,
  };
}
