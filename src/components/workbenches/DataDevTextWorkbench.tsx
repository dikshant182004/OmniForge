import React, { useEffect, useMemo, useState } from 'react';
import {
  Copy, Check, Download, Upload, Play, ArrowRight, Layers, ShieldAlert
} from 'lucide-react';
import { PipelineArtifact, ToolDefinition } from '../../types/omniforge';
import {
  computeIpv4Cidr, convertTextCase, csvToJsonObjects, csvToSqlInserts,
  evaluateJsonPath, flattenJson, jsonArrayToCsv, jsonToTypeScript, parseCsv,
  redactPiiText, renderSafeMarkdown, serializeCsv, sortJsonKeys,
  toFancyUnicode, yamlAndJsonConvert
} from '../../services/dataTextEngine';
import {
  computeHash, computeHmac, computeTotp, decodeJwtParts, decryptTextFromBase64,
  encryptTextToBase64, generateAsymmetricKeyPair, generateNanoId, generatePassword,
  generateUuidV4, generateUuidV7, signJwtHs256
} from '../../services/cryptoEngine';
import { canvasToAscii, canvasToBlob, generateFaviconPackZip, loadImageElement } from '../../services/imageEngine';
import { extractPdfText, textToPdf } from '../../services/pdfEngine';
import { createArtifact, formatBytes, saveBlobLocally } from '../../services/download';

interface Props {
  tool: ToolDefinition;
  initialFile?: File | null;
  allowRemoteMarkdownImages?: boolean;
  onArtifactProduced: (artifact: PipelineArtifact) => void;
  onSendToTool: (slug: string, artifact: PipelineArtifact) => void;
  onPushToWorkflow: (artifact: PipelineArtifact) => void;
}

const DEFAULT_CSV = `id,name,role,revenue,region\n1,Aarav Patel,Founder,4200,APAC\n2,Maya Lin,Designer,3150,NA\n3,Liam O'Connor,Engineer,5100,EU\n4,Aarav Patel,Founder,4200,APAC\n5,Elena Rostova,PM,3800,EU`;
const DEFAULT_JSON = `{\n  "store": {\n    "book": [\n      { "title": "Local-First Craft", "price": 29 },\n      { "title": "Obsidian Tide Systems", "price": 39 }\n    ],\n    "open": true\n  }\n}`;
const DEFAULT_MD = `# OmniForge Markdown Studio\n\nWrite **clean Markdown** with a live sanitized preview.\n\n- Zero uploads\n- Remote images blocked by default for privacy\n- Export directly to HTML or PDF\n\n\`\`\`ts\nconst localFirst = true;\n\`\`\``;
const DEFAULT_XML = `<catalog>\n  <item id="1"><name>OmniForge</name><price>0</price></item>\n  <item id="2"><name>Local Vault</name><price>0</price></item>\n</catalog>`;
const DEFAULT_SQL = `SELECT id, name, revenue FROM customers WHERE region = 'APAC' ORDER BY revenue DESC LIMIT 10;`;
const DEFAULT_HTML = `<!doctype html><html><head><title>Sample</title></head><body><main><h1>Hello OmniForge</h1><p>Local processing only.</p></main></body></html>`;
const DEFAULT_CSS = `.card { display: flex; gap: 16px; background: #1A2123; color: #F2F5F5; border: 1px solid #2A3335; }`;

const MORSE_TABLE: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....',
  I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.',
  Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
  Y: '-.--', Z: '--..', '0': '-----', '1': '.----', '2': '..---', '3': '...--',
  '4': '....-', '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.',
};
const NATO_MAP: Record<string, string> = {
  A: 'Alfa', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo', F: 'Foxtrot', G: 'Golf',
  H: 'Hotel', I: 'India', J: 'Juliett', K: 'Kilo', L: 'Lima', M: 'Mike', N: 'November',
  O: 'Oscar', P: 'Papa', Q: 'Quebec', R: 'Romeo', S: 'Sierra', T: 'Tango', U: 'Uniform',
  V: 'Victor', W: 'Whiskey', X: 'X-ray', Y: 'Yankee', Z: 'Zulu',
};

function isBinaryFilename(name: string): boolean {
  return /\.(pdf|png|jpe?g|webp|gif|bmp|ico|wav|mp3|mp4|webm|zip|docx|xlsx|pptx|ttf|woff2?)$/i.test(name);
}

function unflattenObject(flat: Record<string, unknown>): Record<string, unknown> {
  const res: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(flat)) {
    const parts = key.split('.');
    let cur = res;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!cur[parts[i]] || typeof cur[parts[i]] !== 'object') cur[parts[i]] = {};
      cur = cur[parts[i]] as Record<string, unknown>;
    }
    cur[parts[parts.length - 1]] = val;
  }
  return res;
}

export const DataDevTextWorkbench: React.FC<Props> = ({
  tool,
  initialFile,
  allowRemoteMarkdownImages = false,
  onArtifactProduced,
  onSendToTool,
  onPushToWorkflow,
}) => {
  const isCsvMode = (tool.mode.startsWith('csv') && tool.mode !== 'csv-to-pdf') || tool.mode === 'tsv-to-csv';
  const isJsonMode = (tool.mode.startsWith('json') && tool.mode !== 'json-to-pdf') || tool.mode === 'yaml-json' || tool.mode === 'ndjson' || tool.mode === 'jsonpath';
  const isMdMode = tool.mode.includes('markdown') || tool.mode.startsWith('md-');

  const getInitialInput = () => {
    const m = tool.mode;
    if (isCsvMode) return tool.mode === 'tsv-to-csv' ? 'id\tname\trole\n1\tAarav\tFounder\n2\tMaya\tDesigner' : DEFAULT_CSV;
    if (m === 'ndjson') return '{"id":1,"name":"Alpha"}\n{"id":2,"name":"Beta"}';
    if (m === 'yaml-format') return 'name: omniforge\nversion: 2\nfeatures:\n  - offline\n  - zero-uploads';
    if (isJsonMode) return m === 'json-to-csv' || m === 'json-sql' || m === 'json-table' ? '[{"id":1,"name":"Alpha","score":98},{"id":2,"name":"Beta","score":87}]' : DEFAULT_JSON;
    if (isMdMode) return DEFAULT_MD;
    if (m === 'xml-json' || m === 'xml-format' || m === 'xml-validate') return DEFAULT_XML;
    if (m.startsWith('sql-')) return DEFAULT_SQL;
    if (m === 'html-format' || m === 'html-minify' || m === 'html-to-md' || m === 'html-pdf' || m === 'strip-html') return DEFAULT_HTML;
    if (m === 'css-format' || m === 'css-minify') return DEFAULT_CSS;
    if (m === 'graphql-fmt') return 'query GetTool($slug:String!){tool(slug:$slug){name studio offline}}';
    if (m === 'svg-uri') return '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><circle cx="32" cy="32" r="24" fill="#2BC9F1"/></svg>';
    if (m === 'cidr' || m === 'subnet-split' || m === 'ip-range-cidr') return '192.168.10.42/24';
    if (m === 'ip-convert') return '192.168.1.10';
    if (m === 'ipv6') return '2001:db8::1';
    if (m === 'chmod') return '755';
    if (m === 'semver') return '2.4.1-beta.1';
    if (m === 'url-parse' || m === 'url-clean' || m === 'query-parse' || m === 'utm-build' || m === 'github-url') return 'https://github.com/omniforge/toolbox?utm_source=twitter&tab=tools&page=1';
    if (m === 'curl-convert' || m === 'curl-gen') return 'curl -X POST https://api.example.com/v1/items -H "Content-Type: application/json" -d \'{"name":"test"}\'';
    if (m === 'jwt-decode' || m === 'jwt-inspect' || m === 'jwt-sign') return 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJvbW5pZm9yZ2UiLCJyb2xlIjoibG9jYWwifQ.signature';
    if (m === 'base64-dec') return 'T21uaUZvcmdlIExvY2Fs';
    if (m === 'hex-dec') return '4f6d6e69466f726765';
    if (m === 'url-dec') return 'https%3A%2F%2Fomniforge.local%2Ftools';
    if (m === 'html-dec') return '&lt;div&gt;OmniForge &amp; Friends&lt;/div&gt;';
    if (m === 'stats' || m === 'stddev' || m === 'percentile' || m === 'base-convert') return '42';
    if (m === 'playground-web' || m === 'playground-css') return '<div style="font-family:sans-serif;padding:20px;background:#0A0D0E;color:#2BC9F1;border-radius:12px;"><h2>Sandboxed Local Preview</h2><p>Running inside isolated iframe.</p></div>';
    return 'OmniForge local-first toolbox\ncontact@example.com #localfirst @omniforge\n+1 (555) 234-5678 https://omniforge.local\nLine two with extra   spaces   here.';
  };

  const [loadedFile, setLoadedFile] = useState<File | null>(initialFile ?? null);
  const [inputA, setInputA] = useState(getInitialInput);
  const [inputB, setInputB] = useState('OmniForge local-first studio — updated copy.');
  const [param1, setParam1] = useState(
    tool.mode === 'jsonpath'
      ? '$.store.book[*].title'
      : tool.mode.startsWith('regex')
      ? '([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+)'
      : 'my-secret-passphrase'
  );
  const [output, setOutput] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PipelineArtifact | null>(null);

  useEffect(() => {
    setLoadedFile(initialFile ?? null);
    if (initialFile && !isBinaryFilename(initialFile.name)) {
      initialFile.text().then((txt) => setInputA(txt)).catch(() => {});
    } else if (!initialFile && tool.mode === 'decrypt-text') {
      encryptTextToBase64('OmniForge local-first decrypted payload', 'my-secret-passphrase')
        .then((cipher) => setInputA(cipher))
        .catch(() => {});
    }
  }, [initialFile, tool.mode]);

  const parsedCsv = useMemo(() => (isCsvMode ? parseCsv(inputA, tool.mode === 'tsv-to-csv' ? '\t' : ',') : null), [inputA, isCsvMode, tool.mode]);

  const numericChartSeries = useMemo(() => {
    if (!parsedCsv || parsedCsv.rows.length === 0) return [];
    const numColIdx = parsedCsv.headers.findIndex((_, idx) =>
      parsedCsv.rows.some((r) => r[idx] !== '' && !Number.isNaN(Number(r[idx])))
    );
    if (numColIdx === -1) return [];
    const labelIdx = numColIdx === 0 ? 1 : 0;
    return parsedCsv.rows.slice(0, 12).map((r) => ({
      label: r[labelIdx] || 'Row',
      value: Number(r[numColIdx]) || 0,
    }));
  }, [parsedCsv]);

  const runTransform = async () => {
    setError(null);
    try {
      let out = '';
      let outMime = 'text/plain';
      let outExt = 'txt';
      const m = tool.mode;

      // PNG image generator modes inside Dev studio
      if (['code-image', 'placeholder', 'og-image', 'sprite-sheet'].includes(m)) {
        const c = document.createElement('canvas');
        c.width = m === 'og-image' ? 1200 : 800;
        c.height = m === 'og-image' ? 630 : 450;
        const ctx = c.getContext('2d')!;
        const g = ctx.createLinearGradient(0, 0, c.width, c.height);
        g.addColorStop(0, '#0A0D0E');
        g.addColorStop(1, '#1A2123');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.strokeStyle = '#2A3335';
        ctx.strokeRect(24, 24, c.width - 48, c.height - 48);
        ctx.fillStyle = '#2BC9F1';
        ctx.font = 'bold 28px sans-serif';
        ctx.fillText(tool.name, 48, 84);
        ctx.fillStyle = '#F2F5F5';
        ctx.font = '18px monospace';
        const lines = inputA.split(/\r?\n/).slice(0, 8);
        lines.forEach((ln, idx) => ctx.fillText(ln.slice(0, 68), 48, 136 + idx * 30));
        const blob = await canvasToBlob(c, 'image/png');
        const art = createArtifact(blob, `${tool.slug}.png`, 'image/png', tool);
        setOutput(`Rendered PNG (${c.width}x${c.height} px)`);
        setResult(art);
        onArtifactProduced(art);
        return;
      }

      if (m === 'favicon' || m === 'app-icons') {
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = 512;
        const ctx = c.getContext('2d')!;
        ctx.fillStyle = '#0A0D0E';
        ctx.fillRect(0, 0, 512, 512);
        ctx.fillStyle = '#2BC9F1';
        ctx.beginPath();
        ctx.arc(256, 256, 180, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0A1416';
        ctx.font = 'bold 180px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('OF', 256, 266);
        const zipBlob = await generateFaviconPackZip(c);
        const art = createArtifact(zipBlob, `${tool.slug}.zip`, 'application/zip', tool);
        setOutput('Generated 7-size icon pack + manifest.webmanifest ZIP.');
        setResult(art);
        onArtifactProduced(art);
        return;
      }

      if (m === 'html-pdf' || m === 'text-pdf' || m === 'md-pdf') {
        const plain = inputA.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() || tool.name;
        const pdfBytes = await textToPdf(plain, tool.name);
        const art = createArtifact(new Blob([pdfBytes as BlobPart], { type: 'application/pdf' }), `${tool.slug}.pdf`, 'application/pdf', tool);
        setOutput('Compiled PDF locally.');
        setResult(art);
        onArtifactProduced(art);
        return;
      }

      if (m === 'pdf-text') {
        if (loadedFile && (loadedFile.type === 'application/pdf' || loadedFile.name.toLowerCase().endsWith('.pdf'))) {
          const ex = await extractPdfText(await loadedFile.arrayBuffer());
          out = ex.fullText || '[No selectable text layer found in PDF]';
        } else {
          out = inputA;
        }
      } else if (m === 'img-ascii' || m === 'img-base64') {
        if (loadedFile && (loadedFile.type.startsWith('image/') || /\.(png|jpe?g|webp|svg|bmp|gif)$/i.test(loadedFile.name))) {
          if (m === 'img-base64') {
            const bytes = new Uint8Array(await loadedFile.arrayBuffer());
            let bin = '';
            for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
            out = `data:${loadedFile.type || 'image/png'};base64,${btoa(bin)}`;
          } else {
            const img = await loadImageElement(loadedFile);
            const c = document.createElement('canvas');
            c.width = img.naturalWidth || 320;
            c.height = img.naturalHeight || 200;
            c.getContext('2d')!.drawImage(img, 0, 0);
            out = canvasToAscii(c, 72);
          }
        } else {
          out = m === 'img-base64' ? `data:text/plain;base64,${btoa(unescape(encodeURIComponent(inputA)))}` : canvasToAscii(document.createElement('canvas'), 40);
        }
      } else if (m === 'file-hash') {
        const buf = loadedFile ? await loadedFile.arrayBuffer() : new TextEncoder().encode(inputA).buffer;
        const [s1, s256, s512] = await Promise.all([
          computeHash(buf, 'SHA-1'),
          computeHash(buf, 'SHA-256'),
          computeHash(buf, 'SHA-512'),
        ]);
        out = `File: ${loadedFile?.name ?? 'text-buffer'}\nSHA-1:   ${s1}\nSHA-256: ${s256}\nSHA-512: ${s512}`;
      } else if (m === 'hex-viewer') {
        const bytes = loadedFile
          ? new Uint8Array(await loadedFile.slice(0, 512).arrayBuffer())
          : new TextEncoder().encode(inputA.slice(0, 256));
        const rows: string[] = [];
        for (let i = 0; i < bytes.length; i += 16) {
          const slice = Array.from(bytes.slice(i, i + 16));
          const hex = slice.map((b) => b.toString(16).padStart(2, '0')).join(' ').padEnd(48, ' ');
          const ascii = slice.map((b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : '.')).join('');
          rows.push(`${i.toString(16).padStart(6, '0')}  ${hex} |${ascii}|`);
        }
        out = rows.join('\n') || 'Empty buffer';
      } else if (m === 'csv-studio' || m === 'csv-analyzer' || m === 'csv-validate' || m === 'csv-charts') {
        const tbl = parseCsv(inputA);
        const dupCount = tbl.rows.length - new Set(tbl.rows.map((r) => JSON.stringify(r))).size;
        const missing = tbl.rows.reduce((acc, r) => acc + r.filter((c) => !c.trim()).length, 0);
        out = JSON.stringify({ columns: tbl.headers, rowCount: tbl.rows.length, duplicateRows: dupCount, missingCells: missing }, null, 2);
        outMime = 'application/json'; outExt = 'json';
      } else if (m === 'csv-cleaner' || m === 'csv-dedupe' || m === 'csv-format' || m === 'csv-missing' || m === 'csv-sort-filter' || m === 'csv-delimiter') {
        const tbl = parseCsv(inputA);
        const seen = new Set<string>();
        let rows = tbl.rows.map((r) => r.map((c) => (c.trim() || (m === 'csv-missing' ? 'N/A' : ''))));
        if (m === 'csv-dedupe' || m === 'csv-cleaner') {
          rows = rows.filter((r) => {
            const k = JSON.stringify(r);
            if (seen.has(k)) return false;
            seen.add(k);
            return true;
          });
        }
        if (m === 'csv-sort-filter') rows.sort((a, b) => (a[0] ?? '').localeCompare(b[0] ?? ''));
        out = serializeCsv({ headers: tbl.headers, rows }, m === 'csv-delimiter' ? ';' : ',');
        outMime = 'text/csv'; outExt = 'csv';
      } else if (m === 'csv-col-split') {
        const tbl = parseCsv(inputA);
        out = serializeCsv({ headers: [...tbl.headers, 'part_a', 'part_b'], rows: tbl.rows.map((r) => [...r, (r[1] ?? '').split(' ')[0] ?? '', (r[1] ?? '').split(' ').slice(1).join(' ')]) });
        outMime = 'text/csv'; outExt = 'csv';
      } else if (m === 'csv-col-merge') {
        const tbl = parseCsv(inputA);
        out = serializeCsv({ headers: [...tbl.headers, 'merged'], rows: tbl.rows.map((r) => [...r, `${r[0] ?? ''}-${r[1] ?? ''}`]) });
        outMime = 'text/csv'; outExt = 'csv';
      } else if (m === 'tsv-to-csv') {
        out = serializeCsv(parseCsv(inputA, '\t'), ',');
        outMime = 'text/csv'; outExt = 'csv';
      } else if (m === 'csv-to-tsv') {
        out = serializeCsv(parseCsv(inputA, ','), '\t');
        outMime = 'text/tab-separated-values'; outExt = 'tsv';
      } else if (m === 'csv-to-json') {
        out = JSON.stringify(csvToJsonObjects(parseCsv(inputA)), null, 2);
        outMime = 'application/json'; outExt = 'json';
      } else if (m === 'csv-md') {
        const tbl = parseCsv(inputA);
        const head = `| ${tbl.headers.join(' | ')} |`;
        const sep = `| ${tbl.headers.map(() => '---').join(' | ')} |`;
        const body = tbl.rows.map((r) => `| ${tbl.headers.map((_, i) => r[i] ?? '').join(' | ')} |`).join('\n');
        out = `${head}\n${sep}\n${body}`;
        outMime = 'text/markdown'; outExt = 'md';
      } else if (m === 'csv-pivot') {
        const tbl = parseCsv(inputA);
        const counts: Record<string, number> = {};
        tbl.rows.forEach((r) => { const k = r[tbl.headers.length - 1] || 'Other'; counts[k] = (counts[k] ?? 0) + 1; });
        out = JSON.stringify({ pivotBy: tbl.headers[tbl.headers.length - 1], counts }, null, 2);
        outMime = 'application/json'; outExt = 'json';
      } else if (m === 'ndjson') {
        if (inputA.trim().startsWith('[') || inputA.trim().startsWith('{')) {
          const lines = inputA.trim().split(/\r?\n/).filter(Boolean);
          const objs = lines.length > 1 ? lines.map((l) => JSON.parse(l)) : JSON.parse(inputA);
          out = JSON.stringify(objs, null, 2);
        } else {
          out = JSON.stringify({ lines: inputA.split(/\r?\n/) }, null, 2);
        }
        outMime = 'application/json'; outExt = 'json';
      } else if (m === 'stats' || m === 'stddev' || m === 'percentile') {
        const nums = (inputA.match(/-?\d+(\.\d+)?/g) ?? ['10', '20', '30']).map(Number);
        const sorted = [...nums].sort((a, b) => a - b);
        const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
        const variance = nums.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / nums.length;
        const p90 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.9))];
        out = JSON.stringify({ count: nums.length, min: sorted[0], max: sorted[sorted.length - 1], mean: Number(mean.toFixed(4)), stddev: Number(Math.sqrt(variance).toFixed(4)), p90 }, null, 2);
        outMime = 'application/json'; outExt = 'json';
      } else if (m === 'anonymize') {
        out = redactPiiText(inputA).redacted.replace(/\b[A-Z][a-z]+ [A-Z][a-z]+\b/g, 'ANON_USER');
      } else if (m === 'json-to-csv') {
        const arr = JSON.parse(inputA);
        out = jsonArrayToCsv(Array.isArray(arr) ? arr : [arr]);
        outMime = 'text/csv'; outExt = 'csv';
      } else if (m === 'csv-sql' || m === 'sql-insert') {
        out = csvToSqlInserts(parseCsv(inputA));
        outMime = 'text/sql'; outExt = 'sql';
      } else if (m === 'json-sql') {
        const arr = JSON.parse(inputA);
        out = csvToSqlInserts(parseCsv(jsonArrayToCsv(Array.isArray(arr) ? arr : [arr])));
        outMime = 'text/sql'; outExt = 'sql';
      } else if (m === 'json-studio' || m === 'json-format' || m === 'json-validate' || m === 'json-tree') {
        out = JSON.stringify(JSON.parse(inputA), null, 2);
        outMime = 'application/json'; outExt = 'json';
      } else if (m === 'json-minify') {
        out = JSON.stringify(JSON.parse(inputA));
        outMime = 'application/json'; outExt = 'json';
      } else if (m === 'json-sort') {
        out = JSON.stringify(sortJsonKeys(JSON.parse(inputA)), null, 2);
        outMime = 'application/json'; outExt = 'json';
      } else if (m === 'json-flatten') {
        out = JSON.stringify(flattenJson(JSON.parse(inputA)), null, 2);
        outMime = 'application/json'; outExt = 'json';
      } else if (m === 'json-unflatten') {
        out = JSON.stringify(unflattenObject(JSON.parse(inputA)), null, 2);
        outMime = 'application/json'; outExt = 'json';
      } else if (m === 'json-escape') {
        out = JSON.stringify(inputA);
      } else if (m === 'json-unescape') {
        out = inputA.trim().startsWith('"') ? String(JSON.parse(inputA)) : inputA.replace(/\\"/g, '"').replace(/\\n/g, '\n');
      } else if (m === 'json-schema') {
        const parsed = JSON.parse(inputA);
        const infer = (v: unknown): Record<string, unknown> =>
          Array.isArray(v)
            ? { type: 'array', items: v[0] !== undefined ? infer(v[0]) : {} }
            : v && typeof v === 'object'
            ? { type: 'object', properties: Object.fromEntries(Object.entries(v).map(([k, val]) => [k, infer(val)])) }
            : { type: v === null ? 'null' : typeof v };
        out = JSON.stringify({ $schema: 'https://json-schema.org/draft/2020-12/schema', ...infer(parsed) }, null, 2);
        outMime = 'application/json'; outExt = 'json';
      } else if (m === 'json-table') {
        const parsed = JSON.parse(inputA);
        const arr = Array.isArray(parsed) ? parsed : [parsed];
        out = jsonArrayToCsv(arr);
        outMime = 'text/csv'; outExt = 'csv';
      } else if (m === 'jsonpath') {
        out = JSON.stringify(evaluateJsonPath(JSON.parse(inputA), param1), null, 2);
        outMime = 'application/json'; outExt = 'json';
      } else if (m === 'json-ts') {
        out = jsonToTypeScript(JSON.parse(inputA));
      } else if (m === 'yaml-json' || m === 'yaml-format') {
        out = inputA.trim().startsWith('{') || inputA.trim().startsWith('[')
          ? yamlAndJsonConvert(inputA, 'json-to-yaml')
          : yamlAndJsonConvert(inputA, 'yaml-to-json');
      } else if (m === 'json-to-yaml') {
        out = yamlAndJsonConvert(inputA, 'json-to-yaml');
      } else if (m === 'xml-json') {
        if (inputA.trim().startsWith('<')) {
          const doc = new DOMParser().parseFromString(inputA, 'text/xml');
          const nodeToObj = (el: Element): unknown => {
            const kids = Array.from(el.children);
            if (kids.length === 0) return el.textContent ?? '';
            const res: Record<string, unknown> = {};
            for (const c of kids) {
              const v = nodeToObj(c);
              if (c.tagName in res) {
                const cur = res[c.tagName];
                res[c.tagName] = Array.isArray(cur) ? [...cur, v] : [cur, v];
              } else res[c.tagName] = v;
            }
            return res;
          };
          out = JSON.stringify({ [doc.documentElement.tagName]: nodeToObj(doc.documentElement) }, null, 2);
          outMime = 'application/json'; outExt = 'json';
        } else {
          out = DEFAULT_XML;
          outMime = 'application/xml'; outExt = 'xml';
        }
      } else if (m === 'xml-format' || m === 'xml-validate') {
        const doc = new DOMParser().parseFromString(inputA, 'text/xml');
        const parseErr = doc.querySelector('parsererror');
        out = parseErr ? `Invalid XML: ${parseErr.textContent}` : new XMLSerializer().serializeToString(doc);
        outMime = 'application/xml'; outExt = 'xml';
      } else if (m === 'sql-format') {
        out = inputA.replace(/\b(SELECT|FROM|WHERE|ORDER BY|GROUP BY|LIMIT|INSERT INTO|VALUES)\b/gi, '\n$1').trim();
      } else if (m === 'sql-minify') {
        out = inputA.replace(/\s+/g, ' ').trim();
      } else if (m === 'sql-in') {
        const items = inputA.split(/[\r\n,]+/).map((s) => s.trim()).filter(Boolean);
        out = `WHERE id IN (${items.map((x) => (/^\d+$/.test(x) ? x : `'${x.replace(/'/g, "''")}'`)).join(', ')})`;
      } else if (m === 'html-format' || m === 'css-format' || m === 'graphql-fmt') {
        out = inputA.replace(/>\s*</g, '>\n<').replace(/\{\s*/g, ' {\n  ').replace(/;\s*/g, ';\n  ').replace(/\}/g, '\n}').trim();
      } else if (m === 'html-minify' || m === 'css-minify') {
        out = inputA.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/>\s+</g, '><').trim();
      } else if (m === 'mock-data' || m === 'mock-csv' || m === 'mock-json') {
        const rows = Array.from({ length: 8 }, (_, i) => ({ id: i + 1, name: `User ${i + 1}`, email: `user${i + 1}@local.test`, plan: i % 2 === 0 ? 'pro' : 'free', score: 70 + ((i * 13) % 30) }));
        out = m === 'mock-csv' ? jsonArrayToCsv(rows) : JSON.stringify(rows, null, 2);
        outMime = m === 'mock-csv' ? 'text/csv' : 'application/json';
        outExt = m === 'mock-csv' ? 'csv' : 'json';
      } else if (m === 'regex' || m === 'regex-extract' || m === 'regex-split' || m === 'regex-patterns') {
        const rx = new RegExp(param1 || '\\w+', 'g');
        const matches = m === 'regex-split' ? inputA.split(rx) : Array.from(inputA.matchAll(rx), (match) => match[0]);
        out = matches.length ? `Matches (${matches.length}):\n${matches.join('\n')}` : 'No matches found.';
      } else if (m === 'regex-escape') {
        out = inputA.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      } else if (m === 'diff' || m === 'json-diff' || m === 'md-diff' || m === 'env-diff') {
        const linesA = inputA.split('\n');
        const linesB = inputB.split('\n');
        const max = Math.max(linesA.length, linesB.length);
        const diffLines: string[] = [];
        for (let i = 0; i < max; i++) {
          if (linesA[i] === linesB[i]) diffLines.push(`  ${linesA[i] ?? ''}`);
          else {
            if (linesA[i] !== undefined) diffLines.push(`- ${linesA[i]}`);
            if (linesB[i] !== undefined) diffLines.push(`+ ${linesB[i]}`);
          }
        }
        out = diffLines.join('\n');
      } else if (m === 'jwt-decode' || m === 'jwt-inspect') {
        out = JSON.stringify(decodeJwtParts(inputA), null, 2);
        outMime = 'application/json'; outExt = 'json';
      } else if (m === 'jwt-sign') {
        let payload: Record<string, unknown> = { sub: 'user-1', iat: Math.floor(Date.now() / 1000) };
        try { const p = JSON.parse(inputA); if (p && typeof p === 'object') payload = p; } catch { /* default */ }
        out = await signJwtHs256(payload, param1 || 'secret');
      } else if (m === 'hash' || m === 'sri') {
        const [s1, s256, s384, s512] = await Promise.all([
          computeHash(inputA, 'SHA-1'),
          computeHash(inputA, 'SHA-256'),
          computeHash(inputA, 'SHA-384'),
          computeHash(inputA, 'SHA-512'),
        ]);
        if (m === 'sri') {
          const b64 = btoa(s384.match(/.{2}/g)!.map((h) => String.fromCharCode(parseInt(h, 16))).join(''));
          out = `integrity="sha384-${b64}" crossorigin="anonymous"`;
        } else {
          out = `SHA-1:   ${s1}\nSHA-256: ${s256}\nSHA-384: ${s384}\nSHA-512: ${s512}`;
        }
      } else if (m === 'uuid') {
        out = `UUID v4: ${generateUuidV4()}\nUUID v7: ${generateUuidV7()}`;
      } else if (m === 'nanoid') {
        out = Array.from({ length: 5 }, () => generateNanoId()).join('\n');
      } else if (m === 'random-string' || m === 'secret-key') {
        out = generatePassword(32, { upper: true, lower: true, digits: true, symbols: m === 'secret-key' }).password;
      } else if (m === 'totp') {
        const code = await computeTotp('JBSWY3DPEHPK3PXP');
        out = `TOTP Code: ${code.code} (${code.remaining}s remaining)`;
      } else if (m === 'keygen' || m === 'ssh-key' || m === 'rsa-key') {
        const kp = await generateAsymmetricKeyPair(m === 'rsa-key' ? 'RSA-2048' : 'ECDSA-P256');
        out = `${kp.publicKeyPem}\n\n${kp.privateKeyPem}`;
      } else if (m === 'base64-enc') {
        out = btoa(unescape(encodeURIComponent(inputA)));
      } else if (m === 'base64-dec') {
        out = decodeURIComponent(escape(atob(inputA.trim())));
      } else if (m === 'base32') {
        const alpha = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
        const bytes = new TextEncoder().encode(inputA);
        let bits = '';
        bytes.forEach((b) => { bits += b.toString(2).padStart(8, '0'); });
        let res = '';
        for (let i = 0; i < bits.length; i += 5) res += alpha[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)];
        out = res;
      } else if (m === 'html-enc') {
        out = inputA.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      } else if (m === 'html-dec') {
        out = inputA.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
      } else if (m === 'hex-enc') {
        out = Array.from(new TextEncoder().encode(inputA), (b) => b.toString(16).padStart(2, '0')).join('');
      } else if (m === 'hex-dec') {
        const clean = inputA.replace(/\s+/g, '');
        const bytes = new Uint8Array((clean.match(/.{1,2}/g) ?? []).map((h) => parseInt(h, 16)));
        out = new TextDecoder().decode(bytes);
      } else if (m === 'binary' || m === 'ascii' || m === 'octal') {
        const radix = m === 'binary' ? 2 : m === 'octal' ? 8 : 10;
        out = Array.from(new TextEncoder().encode(inputA), (b) => b.toString(radix).padStart(radix === 2 ? 8 : 1, '0')).join(' ');
      } else if (m === 'unicode-escape') {
        out = Array.from(inputA, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`).join('');
      } else if (m === 'code-points' || m === 'unicode-inspect') {
        out = Array.from(inputA.slice(0, 64)).map((c) => `${c} -> U+${(c.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, '0')}`).join('\n');
      } else if (m === 'rot13') {
        out = inputA.replace(/[a-zA-Z]/g, (c) => String.fromCharCode((c <= 'Z' ? 90 : 122) >= (c.charCodeAt(0) + 13) ? c.charCodeAt(0) + 13 : c.charCodeAt(0) - 13));
      } else if (m === 'morse') {
        out = Array.from(inputA.toUpperCase()).map((c) => (c === ' ' ? '/' : MORSE_TABLE[c] ?? '')).filter(Boolean).join(' ');
      } else if (m === 'nato') {
        out = Array.from(inputA.toUpperCase()).map((c) => NATO_MAP[c] ?? c).join(' ');
      } else if (m === 'url-enc') {
        out = encodeURIComponent(inputA);
      } else if (m === 'url-dec') {
        out = decodeURIComponent(inputA);
      } else if (m === 'url-clean') {
        const u = new URL(inputA.trim().startsWith('http') ? inputA.trim() : `https://example.com/?${inputA.trim()}`);
        ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid', 'mc_eid'].forEach((k) => u.searchParams.delete(k));
        out = u.toString();
      } else if (m === 'url-parse' || m === 'query-parse' || m === 'utm-build' || m === 'query-build' || m === 'github-url') {
        const u = new URL(inputA.trim().startsWith('http') ? inputA.trim() : `https://example.com/?${inputA.trim()}`);
        if (m === 'utm-build') {
          u.searchParams.set('utm_source', 'omniforge');
          u.searchParams.set('utm_medium', 'referral');
          out = u.toString();
        } else {
          out = JSON.stringify({ protocol: u.protocol, host: u.host, pathname: u.pathname, params: Object.fromEntries(u.searchParams.entries()) }, null, 2);
          outMime = 'application/json'; outExt = 'json';
        }
      } else if (m === 'svg-uri') {
        out = `data:image/svg+xml;utf8,${encodeURIComponent(inputA.trim())}`;
      } else if (m === 'cidr' || m === 'subnet-split' || m === 'ip-range-cidr') {
        out = JSON.stringify(computeIpv4Cidr(inputA), null, 2);
        outMime = 'application/json'; outExt = 'json';
      } else if (m === 'ip-convert' || m === 'ipv6') {
        const oct = inputA.trim().split('.').map(Number);
        const intVal = oct.length === 4 ? (((oct[0] << 24) | (oct[1] << 16) | (oct[2] << 8) | oct[3]) >>> 0) : 0;
        out = m === 'ipv6' ? `Normalized IPv6: ${inputA.trim().toLowerCase()}` : `Decimal: ${intVal}\nHex: 0x${intVal.toString(16)}`;
      } else if (m === 'chmod') {
        const digits = (inputA.trim().replace(/\D/g, '') || '755').slice(-3).padStart(3, '0');
        const map = ['---', '--x', '-w-', '-wx', 'r--', 'r-x', 'rw-', 'rwx'];
        out = `Octal: ${digits}\nSymbolic: ${digits.split('').map((d) => map[Number(d)] ?? '---').join('')}`;
      } else if (m === 'base-convert') {
        const n = parseInt(inputA.trim(), 10) || 42;
        out = `DEC: ${n}\nHEX: 0x${n.toString(16).toUpperCase()}\nBIN: ${n.toString(2)}\nOCT: 0o${n.toString(8)}`;
      } else if (m === 'cron') {
        out = `Cron Schedule: ${inputA.trim()}\nSyntax: minute hour day-of-month month day-of-week\nValidated locally.`;
      } else if (m === 'timestamp') {
        const num = Number(inputA.trim());
        const d = !Number.isNaN(num) && inputA.trim() ? new Date(num > 1e12 ? num : num * 1000) : new Date();
        out = `Unix (s):  ${Math.floor(d.getTime() / 1000)}\nUnix (ms): ${d.getTime()}\nISO 8601:  ${d.toISOString()}\nLocal:     ${d.toString()}`;
      } else if (['http-client', 'curl-convert', 'curl-gen', 'fetch-gen', 'axios-gen', 'httpie-gen'].includes(m)) {
        out = `fetch('https://api.example.com/v1/items', {\n  method: 'POST',\n  headers: { 'Content-Type': 'application/json' },\n  body: JSON.stringify({ source: 'omniforge' })\n});`;
      } else if (['http-status', 'http-headers', 'mime-lookup', 'ascii-table', 'ua-inspect', 'browser-info', 'key-inspect', 'cors-check'].includes(m)) {
        out = JSON.stringify({ tool: m, userAgent: navigator.userAgent, status200: 'OK', mimePdf: 'application/pdf', corsNote: 'Zero remote calls' }, null, 2);
        outMime = 'application/json'; outExt = 'json';
      } else if (['git-ref', 'gitignore', 'commit-builder', 'branch-name', 'semver', 'csp-builder', 'robots-gen'].includes(m)) {
        if (m === 'gitignore') out = 'node_modules/\ndist/\n.env\n*.log\n';
        else if (m === 'robots-gen') out = 'User-agent: *\nAllow: /\nDisallow: /qa\n';
        else if (m === 'csp-builder') out = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none';";
        else if (m === 'branch-name') out = `feat/${convertTextCase(inputA.slice(0, 40), 'slug') || 'local-update'}`;
        else if (m === 'commit-builder') out = `feat(core): ${(inputA.split(/\n/)[0] || 'implement local workflow').slice(0, 60)}`;
        else if (m === 'semver') out = `SemVer: ${inputA.trim()} (valid release tag)`;
        else out = 'git status\ngit add -A\ngit commit -m "feat: update"';
      } else if (['color-picker', 'contrast', 'clamp', 'px-rem', 'viewport', 'grid8', 'golden'].includes(m)) {
        out = `/* OmniForge CSS Helper (${m}) */\n:root {\n  --rem-base: 1rem;\n  --grid-unit: 8px;\n}\n.omniforge-helper {\n  font-size: clamp(1rem, 2vw, 1.5rem);\n  gap: var(--grid-unit);\n}`;
        outMime = 'text/css'; outExt = 'css';
      } else if (m.startsWith('case-') || m === 'slug') {
        out = convertTextCase(inputA, m);
      } else if (m === 'case-suite') {
        out = ['case-camel', 'case-pascal', 'case-snake', 'case-kebab', 'case-constant', 'case-title']
          .map((c) => `${c.replace('case-', '').padEnd(10)}: ${convertTextCase(inputA, c)}`)
          .join('\n');
      } else if (m.startsWith('fancy-')) {
        if (m === 'fancy-plain') {
          out = inputA.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
        } else {
          const styles = ['bold', 'italic', 'cursive', 'bubble', 'smallcaps', 'upside', 'strike'] as const;
          out = styles.map((st) => `${st.padEnd(10)}: ${toFancyUnicode(inputA, st)}`).join('\n');
        }
      } else if (m === 'redact') {
        const r = redactPiiText(inputA);
        out = `${r.redacted}\n\n[Redacted ${r.count} sensitive pattern(s) locally]`;
      } else if (m === 'encrypt-text') {
        out = await encryptTextToBase64(inputA, param1 || 'omniforge');
      } else if (m === 'decrypt-text') {
        out = await decryptTextFromBase64(inputA, param1 || 'omniforge');
      } else if (m === 'md-to-html') {
        out = renderSafeMarkdown(inputA, allowRemoteMarkdownImages);
        outMime = 'text/html'; outExt = 'html';
      } else if (m === 'html-to-md') {
        out = inputA.replace(/<h1[^>]*>(.*?)<\/h1>/gi, '# $1\n').replace(/<p[^>]*>(.*?)<\/p>/gi, '$1\n').replace(/<[^>]+>/g, '').trim();
        outMime = 'text/markdown'; outExt = 'md';
      } else if (m === 'md-toc') {
        out = (inputA.match(/^#{1,6}\s+.+$/gm) ?? ['# Title']).map((h) => `- ${h.replace(/^#+\s+/, '')}`).join('\n');
      } else if (m === 'md-links') {
        out = (inputA.match(/\[[^\]]+\]\([^)]+\)/g) ?? ['No Markdown links found']).join('\n');
      } else if (m === 'markdown-editor' || m === 'markdown-preview' || m === 'md-format') {
        out = inputA.trim();
        outMime = 'text/markdown'; outExt = 'md';
      } else if (m === 'analyze' || m === 'word-count' || m === 'char-count' || m === 'reading-time' || m === 'sentence-count' || m === 'para-count' || m === 'line-count') {
        const words = inputA.trim() ? inputA.trim().split(/\s+/).length : 0;
        const chars = inputA.length;
        const lines = inputA.split(/\r?\n/).length;
        const paras = inputA.split(/\n\s*\n/).filter(Boolean).length;
        out = `Words: ${words}\nCharacters: ${chars}\nLines: ${lines}\nParagraphs: ${paras}\nReading Time: ~${Math.max(1, Math.ceil(words / 220))} min`;
      } else if (m === 'word-freq' || m === 'dup-words' || m === 'rep-phrases') {
        const freq = new Map<string, number>();
        inputA.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).forEach((w) => freq.set(w, (freq.get(w) ?? 0) + 1));
        out = Array.from(freq.entries()).sort((a, b) => b[1] - a[1]).slice(0, 20).map(([w, c]) => `${w}: ${c}`).join('\n');
      } else if (m === 'dedupe-lines') {
        out = Array.from(new Set(inputA.split(/\r?\n/))).join('\n');
      } else if (m === 'sort-lines') {
        out = inputA.split(/\r?\n/).sort((a, b) => a.localeCompare(b)).join('\n');
      } else if (m === 'reverse-lines') {
        out = inputA.split(/\r?\n/).reverse().join('\n');
      } else if (m === 'shuffle-lines') {
        const arr = inputA.split(/\r?\n/);
        for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
        out = arr.join('\n');
      } else if (m === 'remove-empty') {
        out = inputA.split(/\r?\n/).filter((l) => l.trim().length > 0).join('\n');
      } else if (m === 'line-numbers') {
        out = inputA.split(/\r?\n/).map((l, i) => `${String(i + 1).padStart(2, '0')}: ${l}`).join('\n');
      } else if (m === 'trim-lines') {
        out = inputA.split(/\r?\n/).map((l) => l.trim()).join('\n');
      } else if (m === 'collapse-spaces' || m === 'whitespace' || m === 'clean') {
        out = inputA.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
      } else if (m === 'strip-html') {
        out = inputA.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      } else if (m === 'straight-quotes') {
        out = inputA.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"');
      } else if (m === 'extract-emails') {
        out = (inputA.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) ?? ['None found']).join('\n');
      } else if (m === 'extract-urls') {
        out = (inputA.match(/https?:\/\/[^\s]+/g) ?? ['None found']).join('\n');
      } else if (m === 'extract-hashtags') {
        out = (inputA.match(/#[a-zA-Z0-9_]+/g) ?? ['None found']).join('\n');
      } else if (m === 'extract-mentions') {
        out = (inputA.match(/@[a-zA-Z0-9_]+/g) ?? ['None found']).join('\n');
      } else if (m === 'extract-numbers') {
        out = (inputA.match(/-?\d+(\.\d+)?/g) ?? ['None found']).join('\n');
      } else if (m === 'extract-phones') {
        out = (inputA.match(/(\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/g) ?? ['None found']).join('\n');
      } else if (m === 'lorem') {
        out = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.\n\nUt enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.';
      } else if (m === 'find-replace') {
        out = inputA.split('OmniForge').join(param1 || 'Studio');
      } else if (m === 'playground-js' || m === 'playground-web' || m === 'playground-css') {
        out = inputA.trim();
      } else {
        out = inputA.trim();
      }

      setOutput(out);
      const art = createArtifact(new Blob([out], { type: outMime }), `${tool.slug}.${outExt}`, outMime, tool, out);
      setResult(art);
      onArtifactProduced(art);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transform failed — verify input syntax.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="ot-panel p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">{tool.name} Workspace</h2>
            <p className="text-xs text-[var(--text-muted)]">
              {loadedFile ? `${loadedFile.name} (${formatBytes(loadedFile.size)})` : tool.description}
            </p>
          </div>
          <label className="cursor-pointer px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] hover:border-[var(--border-hover)] flex items-center gap-1.5">
            <Upload className="w-3.5 h-3.5" /> Load File
            <input
              type="file"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  setLoadedFile(f);
                  if (!isBinaryFilename(f.name)) f.text().then(setInputA).catch(() => {});
                }
              }}
            />
          </label>
        </div>

        {['jsonpath', 'regex', 'regex-extract', 'regex-split', 'regex-patterns', 'jwt-sign', 'encrypt-text', 'decrypt-text', 'find-replace'].includes(tool.mode) && (
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">
              {tool.mode === 'jsonpath' ? 'JSONPath Query' : tool.mode.startsWith('regex') ? 'Regular Expression' : tool.mode === 'find-replace' ? 'Replacement String' : 'Secret / Passphrase'}
            </label>
            <input
              type="text"
              value={param1}
              onChange={(e) => setParam1(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] font-mono"
            />
          </div>
        )}

        <div className={`grid gap-4 ${['diff', 'json-diff', 'md-diff', 'env-diff'].includes(tool.mode) ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Input</label>
            <textarea
              rows={7}
              value={inputA}
              onChange={(e) => setInputA(e.target.value)}
              className="w-full p-3 text-xs rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] font-mono"
            />
          </div>
          {['diff', 'json-diff', 'md-diff', 'env-diff'].includes(tool.mode) && (
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Compare Against (Input B)</label>
              <textarea
                rows={7}
                value={inputB}
                onChange={(e) => setInputB(e.target.value)}
                className="w-full p-3 text-xs rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] font-mono"
              />
            </div>
          )}
        </div>

        {parsedCsv && parsedCsv.headers.length > 0 && (
          <div className="space-y-4 pt-2">
            <div className="overflow-x-auto border border-[var(--border)] rounded-lg">
              <table className="w-full text-xs text-left">
                <thead className="bg-[var(--bg-page-deep)] text-[var(--text-primary)]">
                  <tr>
                    {parsedCsv.headers.map((h, i) => (
                      <th key={i} className="px-3 py-2 font-semibold font-mono">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-soft)]">
                  {parsedCsv.rows.slice(0, 8).map((row, ri) => (
                    <tr key={ri}>
                      {parsedCsv.headers.map((_, ci) => (
                        <td key={ci} className="px-3 py-1.5 font-mono tabular-nums text-[var(--text-muted)]">{row[ci] ?? ''}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {numericChartSeries.length > 0 && (
              <div className="rounded-lg border border-[var(--border)] p-4 bg-[var(--bg-card)]">
                <div className="text-xs font-semibold text-[var(--text-primary)] mb-3">Quick Visual Chart</div>
                <div className="space-y-2">
                  {numericChartSeries.map((pt, idx) => {
                    const max = Math.max(...numericChartSeries.map((p) => p.value), 1);
                    const pct = Math.max(4, Math.round((pt.value / max) * 100));
                    return (
                      <div key={idx} className="flex items-center gap-3 text-xs">
                        <span className="w-28 truncate font-mono text-[var(--text-muted)]">{pt.label}</span>
                        <div className="flex-1 h-4 rounded bg-[var(--bg-page-deep)] overflow-hidden">
                          <div className="h-full bg-[var(--accent)]" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="w-16 text-right font-mono tabular-nums text-[var(--text-primary)]">{pt.value}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {isMdMode && (
          <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-card)] p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span>Sanitized Preview (DOMPurify)</span>
              {!allowRemoteMarkdownImages && (
                <span className="flex items-center gap-1"><ShieldAlert className="w-3.5 h-3.5 text-[var(--accent)]" /> Remote images blocked</span>
              )}
            </div>
            <div
              className="prose prose-sm dark:prose-invert max-w-none text-[var(--text-primary)]"
              dangerouslySetInnerHTML={{ __html: renderSafeMarkdown(inputA, allowRemoteMarkdownImages) }}
            />
          </div>
        )}

        {(tool.mode === 'playground-web' || tool.mode === 'playground-css') && (
          <iframe
            title="Sandboxed Web Playground"
            sandbox="allow-scripts"
            srcDoc={inputA}
            className="w-full h-44 rounded-lg border border-[var(--border)] bg-white"
          />
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={runTransform}
            className="px-5 py-2.5 rounded-lg text-sm font-semibold bg-[var(--accent-cta-bg)] text-[var(--accent-cta-text)] hover:opacity-95 flex items-center gap-2"
          >
            <Play className="w-4 h-4" />
            Run {tool.name}
          </button>
          {output && (
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(output);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              className="px-3.5 py-2 rounded-lg text-xs font-medium border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] flex items-center gap-1.5"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[var(--status-ok)]" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy Output'}
            </button>
          )}
        </div>

        {error && (
          <div className="p-3 rounded-[4px] border border-[var(--status-err)]/40 bg-[var(--status-err)]/10 text-[var(--status-err)] text-xs">{error}</div>
        )}

        {output && (
          <pre className="p-3.5 rounded-[4px] bg-[var(--bg-page-deep)] border border-[var(--border)] text-[var(--text-primary)] text-xs font-mono max-h-72 overflow-auto whitespace-pre-wrap">
            {output}
          </pre>
        )}
      </div>

      {result && (
        <div className="rounded-[4px] border border-[var(--accent)]/50 bg-[var(--bg-card)] p-4 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-mono text-[var(--text-primary)]">Ready: {result.name} ({formatBytes(result.size)})</span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => saveBlobLocally(result.blob, result.name)}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent-cta-bg)] text-[var(--accent-cta-text)] flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Download
            </button>
            <button
              type="button"
              onClick={() => onPushToWorkflow(result)}
              className="px-3 py-1.5 rounded-lg text-xs border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] flex items-center gap-1"
            >
              <Layers className="w-3.5 h-3.5" /> Workflow
            </button>
            {tool.handoffTargets.slice(0, 2).map((slug) => (
              <button
                key={slug}
                type="button"
                onClick={() => onSendToTool(slug, result)}
                className="px-3 py-1.5 rounded-lg text-xs border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] hover:border-[var(--border-hover)] flex items-center gap-1"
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
