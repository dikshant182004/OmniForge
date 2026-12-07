import * as yaml from 'js-yaml';
import { marked } from 'marked';
import DOMPurify from 'dompurify';

export interface CsvTable {
  headers: string[];
  rows: string[][];
}

export function parseCsv(text: string, delimiter = ','): CsvTable {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        row.push(field);
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  if (rows.length === 0) return { headers: [], rows: [] };
  const headers = rows[0].map((h, i) => h.trim() || `col_${i + 1}`);
  return { headers, rows: rows.slice(1) };
}

export function serializeCsv(table: CsvTable, delimiter = ','): string {
  const esc = (v: string) => {
    if (v.includes(delimiter) || v.includes('"') || v.includes('\n')) {
      return `"${v.replace(/"/g, '""')}"`;
    }
    return v;
  };
  return [
    table.headers.map(esc).join(delimiter),
    ...table.rows.map((r) => table.headers.map((_, idx) => esc(r[idx] ?? '')).join(delimiter)),
  ].join('\n');
}

export function csvToJsonObjects(table: CsvTable): Record<string, string | number | boolean>[] {
  return table.rows.map((r) => {
    const obj: Record<string, string | number | boolean> = {};
    table.headers.forEach((h, i) => {
      const raw = (r[i] ?? '').trim();
      if (raw === 'true') obj[h] = true;
      else if (raw === 'false') obj[h] = false;
      else if (raw !== '' && !Number.isNaN(Number(raw))) obj[h] = Number(raw);
      else obj[h] = r[i] ?? '';
    });
    return obj;
  });
}

export function jsonArrayToCsv(input: unknown[]): string {
  if (!Array.isArray(input) || input.length === 0) return '';
  const keys = Array.from(
    new Set(input.flatMap((row) => (row && typeof row === 'object' ? Object.keys(row as Record<string, unknown>) : [])))
  );
  const rows = input.map((item) =>
    keys.map((k) => {
      const val = item && typeof item === 'object' ? (item as Record<string, unknown>)[k] : '';
      return val === null || val === undefined ? '' : typeof val === 'object' ? JSON.stringify(val) : String(val);
    })
  );
  return serializeCsv({ headers: keys, rows });
}

export function csvToSqlInserts(table: CsvTable, tableName = 'records'): string {
  const cols = table.headers.map((h) => h.replace(/[^a-zA-Z0-9_]/g, '_') || 'col');
  const create = `CREATE TABLE ${tableName} (\n  ${cols.map((c) => `${c} TEXT`).join(',\n  ')}\n);\n\n`;
  const inserts = table.rows.map((r) => {
    const vals = cols.map((_, i) => {
      const v = r[i] ?? '';
      if (v !== '' && !Number.isNaN(Number(v))) return v;
      return `'${v.replace(/'/g, "''")}'`;
    });
    return `INSERT INTO ${tableName} (${cols.join(', ')}) VALUES (${vals.join(', ')});`;
  });
  return create + inserts.join('\n');
}

export function jsonToTypeScript(obj: unknown, rootName = 'RootObject'): string {
  const interfaces: string[] = [];
  const seen = new Set<string>();

  function inferType(val: unknown, nameHint: string): string {
    if (val === null) return 'null';
    if (Array.isArray(val)) {
      if (val.length === 0) return 'unknown[]';
      return `${inferType(val[0], nameHint.replace(/s$/, '') || 'Item')}[]`;
    }
    if (typeof val === 'object') {
      const ifaceName = nameHint.replace(/[^a-zA-Z0-9]/g, '') || 'NestedObject';
      const pascal = ifaceName[0].toUpperCase() + ifaceName.slice(1);
      if (!seen.has(pascal)) {
        seen.add(pascal);
        const entries = Object.entries(val as Record<string, unknown>).map(
          ([k, v]) => `  ${/^[a-zA-Z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)}: ${inferType(v, k)};`
        );
        interfaces.push(`export interface ${pascal} {\n${entries.join('\n')}\n}`);
      }
      return pascal;
    }
    return typeof val;
  }

  if (Array.isArray(obj) && obj.length > 0 && typeof obj[0] === 'object') {
    inferType(obj[0], rootName);
  } else {
    inferType(obj, rootName);
  }
  return interfaces.reverse().join('\n\n') || `export type ${rootName} = ${typeof obj};`;
}

export function yamlAndJsonConvert(input: string, direction: 'yaml-to-json' | 'json-to-yaml'): string {
  if (direction === 'yaml-to-json') {
    const parsed = yaml.load(input);
    return JSON.stringify(parsed, null, 2);
  }
  const parsed = JSON.parse(input);
  return yaml.dump(parsed, { indent: 2 });
}

export function flattenJson(obj: unknown, prefix = '', out: Record<string, unknown> = {}): Record<string, unknown> {
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [k, v] of Object.entries(obj)) {
      const nextKey = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) flattenJson(v, nextKey, out);
      else out[nextKey] = v;
    }
  } else {
    out[prefix || 'value'] = obj;
  }
  return out;
}

export function sortJsonKeys(obj: unknown): unknown {
  if (Array.isArray(obj)) return obj.map(sortJsonKeys);
  if (obj && typeof obj === 'object') {
    const sorted: Record<string, unknown> = {};
    for (const k of Object.keys(obj as Record<string, unknown>).sort()) {
      sorted[k] = sortJsonKeys((obj as Record<string, unknown>)[k]);
    }
    return sorted;
  }
  return obj;
}

export function evaluateJsonPath(data: unknown, pathExpr: string): unknown {
  const clean = pathExpr.trim().replace(/^\$\.?/, '');
  if (!clean) return data;
  const parts = clean.split('.').filter(Boolean);
  let current: unknown[] = [data];
  for (const part of parts) {
    const arrMatch = part.match(/^(\w*)\[(\*|\d+)\]$/);
    const next: unknown[] = [];
    for (const node of current) {
      if (arrMatch) {
        const key = arrMatch[1];
        const idx = arrMatch[2];
        const target = key && node && typeof node === 'object' ? (node as Record<string, unknown>)[key] : node;
        if (Array.isArray(target)) {
          if (idx === '*') next.push(...target);
          else if (target[Number(idx)] !== undefined) next.push(target[Number(idx)]);
        }
      } else if (node && typeof node === 'object' && part in (node as Record<string, unknown>)) {
        next.push((node as Record<string, unknown>)[part]);
      }
    }
    current = next;
  }
  return current.length === 1 ? current[0] : current;
}

export function renderSafeMarkdown(md: string, allowRemoteImages = false): string {
  const rawHtml = marked.parse(md, { async: false }) as string;
  const clean = DOMPurify.sanitize(rawHtml, {
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick'],
  });
  if (allowRemoteImages) return clean;
  // Block remote images by default per Privacy & Security covenant
  return clean.replace(/<img\s+([^>]*src=["']https?:\/\/[^"']+["'][^>]*)>/gi, '<span class="inline-block px-2 py-1 text-xs rounded border border-slate-500/40 text-slate-400">[Remote image blocked for privacy]</span>');
}

export function sanitizeSvgMarkup(svgText: string): string {
  return DOMPurify.sanitize(svgText, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: ['script', 'foreignObject'],
    FORBID_ATTR: ['onload', 'onerror', 'onclick', 'href', 'xlink:href'],
  });
}

export function convertTextCase(text: string, mode: string): string {
  const words = text
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean);
  const cap = (w: string) => (w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : '');
  switch (mode) {
    case 'case-camel':
      return words.map((w, i) => (i === 0 ? w.toLowerCase() : cap(w))).join('');
    case 'case-pascal':
      return words.map(cap).join('');
    case 'case-snake':
      return words.map((w) => w.toLowerCase()).join('_');
    case 'case-kebab':
    case 'slug':
      return words.map((w) => w.toLowerCase()).join('-');
    case 'case-constant':
      return words.map((w) => w.toUpperCase()).join('_');
    case 'case-dot':
      return words.map((w) => w.toLowerCase()).join('.');
    case 'case-path':
      return words.map((w) => w.toLowerCase()).join('/');
    case 'case-upper':
      return text.toUpperCase();
    case 'case-lower':
      return text.toLowerCase();
    case 'case-title':
      return text.replace(/\b\w+/g, (w) => cap(w));
    case 'case-sentence':
      return text.toLowerCase().replace(/(^\s*\w|[.!?]\s+\w)/g, (c) => c.toUpperCase());
    default:
      return text;
  }
}

export function toFancyUnicode(text: string, style: 'bold' | 'italic' | 'cursive' | 'bubble' | 'smallcaps' | 'upside' | 'strike'): string {
  if (style === 'strike') return Array.from(text).map((c) => `${c}\u0336`).join('');
  if (style === 'upside') {
    const map: Record<string, string> = {
      a: 'ɐ', b: 'q', c: 'ɔ', d: 'p', e: 'ǝ', f: 'ɟ', g: 'ƃ', h: 'ɥ', i: 'ᴉ', j: 'ɾ', k: 'ʞ',
      l: 'l', m: 'ɯ', n: 'u', o: 'o', p: 'd', q: 'b', r: 'ɹ', s: 's', t: 'ʇ', u: 'n', v: 'ʌ',
      w: 'ʍ', x: 'x', y: 'ʎ', z: 'z',
    };
    return Array.from(text.toLowerCase())
      .reverse()
      .map((c) => map[c] ?? c)
      .join('');
  }
  if (style === 'smallcaps') {
    const sc = 'ᴀʙᴄᴅᴇғɢʜɪᴊᴋʟᴍɴᴏᴘǫʀsᴛᴜᴠᴡxʏᴢ';
    return Array.from(text)
      .map((c) => {
        const idx = c.toLowerCase().charCodeAt(0) - 97;
        return idx >= 0 && idx < 26 ? sc[idx] : c;
      })
      .join('');
  }
  const offsetMap: Record<string, [number, number]> = {
    bold: [0x1d400, 0x1d41a],
    italic: [0x1d434, 0x1d44e],
    cursive: [0x1d49c, 0x1d4b6],
    bubble: [0x24b6, 0x24d0],
  };
  const [upperStart, lowerStart] = offsetMap[style];
  return Array.from(text)
    .map((c) => {
      const code = c.charCodeAt(0);
      if (code >= 65 && code <= 90) return String.fromCodePoint(upperStart + code - 65);
      if (code >= 97 && code <= 122) return String.fromCodePoint(lowerStart + code - 97);
      return c;
    })
    .join('');
}

export function redactPiiText(text: string): { redacted: string; count: number } {
  let count = 0;
  const patterns: [RegExp, string][] = [
    [/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[REDACTED_EMAIL]'],
    [/\b(?:\d[ -]*?){13,16}\b/g, '[REDACTED_CARD]'],
    [/\b\d{3}-\d{2}-\d{4}\b/g, '[REDACTED_SSN]'],
    [/(\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/g, '[REDACTED_PHONE]'],
  ];
  let out = text;
  for (const [rx, rep] of patterns) {
    out = out.replace(rx, () => {
      count++;
      return rep;
    });
  }
  return { redacted: out, count };
}

export function computeIpv4Cidr(cidrInput: string): Record<string, string | number> {
  const [ipStr, prefixStr] = cidrInput.trim().split('/');
  const prefix = Math.min(32, Math.max(0, parseInt(prefixStr ?? '24', 10)));
  const octets = (ipStr ?? '192.168.1.0').split('.').map((n) => Math.min(255, Math.max(0, parseInt(n, 10) || 0)));
  if (octets.length !== 4) throw new Error('Expected IPv4 address like 192.168.1.0/24');
  const ipNum = ((octets[0] << 24) | (octets[1] << 16) | (octets[2] << 8) | octets[3]) >>> 0;
  const maskNum = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const network = (ipNum & maskNum) >>> 0;
  const broadcast = (network | (~maskNum >>> 0)) >>> 0;
  const toIp = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
  const hosts = prefix >= 31 ? (prefix === 32 ? 1 : 2) : Math.pow(2, 32 - prefix) - 2;
  return {
    cidr: `${toIp(network)}/${prefix}`,
    network: toIp(network),
    broadcast: toIp(broadcast),
    subnetMask: toIp(maskNum),
    wildcardMask: toIp(~maskNum >>> 0),
    firstHost: prefix >= 31 ? toIp(network) : toIp(network + 1),
    lastHost: prefix >= 31 ? toIp(broadcast) : toIp(broadcast - 1),
    usableHosts: hosts,
  };
}

export function renderCode128LikeBarcodeSvg(value: string): string {
  const text = value.trim() || 'OMNIFORGE-001';
  const bars: string[] = [];
  let x = 16;
  const height = 72;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    for (let bit = 0; bit < 7; bit++) {
      const w = ((code >> bit) & 1) ? 3 : 1.5;
      if (bit % 2 === 0) {
        bars.push(`<rect x="${x}" y="10" width="${w}" height="${height}" fill="#0F172A" />`);
      }
      x += w + 1.2;
    }
  }
  const totalW = Math.ceil(x + 16);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="106" viewBox="0 0 ${totalW} 106"><rect width="100%" height="100%" fill="#FFFFFF" rx="6" />${bars.join('')}<text x="${totalW / 2}" y="97" font-family="monospace" font-size="12" text-anchor="middle" fill="#0F172A">${text.replace(/[<>&]/g, '')}</text></svg>`;
}
