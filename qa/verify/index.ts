import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';
import JSZip from 'jszip';
import * as yaml from 'js-yaml';
import { PDFParse } from 'pdf-parse';

export type OutputFormat =
  | 'pdf'
  | 'png'
  | 'jpeg'
  | 'webp'
  | 'gif'
  | 'ico'
  | 'svg'
  | 'zip'
  | 'docx'
  | 'wav'
  | 'webm'
  | 'json'
  | 'csv'
  | 'tsv'
  | 'xml'
  | 'yaml'
  | 'sql'
  | 'css'
  | 'html'
  | 'md'
  | 'text'
  | 'binary';

export interface VerifyOptions {
  format: OutputFormat;
  minBytes?: number;
  minPages?: number;
  maxPages?: number;
  minWidth?: number;
  minHeight?: number;
  expectAlpha?: boolean;
  minZipEntries?: number;
  mustContain?: string;
}

export interface VerifyResult {
  ok: boolean;
  summary: string;
  error?: string;
}

export async function verifyArtifact(
  buf: Buffer,
  opts: VerifyOptions
): Promise<VerifyResult> {
  if (!buf || buf.length === 0) {
    return { ok: false, summary: 'Empty output', error: 'Output buffer is 0 bytes' };
  }
  if (opts.minBytes && buf.length < opts.minBytes) {
    return { ok: false, summary: `Too small (${buf.length}B)`, error: `Expected >= ${opts.minBytes}B, got ${buf.length}B` };
  }

  try {
    switch (opts.format) {
      case 'pdf': {
        if (buf.subarray(0, 5).toString('latin1') !== '%PDF-') {
          return { ok: false, summary: 'Bad PDF magic', error: 'Missing %PDF- header' };
        }
        const parser = new PDFParse({ data: new Uint8Array(buf) });
        const info = await parser.getInfo();
        await parser.destroy();
        if (info.total < (opts.minPages ?? 1)) {
          return { ok: false, summary: `Pages=${info.total}`, error: `Expected >= ${opts.minPages ?? 1} pages, got ${info.total}` };
        }
        if (opts.maxPages && info.total > opts.maxPages) {
          return { ok: false, summary: `Pages=${info.total}`, error: `Expected <= ${opts.maxPages} pages, got ${info.total}` };
        }
        return { ok: true, summary: `PDF (${info.total}p, ${buf.length}B)` };
      }

      case 'png':
      case 'jpeg':
      case 'webp': {
        const meta = await sharp(buf).metadata();
        const expected = opts.format === 'jpeg' ? 'jpeg' : opts.format;
        if (meta.format !== expected) {
          return { ok: false, summary: `Format=${meta.format}`, error: `Expected ${expected}, got ${meta.format}` };
        }
        if ((meta.width ?? 0) < (opts.minWidth ?? 8) || (meta.height ?? 0) < (opts.minHeight ?? 8)) {
          return { ok: false, summary: `${meta.width}x${meta.height}`, error: `Image dimensions too small` };
        }
        if (opts.expectAlpha && !meta.hasAlpha) {
          return { ok: false, summary: 'No alpha', error: 'Expected alpha transparency channel' };
        }
        return { ok: true, summary: `${expected.toUpperCase()} (${meta.width}x${meta.height}, ${buf.length}B)` };
      }

      case 'gif': {
        const hdr = buf.subarray(0, 6).toString('ascii');
        if (hdr !== 'GIF89a' && hdr !== 'GIF87a') {
          return { ok: false, summary: `Bad GIF hdr: ${hdr}`, error: `Invalid GIF header ${hdr}` };
        }
        const meta = await sharp(buf, { animated: true }).metadata();
        return { ok: true, summary: `GIF (${meta.width}x${meta.height}, pages=${meta.pages ?? 1}, ${buf.length}B)` };
      }

      case 'ico': {
        if (buf.length < 22 || buf.readUInt16LE(0) !== 0 || buf.readUInt16LE(2) !== 1) {
          return { ok: false, summary: 'Bad ICO', error: 'Invalid ICO header' };
        }
        const count = buf.readUInt16LE(4);
        if (count < 1) return { ok: false, summary: 'ICO 0 imgs', error: 'ICO image count < 1' };
        return { ok: true, summary: `ICO (${count} frame, ${buf.length}B)` };
      }

      case 'svg': {
        const txt = buf.toString('utf8');
        if (!/<svg[\s>]/i.test(txt) || !/<\/svg>/i.test(txt)) {
          return { ok: false, summary: 'Invalid SVG', error: 'Missing <svg>...</svg> markup' };
        }
        return { ok: true, summary: `SVG (${buf.length}B)` };
      }

      case 'zip':
      case 'docx': {
        const zip = await JSZip.loadAsync(buf);
        const entries = Object.keys(zip.files).filter((k) => !zip.files[k].dir);
        if (opts.format === 'docx' && !entries.includes('word/document.xml')) {
          return { ok: false, summary: 'Bad DOCX', error: 'Missing word/document.xml' };
        }
        if (entries.length < (opts.minZipEntries ?? 1)) {
          return { ok: false, summary: `ZIP entries=${entries.length}`, error: `Expected >= ${opts.minZipEntries ?? 1} entries` };
        }
        return { ok: true, summary: `${opts.format.toUpperCase()} (${entries.length} entries, ${buf.length}B)` };
      }

      case 'wav':
      case 'webm': {
        const ext = opts.format === 'wav' ? '.wav' : '.webm';
        if (opts.format === 'wav' && buf.subarray(0, 4).toString('ascii') !== 'RIFF') {
          return { ok: false, summary: 'Bad WAV', error: 'Missing RIFF header' };
        }
        const tmp = path.join(os.tmpdir(), `of-qa-${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
        fs.writeFileSync(tmp, buf);
        try {
          const out = execFileSync('ffprobe', ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', tmp], { encoding: 'utf8' });
          const parsed = JSON.parse(out) as { streams?: unknown[]; format?: { duration?: string } };
          const streams = parsed.streams?.length ?? 0;
          if (streams < 1) {
            return { ok: false, summary: '0 streams', error: `ffprobe found 0 streams` };
          }
          return { ok: true, summary: `${opts.format.toUpperCase()} (${streams} stream, ${buf.length}B)` };
        } finally {
          fs.rmSync(tmp, { force: true });
        }
      }

      case 'json': {
        const txt = buf.toString('utf8').trim();
        const parsed = JSON.parse(txt);
        if (opts.mustContain && !txt.includes(opts.mustContain)) {
          return { ok: false, summary: 'Missing key', error: `JSON missing "${opts.mustContain}"` };
        }
        const kind = Array.isArray(parsed) ? `array[${parsed.length}]` : typeof parsed;
        return { ok: true, summary: `JSON (${kind}, ${buf.length}B)` };
      }

      case 'csv':
      case 'tsv': {
        const txt = buf.toString('utf8').trim();
        const lines = txt.split(/\r?\n/).filter(Boolean);
        if (lines.length < 1) return { ok: false, summary: 'Empty table', error: 'Zero CSV/TSV rows' };
        return { ok: true, summary: `${opts.format.toUpperCase()} (${lines.length} lines, ${buf.length}B)` };
      }

      case 'xml': {
        const txt = buf.toString('utf8').trim();
        if (!txt.startsWith('<') || !txt.includes('>')) {
          return { ok: false, summary: 'Bad XML', error: 'Invalid XML syntax' };
        }
        return { ok: true, summary: `XML (${buf.length}B)` };
      }

      case 'yaml': {
        const txt = buf.toString('utf8');
        const parsed = yaml.load(txt);
        if (parsed === undefined || parsed === null) {
          return { ok: false, summary: 'Empty YAML', error: 'YAML parsed to empty' };
        }
        return { ok: true, summary: `YAML (${buf.length}B)` };
      }

      case 'sql': {
        const txt = buf.toString('utf8');
        if (!/\b(SELECT|INSERT|CREATE|UPDATE|DELETE|WHERE)\b/i.test(txt)) {
          return { ok: false, summary: 'Bad SQL', error: 'No SQL keywords found' };
        }
        return { ok: true, summary: `SQL (${buf.length}B)` };
      }

      case 'css': {
        const txt = buf.toString('utf8');
        if (!txt.includes('{') || !txt.includes(':')) {
          return { ok: false, summary: 'Bad CSS', error: 'No CSS rule blocks found' };
        }
        return { ok: true, summary: `CSS (${buf.length}B)` };
      }

      case 'html': {
        const txt = buf.toString('utf8');
        if (!/<[a-z]/i.test(txt)) {
          return { ok: false, summary: 'Bad HTML', error: 'No HTML tags found' };
        }
        return { ok: true, summary: `HTML (${buf.length}B)` };
      }

      case 'md':
      case 'text': {
        const txt = buf.toString('utf8').trim();
        if (!txt) return { ok: false, summary: 'Empty text', error: 'Text output is blank' };
        if (opts.mustContain && !txt.includes(opts.mustContain)) {
          return { ok: false, summary: 'Missing text', error: `Output missing "${opts.mustContain}"` };
        }
        return { ok: true, summary: `${opts.format.toUpperCase()} (${txt.length} chars)` };
      }

      case 'binary': {
        return { ok: true, summary: `BIN (${buf.length}B)` };
      }
    }
  } catch (err) {
    return {
      ok: false,
      summary: `${opts.format.toUpperCase()} check failed`,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
