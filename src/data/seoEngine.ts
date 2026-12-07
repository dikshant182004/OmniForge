import { LocaleCode, ToolDefinition } from '../types/omniforge';
import { STUDIO_MAP } from './studios';
import { ALL_TOOLS, TOOL_BY_SLUG } from './toolRegistry';

export interface ToolSEOContent {
  titleTag: string;
  metaDescription: string;
  h1: string;
  answerFirstSnippet: string;
  howToSteps: { name: string; text: string }[];
  faqs: { question: string; answer: string }[];
  features: string[];
  relatedTools: ToolDefinition[];
  jsonLdGraph: Record<string, unknown>;
}

export function buildToolSEO(tool: ToolDefinition): ToolSEOContent {
  const studio = STUDIO_MAP[tool.studio];
  const studioName = studio?.name ?? 'OmniForge Studio';
  const h1 = `${tool.name} Online — Free, Offline & Zero Upload`;
  const titleTag = `${tool.name} | Free Local-First Browser Tool | OmniForge`;
  const metaDescription = `${tool.description} Runs 100% locally in your browser with zero uploads, no watermarks, and full offline PWA support.`;

  const answerFirstSnippet = `${tool.name} in OmniForge ${studioName} processes your files directly inside your browser using JavaScript, WebAssembly, and Web Workers. ${tool.description} Nothing is ever uploaded to a server, there are zero accounts or watermarks, and every step works offline after your first visit.`;

  const howToSteps = [
    {
      name: 'Load or drop your input locally',
      text: `Drag your file (${tool.accepts.slice(0, 3).join(', ')}) onto the workspace or paste content directly. OmniForge reads bytes strictly in browser memory.`,
    },
    {
      name: `Configure ${tool.name} options`,
      text: `Adjust output settings, preview live changes in real time, and run processing inside an isolated local browser worker.`,
    },
    {
      name: 'Download or hand off to the next tool',
      text: `Save the processed file straight to disk, or click "Send to…" to chain the output into another OmniForge studio without re-uploading.`,
    },
  ];

  const faqs = [
    {
      question: `Are my files uploaded to a server when using ${tool.name}?`,
      answer: `No. ${tool.name} executes 100% client-side inside your browser tab using WebAssembly, Canvas, Web Crypto, and Web Workers. Your bytes never leave your device.`,
    },
    {
      question: `Is ${tool.name} completely free with no watermarks or daily limits?`,
      answer: `Yes. Every core tool in OmniForge is free forever with zero watermarks, zero sign-up walls, and no arbitrary file-count caps.`,
    },
    {
      question: `Does ${tool.name} work offline?`,
      answer: `Yes. OmniForge is an installable Progressive Web App (PWA). Once loaded, the app shell and processing engines are cached locally for offline use.${tool.isAI ? ` On-device AI weights (${tool.aiModelSize ?? 'cached locally'}) are downloaded once on opt-in and cached.` : ''}`,
    },
    {
      question: `What formats does ${tool.name} accept and output?`,
      answer: `Input formats include ${tool.accepts.join(', ')} and outputs are generated locally as ${tool.outputs.join(', ')} blobs.`,
    },
    {
      question: `Can I chain ${tool.name} with other tools automatically?`,
      answer: `Yes. After running ${tool.name}, use the Pipeline Handoff ("Send to…") menu or open the Universal Workflow Engine to automate multi-step batches.`,
    },
    {
      question: `Does it work on macOS, Windows, Linux, iOS, and Android?`,
      answer: `Yes. OmniForge runs in modern Chrome, Firefox, Safari, and Edge across desktop and mobile browsers, constrained only by available device RAM.`,
    },
  ];

  const features = [
    '100% client-side browser processing — 0 server uploads',
    'Instant tool-to-tool Pipeline Handoff without re-uploading',
    'Works offline after first visit as an installable PWA',
    tool.batchSupported ? 'Supports batch processing & ZIP bundle export' : 'Live interactive preview with instant download',
    'Accessible WCAG 2.2 AA workspace with keyboard shortcuts',
  ];

  const sameStudio = ALL_TOOLS.filter(
    (t) => t.studio === tool.studio && t.slug !== tool.slug
  ).slice(0, 4);
  const handoffs = tool.handoffTargets
    .map((s) => TOOL_BY_SLUG[s])
    .filter((t): t is ToolDefinition => Boolean(t && t.slug !== tool.slug));
  const seen = new Set<string>();
  const relatedTools = [...handoffs, ...sameStudio].filter((t) => {
    if (seen.has(t.slug)) return false;
    seen.add(t.slug);
    return true;
  }).slice(0, 6);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const toolUrl = `${origin}/#tool/${tool.slug}`;

  const jsonLdGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareApplication',
        name: tool.name,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'All',
        description: metaDescription,
        url: toolUrl,
        featureList: features,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
      },
      {
        '@type': 'HowTo',
        name: `How to use ${tool.name} locally in your browser`,
        step: howToSteps.map((s, idx) => ({
          '@type': 'HowToStep',
          position: idx + 1,
          name: s.name,
          text: s.text,
        })),
      },
      {
        '@type': 'FAQPage',
        mainEntity: faqs.map((f) => ({
          '@type': 'Question',
          name: f.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: f.answer,
          },
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'OmniForge', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: studioName, item: `${origin}/#studio/${tool.studio}` },
          { '@type': 'ListItem', position: 3, name: tool.name, item: toolUrl },
        ],
      },
    ],
  };

  return {
    titleTag,
    metaDescription,
    h1,
    answerFirstSnippet,
    howToSteps,
    faqs,
    features,
    relatedTools,
    jsonLdGraph,
  };
}

export function syncHeadMetadata(options: {
  title: string;
  description: string;
  locale: LocaleCode;
  robots?: string;
  jsonLd?: Record<string, unknown>;
}) {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = options.locale;
  document.title = options.title;

  const setMeta = (selector: string, attr: string, value: string) => {
    const el = document.querySelector(selector);
    if (el) el.setAttribute(attr, value);
  };
  setMeta('meta[name="description"]', 'content', options.description);
  setMeta('meta[property="og:title"]', 'content', options.title);
  setMeta('meta[property="og:description"]', 'content', options.description);
  setMeta('meta[name="twitter:title"]', 'content', options.title);
  setMeta('meta[name="twitter:description"]', 'content', options.description);

  let robotsEl = document.querySelector('meta[name="robots"]');
  if (!robotsEl) {
    robotsEl = document.createElement('meta');
    robotsEl.setAttribute('name', 'robots');
    document.head.appendChild(robotsEl);
  }
  robotsEl.setAttribute('content', options.robots || 'index,follow');

  let ldEl = document.getElementById('omniforge-dynamic-ld');
  if (options.jsonLd) {
    if (!ldEl) {
      ldEl = document.createElement('script');
      ldEl.id = 'omniforge-dynamic-ld';
      ldEl.setAttribute('type', 'application/ld+json');
      document.head.appendChild(ldEl);
    }
    ldEl.textContent = JSON.stringify(options.jsonLd);
  } else if (ldEl) {
    ldEl.remove();
  }
}

export interface ComparisonHubTopic {
  id: string;
  title: string;
  summary: string;
  recommendedSlug: string;
  rows: { approach: string; privacy: string; offline: string; cost: string; verdict: string }[];
}

export const COMPARISON_HUBS: ComparisonHubTopic[] = [
  {
    id: 'compress-pdf-offline',
    title: 'Fastest way to compress PDFs without uploading',
    summary:
      'Uploading contracts, tax forms, or medical records to cloud PDF sites exposes sensitive data. Local browser stream compression eliminates upload latency and keeps files on-device.',
    recommendedSlug: 'compress-pdf',
    rows: [
      { approach: 'OmniForge Compress PDF', privacy: '100% on-device', offline: 'Yes (PWA)', cost: 'Free, no limits', verdict: 'Best for instant private workflows' },
      { approach: 'Desktop PDF Suite', privacy: 'Local disk', offline: 'Yes', cost: '$15–$25/mo', verdict: 'Strongest for 500MB+ print prepress' },
      { approach: 'Cloud Upload PDF Sites', privacy: 'Server upload required', offline: 'No', cost: 'Freemium / daily caps', verdict: 'Avoid for confidential documents' },
    ],
  },
  {
    id: 'merge-vs-split-pdf',
    title: 'Merge PDFs vs Split & Organize Pages: When to use which',
    summary:
      'Merging combines multiple PDFs into one packet, while Split and Page Organizer extract or reorder subsets. Chaining them in OmniForge avoids saving intermediate files.',
    recommendedSlug: 'merge-pdf',
    rows: [
      { approach: 'Merge PDFs + Handoff', privacy: '100% on-device', offline: 'Yes', cost: 'Free', verdict: 'Combine decks, then watermark or compress directly' },
      { approach: 'Split / Extract Pages', privacy: '100% on-device', offline: 'Yes', cost: 'Free', verdict: 'Pull pages 2-4, 9 or split every page to ZIP' },
      { approach: 'Workflow Builder Template', privacy: '100% on-device', offline: 'Yes', cost: 'Free', verdict: 'Automate recurring monthly packet assembly' },
    ],
  },
  {
    id: 'local-ai-vs-cloud-ai',
    title: 'On-device AI Background Removal & OCR vs Cloud APIs',
    summary:
      'Running segmentation, upscaling, and OCR directly in browser memory removes API wait queues and keeps raw photos and scans private.',
    recommendedSlug: 'ai-remove-background',
    rows: [
      { approach: 'OmniForge On-Device AI', privacy: 'Zero uploads', offline: 'Yes after cache', cost: 'Free, unlimited', verdict: 'Private product cutouts, OCR, and transcription' },
      { approach: 'Cloud AI SaaS', privacy: 'Uploads raw media', offline: 'No', cost: 'Credits / watermark', verdict: 'Slightly sharper on extreme 8K scenes' },
    ],
  },
];

export const CHANGELOG_ENTRIES = [
  {
    version: '1.0.0',
    date: '2026-12-04',
    title: 'OmniForge Launch: 13 Mega-Studios, Universal Workflow Engine & Aurora Lab UI',
    highlights: [
      'Merged 700+ local-first browser tools across 13 studios with zero server processing.',
      'Launched Universal Workflow Engine with React Flow canvas, 12 shipped templates, conditionals, JSON export, and ?wf= permalinks.',
      'Added Tool-to-Tool Pipeline Handoff ("Send to…") with undoable pipeline trail chips.',
      'Shipped AI Copilot natural-language goal-to-workflow planner and on-device media tools.',
      'Enabled full SEO/AEO/GEO JSON-LD stack (SoftwareApplication, FAQPage, HowTo, BreadcrumbList), llms.txt, and 6-language UI.',
    ],
  },
];
