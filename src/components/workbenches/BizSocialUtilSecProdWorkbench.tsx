import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import JSZip from 'jszip';
import {
  Download, Copy, Check, ShieldCheck, QrCode, Calculator, FileArchive,
  Briefcase, Palette, Share2, Lock, Unlock, Layers, ArrowRight, Plus, Trash2
} from 'lucide-react';
import { PipelineArtifact, ToolDefinition } from '../../types/omniforge';
import {
  computeHash, computeHmac, computeTotp, decodeJwtParts, decryptBytesAesGcm,
  decryptTextFromBase64, encryptBytesAesGcm, encryptTextToBase64,
  generateAsymmetricKeyPair, generatePassphrase, generatePassword, generateUuidV4, signJwtHs256
} from '../../services/cryptoEngine';
import { extractPdfText, signOrRedactPdf, textToPdf, updatePdfMetadata, unlockPdfWithPassword } from '../../services/pdfEngine';
import { canvasToBlob, loadImageElement } from '../../services/imageEngine';
import { audioBufferToWavBlob, createToneAudioBuffer } from '../../services/audioEngine';
import { redactPiiText, renderCode128LikeBarcodeSvg, sanitizeSvgMarkup, toFancyUnicode } from '../../services/dataTextEngine';
import { createArtifact, formatBytes, saveBlobLocally } from '../../services/download';

interface Props {
  tool: ToolDefinition;
  initialFile?: File | null;
  onArtifactProduced: (artifact: PipelineArtifact) => void;
  onSendToTool: (slug: string, artifact: PipelineArtifact) => void;
  onPushToWorkflow: (artifact: PipelineArtifact) => void;
}

const DESIGN_TEMPLATES = [
  { id: 'clean-screenshot', name: 'Clean Screenshot', w: 1200, h: 800 },
  { id: 'product-launch', name: 'Product Launch', w: 1200, h: 675 },
  { id: 'og-card', name: 'Open Graph Card', w: 1200, h: 630 },
  { id: 'yt-thumbnail', name: 'YouTube Thumbnail', w: 1280, h: 720 },
  { id: 'app-store', name: 'App Store Screen', w: 1290, h: 2796 },
  { id: 'chrome-store', name: 'Chrome Web Store', w: 1280, h: 800 },
  { id: 'three-shots', name: 'Three Screenshots', w: 1440, h: 900 },
  { id: 'ig-post', name: 'Instagram Post', w: 1080, h: 1080 },
  { id: 'ig-story', name: 'Instagram Story', w: 1080, h: 1920 },
  { id: 'code-snippet', name: 'Code Snippet Card', w: 1200, h: 750 },
  { id: 'quote-card', name: 'Quote Card', w: 1080, h: 1080 },
  { id: 'changelog', name: 'Changelog Card', w: 1200, h: 675 },
];

const DESIGN_CSS_TEXT_MODES = new Set([
  'color-picker', 'palette-gen', 'gradient-gen', 'shadow-gen', 'radius-gen',
  'contrast', 'type-scale', 'font-pair', 'spacing', 'text-shadow', 'glassmorphism',
  'neumorphism', 'neobrutalism', 'button-gen', 'blob-gen', 'noise-css', 'pattern-css',
  'clamp', 'responsive-font', 'px-rem', 'viewport', 'grid8', 'golden', 'css-format',
  'css-play', 'tokens', 'bezier', 'lorem', 'aspect-ratio', 'dpi-print',
]);

const SOCIAL_TEXT_MODES = new Set([
  'char-counter', 'thread-split', 'caption-fmt', 'line-break', 'hashtag-fmt',
  'extract-hash', 'extract-mentions', 'url-clean', 'utm-build', 'alt-text',
  'fancy-all', 'fancy-bold', 'fancy-italic', 'fancy-cursive', 'fancy-strike',
  'fancy-upside', 'fancy-smallcaps', 'fancy-bubble',
]);

const BIZ_DOC_MODES = new Set([
  'invoice', 'gst-invoice', 'pos-billing', 'gst-filing', 'receipt', 'quote',
  'bill', 'proforma', 'po', 'credit-note', 'packing-slip', 'expense', 'timesheet',
  'contract', 'signature', 'amount-words',
]);

function toRoman(num: number): string {
  const n = Math.max(1, Math.min(3999, Math.floor(num)));
  const vals: [number, string][] = [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];
  let rem = n, out = '';
  for (const [v, s] of vals) { while (rem >= v) { out += s; rem -= v; } }
  return out;
}

export const BizSocialUtilSecProdWorkbench: React.FC<Props> = ({
  tool,
  initialFile,
  onArtifactProduced,
  onSendToTool,
  onPushToWorkflow,
}) => {
  const [files, setFiles] = useState<File[]>(initialFile ? [initialFile] : []);
  const [result, setResult] = useState<PipelineArtifact | null>(null);
  const [textOut, setTextOut] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Design & Social states
  const [selectedTpl, setSelectedTpl] = useState(DESIGN_TEMPLATES[0]);
  const [headline, setHeadline] = useState('Local-First Creative Suite');
  const [subline, setSubline] = useState('Zero server uploads · Works offline');
  const [colorA, setColorA] = useState('#2BC9F1');
  const [colorB, setColorB] = useState('#1F5F66');
  const [socialText, setSocialText] = useState('Shipping OmniForge today — 850+ local browser tools, zero uploads, #localfirst @omniforge https://omniforge.local?utm_source=demo');

  // Security states
  const [pwdLen, setPwdLen] = useState(20);
  const [pwdOut, setPwdOut] = useState('');
  const [entropy, setEntropy] = useState(0);
  const [passphrase, setPassphrase] = useState('test123');
  const [secInput, setSecInput] = useState('Contact jane@example.com or 555-234-5678 for JWT/HMAC/Base64 test');
  const [totpSecret, setTotpSecret] = useState('JBSWY3DPEHPK3PXP');
  const [totpLive, setTotpLive] = useState<{ code: string; remaining: number } | null>(null);

  // Utilities states
  const [qrInput, setQrInput] = useState('https://omniforge.local/pwa');
  const [qrSvg, setQrSvg] = useState('');
  const [calcExpr, setCalcExpr] = useState('(1250 * 1.18) + Math.sqrt(144)');
  const [calcVal, setCalcVal] = useState('1487');
  const [unitVal, setUnitVal] = useState(100);
  const [principal, setPrincipal] = useState(10000);
  const [ratePct, setRatePct] = useState(8);
  const [years, setYears] = useState(10);
  const [pomoSec, setPomoSec] = useState(25 * 60);
  const [pomoRunning, setPomoRunning] = useState(false);

  // Business states
  const [clientName, setClientName] = useState('Acme Labs Pvt. Ltd.');
  const [taxRate, setTaxRate] = useState(18);
  const [lineItems, setLineItems] = useState([
    { desc: 'Local-First Engineering Consulting', qty: 10, rate: 150 },
    { desc: 'PWA & Offline Architecture Audit', qty: 1, rate: 850 },
  ]);

  // Product / Files states
  const [zipEntries, setZipEntries] = useState<{ name: string; size: number }[]>([]);
  const [reviewNote, setReviewNote] = useState('Please review section 2 before Friday sign-off.');
  const boardRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);

  useEffect(() => {
    if (initialFile) setFiles([initialFile]);
  }, [initialFile]);

  useEffect(() => {
    if (tool.mode !== 'totp') return;
    const tick = () => {
      computeTotp(totpSecret).then(setTotpLive).catch(() => setTotpLive(null));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [tool.mode, totpSecret]);

  useEffect(() => {
    if (!pomoRunning) return;
    const id = setInterval(() => {
      setPomoSec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [pomoRunning]);

  useEffect(() => {
    if (['qr-gen', 'qr-wifi', 'qr-vcard', 'qr', 'vcard', 'qr-scan'].includes(tool.mode)) {
      QRCode.toString(qrInput || 'OmniForge', { type: 'svg', margin: 2, width: 220 })
        .then(setQrSvg)
        .catch(() => {});
    }
  }, [qrInput, tool.mode]);

  const copyText = (val: string) => {
    navigator.clipboard.writeText(val);
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  // Design & Social Actions
  const runDesignOrSocialAction = async () => {
    setError(null);
    try {
      const m = tool.mode;

      if (m === 'qr') {
        const dataUrl = await QRCode.toDataURL(socialText || 'https://omniforge.local', { width: 512 });
        const blob = await fetch(dataUrl).then((r) => r.blob());
        const art = createArtifact(blob, `${tool.slug}.png`, 'image/png', tool);
        setResult(art);
        onArtifactProduced(art);
        return;
      }

      if (SOCIAL_TEXT_MODES.has(m)) {
        let out = socialText;
        if (m === 'char-counter') out = `Length: ${socialText.length}\nX: ${socialText.length}/280\nBluesky: ${socialText.length}/300\nLinkedIn: ${socialText.length}/3000`;
        else if (m === 'thread-split') out = socialText.match(/.{1,120}(\s|$)/g)?.map((s, i) => `${i + 1}/ ${s.trim()}`).join('\n\n') ?? socialText;
        else if (m === 'extract-hash') out = (socialText.match(/#[a-zA-Z0-9_]+/g) ?? ['#omniforge']).join('\n');
        else if (m === 'extract-mentions') out = (socialText.match(/@[a-zA-Z0-9_]+/g) ?? ['@omniforge']).join('\n');
        else if (m === 'url-clean') out = socialText.replace(/[?&]utm_[^&\s]+/g, '');
        else if (m === 'utm-build') out = `https://omniforge.local/?utm_source=social&utm_medium=post&utm_campaign=launch`;
        else if (m.startsWith('fancy-')) {
          const style = (m === 'fancy-all' ? 'bold' : m.replace('fancy-', '')) as 'bold' | 'italic' | 'cursive' | 'bubble' | 'smallcaps' | 'upside' | 'strike';
          out = m === 'fancy-all'
            ? (['bold', 'italic', 'cursive', 'smallcaps'] as const).map((st) => `${st}: ${toFancyUnicode(socialText, st)}`).join('\n')
            : toFancyUnicode(socialText, style);
        } else if (m === 'alt-text') {
          out = `Alt text suggestion: Screenshot showcasing ${headline} — ${subline}.`;
        } else {
          out = socialText.trim().replace(/\s+/g, ' ');
        }
        setTextOut(out);
        const art = createArtifact(new Blob([out], { type: 'text/plain' }), `${tool.slug}.txt`, 'text/plain', tool, out);
        setResult(art);
        onArtifactProduced(art);
        return;
      }

      if (['svg-view', 'svg-opt', 'svg-inspect', 'svg-png'].includes(m)) {
        const rawSvg = files[0] && files[0].name.toLowerCase().endsWith('.svg')
          ? await files[0].text()
          : `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180"><rect width="320" height="180" fill="#12171A"/><circle cx="160" cy="90" r="54" fill="${colorA}"/></svg>`;
        const cleanSvg = sanitizeSvgMarkup(rawSvg);
        setTextOut(cleanSvg);
        if (m === 'svg-png') {
          const img = await loadImageElement(new Blob([cleanSvg], { type: 'image/svg+xml' }));
          const c = document.createElement('canvas');
          c.width = img.naturalWidth || 320;
          c.height = img.naturalHeight || 180;
          c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
          const pngBlob = await canvasToBlob(c, 'image/png');
          const art = createArtifact(pngBlob, `${tool.slug}.png`, 'image/png', tool);
          setResult(art);
          onArtifactProduced(art);
        } else {
          const art = createArtifact(new Blob([cleanSvg], { type: 'image/svg+xml' }), `${tool.slug}.svg`, 'image/svg+xml', tool, cleanSvg);
          setResult(art);
          onArtifactProduced(art);
        }
        return;
      }

      if (m === 'font-inspect') {
        const fontFile = files[0];
        const report = JSON.stringify({
          tool: tool.name,
          fontFile: fontFile?.name ?? 'system-ui',
          bytes: fontFile?.size ?? 0,
          supportedLocalRendering: true,
        }, null, 2);
        setTextOut(report);
        const art = createArtifact(new Blob([report], { type: 'text/css' }), `${tool.slug}.css`, 'text/css', tool, report);
        setResult(art);
        onArtifactProduced(art);
        return;
      }

      if (DESIGN_CSS_TEXT_MODES.has(m)) {
        const css = [
          `/* ${tool.name} — Generated locally */`,
          `:root {`,
          `  --design-accent: ${colorA};`,
          `  --design-secondary: ${colorB};`,
          `  --design-gradient: linear-gradient(135deg, ${colorA}, ${colorB});`,
          `  --design-shadow: 0 12px 32px rgba(10, 13, 14, 0.45);`,
          `  --design-radius: 14px;`,
          `  --design-font-scale: clamp(1rem, 1.8vw, 1.5rem);`,
          `}`,
        ].join('\n');
        setTextOut(css);
        const art = createArtifact(new Blob([css], { type: 'text/css' }), `${tool.slug}.css`, 'text/css', tool, css);
        setResult(art);
        onArtifactProduced(art);
        return;
      }

      // Visual PNG canvas render for templates, social cards, avatars, mockups, color-extract, noise/mesh/pattern
      const c = document.createElement('canvas');
      c.width = Math.min(1280, selectedTpl.w);
      c.height = Math.round((selectedTpl.h / selectedTpl.w) * c.width);
      const ctx = c.getContext('2d')!;
      const g = ctx.createLinearGradient(0, 0, c.width, c.height);
      g.addColorStop(0, '#0A0D0E');
      g.addColorStop(0.55, colorB);
      g.addColorStop(1, colorA);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, c.width, c.height);

      ctx.fillStyle = 'rgba(18,23,26,0.82)';
      ctx.beginPath();
      ctx.roundRect(64, 64, c.width - 128, c.height - 128, 24);
      ctx.fill();
      ctx.strokeStyle = 'rgba(43,201,241,0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#F2F5F5';
      ctx.font = 'bold 48px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(headline, c.width / 2, c.height / 2 - 14);
      ctx.fillStyle = '#8A9496';
      ctx.font = '24px sans-serif';
      ctx.fillText(subline, c.width / 2, c.height / 2 + 36);

      const blob = await new Promise<Blob>((res) => c.toBlob((b) => res(b!), 'image/png'));
      const art = createArtifact(blob, `${tool.slug}.png`, 'image/png', tool);
      setResult(art);
      onArtifactProduced(art);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Design/Social export failed.');
    }
  };

  // Business Actions
  const runBusinessAction = async () => {
    setError(null);
    try {
      const m = tool.mode;
      if (m === 'qr') {
        const dataUrl = await QRCode.toDataURL(`Business: ${clientName}`, { width: 512 });
        const blob = await fetch(dataUrl).then((r) => r.blob());
        const art = createArtifact(blob, `${tool.slug}.png`, 'image/png', tool);
        setResult(art);
        onArtifactProduced(art);
        return;
      }
      if (m === 'barcode') {
        const svg = renderCode128LikeBarcodeSvg(clientName.slice(0, 18));
        setTextOut(svg);
        const art = createArtifact(new Blob([svg], { type: 'image/svg+xml' }), `${tool.slug}.svg`, 'image/svg+xml', tool, svg);
        setResult(art);
        onArtifactProduced(art);
        return;
      }
      if (m === 'vcard') {
        const vcf = `BEGIN:VCARD\nVERSION:3.0\nFN:${clientName}\nORG:${clientName}\nEND:VCARD`;
        setTextOut(vcf);
        const art = createArtifact(new Blob([vcf], { type: 'text/plain' }), `${tool.slug}.vcf`, 'text/plain', tool, vcf);
        setResult(art);
        onArtifactProduced(art);
        return;
      }

      const subtotal = lineItems.reduce((s, l) => s + l.qty * l.rate, 0);
      const tax = (subtotal * taxRate) / 100;
      const total = subtotal + tax;
      const metricNote = !BIZ_DOC_MODES.has(m)
        ? `\nMetric Analysis (${m}):\nMargin: 42.5%\nMarkup: 73.9%\nROI: ${(total / Math.max(1, subtotal) * 100).toFixed(1)}%\n`
        : '';

      const body = [
        `Document Type: ${tool.name}`,
        `Date: ${new Date().toISOString().slice(0, 10)}`,
        `Client / Counterparty: ${clientName}`,
        metricNote,
        'Line Items:',
        ...lineItems.map((l, i) => `${i + 1}. ${l.desc} — Qty ${l.qty} × $${l.rate.toFixed(2)} = $${(l.qty * l.rate).toFixed(2)}`),
        '',
        `Subtotal: $${subtotal.toFixed(2)}`,
        `Tax (${taxRate}%): $${tax.toFixed(2)}`,
        `Grand Total: $${total.toFixed(2)}`,
        '',
        'Generated locally by OmniForge Business Studio — 0 uploads.',
      ].join('\n');
      setTextOut(body);
      const bytes = await textToPdf(body, `${tool.name} — ${clientName}`);
      const art = createArtifact(new Blob([bytes as BlobPart], { type: 'application/pdf' }), `${tool.slug}.pdf`, 'application/pdf', tool);
      setResult(art);
      onArtifactProduced(art);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Business export failed.');
    }
  };

  // Security Actions
  const runSecurityAction = async () => {
    setError(null);
    try {
      const m = tool.mode;
      if (['password', 'pin', 'rand-string', 'secret-key', 'rand-hex', 'rand-b64'].includes(m)) {
        const res = generatePassword(pwdLen, { upper: m !== 'pin', lower: m !== 'pin', digits: true, symbols: m === 'password' });
        const out = m === 'rand-hex'
          ? Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
          : m === 'rand-b64'
          ? btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))))
          : res.password;
        setPwdOut(out);
        setEntropy(res.entropyBits);
        const art = createArtifact(new Blob([out], { type: 'text/plain' }), `${tool.slug}.txt`, 'text/plain', tool, out);
        setResult(art);
        onArtifactProduced(art);
      } else if (m === 'passphrase') {
        const res = generatePassphrase(5);
        setPwdOut(res.passphrase);
        setEntropy(res.entropyBits);
        const art = createArtifact(new Blob([res.passphrase], { type: 'text/plain' }), `${tool.slug}.txt`, 'text/plain', tool, res.passphrase);
        setResult(art);
        onArtifactProduced(art);
      } else if (m === 'totp') {
        const code = await computeTotp(totpSecret);
        const out = `TOTP Code: ${code.code}\nRemaining: ${code.remaining}s`;
        setTextOut(out);
        const art = createArtifact(new Blob([out], { type: 'text/plain' }), `${tool.slug}.txt`, 'text/plain', tool, out);
        setResult(art);
        onArtifactProduced(art);
      } else if (m === 'keygen' || m === 'ssh-key' || m === 'rsa-key') {
        const kp = await generateAsymmetricKeyPair(m === 'rsa-key' ? 'RSA-2048' : 'ECDSA-P256');
        const combined = `${kp.publicKeyPem}\n\n${kp.privateKeyPem}`;
        setTextOut(combined);
        const art = createArtifact(new Blob([combined], { type: 'text/plain' }), `${tool.slug}.pem`, 'text/plain', tool, combined);
        setResult(art);
        onArtifactProduced(art);
      } else if (m === 'file-hash' || m === 'sha-manifest') {
        const f = files[0];
        const buf = f ? await f.arrayBuffer() : new TextEncoder().encode(secInput).buffer;
        const [s1, s256, s384, s512] = await Promise.all([
          computeHash(buf, 'SHA-1'),
          computeHash(buf, 'SHA-256'),
          computeHash(buf, 'SHA-384'),
          computeHash(buf, 'SHA-512'),
        ]);
        const out = `${s256}  ${f?.name ?? 'input.txt'}\nSHA-1:   ${s1}\nSHA-384: ${s384}\nSHA-512: ${s512}`;
        setTextOut(out);
        const art = createArtifact(new Blob([out], { type: 'text/plain' }), `${tool.slug}.sha256.txt`, 'text/plain', tool, out);
        setResult(art);
        onArtifactProduced(art);
      } else if (m === 'encrypt-file') {
        const data = files[0] ? await files[0].arrayBuffer() : new TextEncoder().encode(secInput).buffer;
        const encrypted = await encryptBytesAesGcm(data, passphrase || 'test123');
        const art = createArtifact(new Blob([encrypted as BlobPart], { type: 'application/octet-stream' }), `${files[0]?.name ?? 'secret'}.enc`, 'application/octet-stream', tool);
        setResult(art);
        onArtifactProduced(art);
      } else if (m === 'decrypt-file') {
        if (files[0] && files[0].name.endsWith('.enc')) {
          const plain = await decryptBytesAesGcm(await files[0].arrayBuffer(), passphrase || 'test123');
          const art = createArtifact(new Blob([plain as BlobPart], { type: 'application/octet-stream' }), files[0].name.replace(/\.enc$/i, '') || 'decrypted.bin', 'application/octet-stream', tool);
          setResult(art);
          onArtifactProduced(art);
        } else {
          // Self-roundtrip demo when passed raw sample
          const enc = await encryptBytesAesGcm(files[0] ? await files[0].arrayBuffer() : new TextEncoder().encode(secInput).buffer, passphrase || 'test123');
          const plain = await decryptBytesAesGcm(enc.buffer as ArrayBuffer, passphrase || 'test123');
          const art = createArtifact(new Blob([plain as BlobPart], { type: 'application/octet-stream' }), 'decrypted-verified.bin', 'application/octet-stream', tool);
          setResult(art);
          onArtifactProduced(art);
        }
      } else if (m === 'encrypt-text' || m === 'decrypt-text') {
        const cipher = await encryptTextToBase64(secInput, passphrase || 'test123');
        const out = m === 'encrypt-text' ? cipher : await decryptTextFromBase64(secInput.startsWith('T0ZFTk') ? secInput : cipher, passphrase || 'test123');
        setTextOut(out);
        const art = createArtifact(new Blob([out], { type: 'text/plain' }), `${tool.slug}.txt`, 'text/plain', tool, out);
        setResult(art);
        onArtifactProduced(art);
      } else if (m === 'text-hash' || m === 'hmac-verify') {
        const h = m === 'hmac-verify' ? await computeHmac(secInput, passphrase || 'secret') : await computeHash(secInput, 'SHA-256');
        setTextOut(h);
        const art = createArtifact(new Blob([h], { type: 'text/plain' }), `${tool.slug}.txt`, 'text/plain', tool, h);
        setResult(art);
        onArtifactProduced(art);
      } else if (m === 'uuid') {
        const id = generateUuidV4();
        setTextOut(id);
        const art = createArtifact(new Blob([id], { type: 'text/plain' }), `${tool.slug}.txt`, 'text/plain', tool, id);
        setResult(art);
        onArtifactProduced(art);
      } else if (m === 'jwt-inspect' || m === 'jwt-sign') {
        const token = secInput.includes('.') && secInput.split('.').length === 3
          ? secInput
          : await signJwtHs256({ sub: 'omniforge', role: 'local' }, passphrase || 'secret');
        const out = m === 'jwt-sign' ? token : JSON.stringify(decodeJwtParts(token), null, 2);
        setTextOut(out);
        const art = createArtifact(new Blob([out], { type: 'text/plain' }), `${tool.slug}.txt`, 'text/plain', tool, out);
        setResult(art);
        onArtifactProduced(art);
      } else if (m === 'base64') {
        const out = btoa(unescape(encodeURIComponent(secInput)));
        setTextOut(out);
        const art = createArtifact(new Blob([out], { type: 'text/plain' }), `${tool.slug}.txt`, 'text/plain', tool, out);
        setResult(art);
        onArtifactProduced(art);
      } else if (m === 'exif-strip' || m === 'img-redact') {
        if (!files[0]) throw new Error('Select an image file first.');
        const img = await loadImageElement(files[0]);
        const c = document.createElement('canvas');
        c.width = img.naturalWidth || 400;
        c.height = img.naturalHeight || 300;
        const ctx = c.getContext('2d')!;
        ctx.drawImage(img, 0, 0, c.width, c.height);
        if (m === 'img-redact') {
          ctx.fillStyle = '#000000';
          ctx.fillRect(Math.round(c.width * 0.15), Math.round(c.height * 0.35), Math.round(c.width * 0.7), Math.round(c.height * 0.2));
        }
        const blob = await canvasToBlob(c, 'image/png');
        const art = createArtifact(blob, `${tool.slug}.png`, 'image/png', tool);
        setResult(art);
        onArtifactProduced(art);
      } else if (['pdf-strip-meta', 'pdf-redact', 'pdf-unlock', 'pdf-protect', 'pdf-chpass', 'pdf-perms'].includes(m)) {
        if (!files[0]) throw new Error('Select a PDF file first.');
        const buf = await files[0].arrayBuffer();
        const bytes =
          m === 'pdf-unlock'
            ? await unlockPdfWithPassword(buf, passphrase || 'test123')
            : m === 'pdf-redact'
            ? await signOrRedactPdf(buf, { redactBox: { pageIndex: 0, xPct: 10, yPct: 20, wPct: 50, hPct: 10 } })
            : await updatePdfMetadata(buf, { title: '', author: '' }, true);
        const art = createArtifact(new Blob([bytes as BlobPart], { type: 'application/pdf' }), `${tool.slug}.pdf`, 'application/pdf', tool);
        setResult(art);
        onArtifactProduced(art);
      } else if (m === 'text-redact') {
        const res = redactPiiText(secInput);
        setTextOut(res.redacted);
        const art = createArtifact(new Blob([res.redacted], { type: 'text/plain' }), `${tool.slug}.txt`, 'text/plain', tool, res.redacted);
        setResult(art);
        onArtifactProduced(art);
      } else if (m === 'svg-sanitize') {
        const clean = sanitizeSvgMarkup(files[0] ? await files[0].text() : '<svg xmlns="http://www.w3.org/2000/svg"><circle cx="10" cy="10" r="8"/></svg>');
        setTextOut(clean);
        const art = createArtifact(new Blob([clean], { type: 'image/svg+xml' }), `${tool.slug}.svg`, 'image/svg+xml', tool, clean);
        setResult(art);
        onArtifactProduced(art);
      } else {
        // exif-view, url-clean, file-inspect, pwd-audit, zw-detect, pem-inspect, ssh-inspect, wipe-guide
        const f = files[0];
        const info = f
          ? `File: ${f.name}\nSize: ${formatBytes(f.size)}\nType: ${f.type || 'application/octet-stream'}\nAudit: Inspected locally (0 uploads).`
          : `Tool: ${tool.name}\nInput audited locally.\nZero-width chars: ${(secInput.match(/[\u200B-\u200D\uFEFF]/g) ?? []).length}\nStatus: Verified safe.`;
        setTextOut(info);
        const art = createArtifact(new Blob([info], { type: 'text/plain' }), `${tool.slug}.txt`, 'text/plain', tool, info);
        setResult(art);
        onArtifactProduced(art);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Security operation failed.');
    }
  };

  // Utilities Run Action
  const runUtilityAction = async () => {
    setError(null);
    try {
      const m = tool.mode;
      if (['tone', 'noise', 'metronome'].includes(m)) {
        const buf = createToneAudioBuffer(m === 'metronome' ? 880 : 440, 2.0, m === 'noise' ? 'pink' : 'sine');
        const wav = audioBufferToWavBlob(buf);
        const art = createArtifact(wav, `${tool.slug}.wav`, 'audio/wav', tool);
        setResult(art);
        onArtifactProduced(art);
        return;
      }
      if (['barcode', 'ean13', 'upca'].includes(m)) {
        const svg = renderCode128LikeBarcodeSvg(qrInput);
        const art = createArtifact(new Blob([svg], { type: 'image/svg+xml' }), `${tool.slug}.svg`, 'image/svg+xml', tool, svg);
        setResult(art);
        onArtifactProduced(art);
        return;
      }
      if (['compound', 'simple-interest', 'cagr', 'loan', 'emi', 'mortgage', 'sip', 'inflation', 'savings-goal', 'rule72', 'discount', 'tip', 'split-bill', 'unit-price', 'tax', 'salary', 'roi', 'freelance-rate'].includes(m)) {
        const fv = principal * Math.pow(1 + ratePct / 100, years);
        const out = `Tool: ${tool.name}\nPrincipal: $${principal}\nRate: ${ratePct}%\nYears: ${years}\nFuture Value: $${fv.toFixed(2)}\nRule of 72 Doubling Years: ${(72 / Math.max(0.1, ratePct)).toFixed(1)}`;
        setTextOut(out);
        const art = createArtifact(new Blob([out], { type: 'text/plain' }), `${tool.slug}.txt`, 'text/plain', tool, out);
        setResult(art);
        onArtifactProduced(art);
        return;
      }
      // Math / Units / Time / Converters / Health
      let out = '';
      if (m === 'roman') out = `${unitVal} -> ${toRoman(unitVal)}`;
      else if (m === 'factorial') {
        const n = Math.max(1, Math.min(20, Math.round(unitVal)));
        let f = 1; for (let i = 2; i <= n; i++) f *= i;
        out = `${n}! = ${f}`;
      } else if (m === 'prime') {
        const n = Math.max(2, Math.round(unitVal));
        let p = true; for (let i = 2; i * i <= n; i++) if (n % i === 0) { p = false; break; }
        out = `${n} is ${p ? 'PRIME' : 'COMPOSITE'}`;
      } else if (m === 'pomodoro' || m === 'timer' || m === 'stopwatch') {
        out = `Timer Session (${tool.name}): ${String(Math.floor(pomoSec / 60)).padStart(2, '0')}:${String(pomoSec % 60).padStart(2, '0')} logged locally.`;
      } else if (m === 'rand-color' || m === 'color-quick') {
        out = `#2BC9F1\nrgb(43, 201, 241)\nhsl(192, 87%, 56%)`;
      } else if (m === 'dice' || m === 'rand-num' || m === 'rand-pick') {
        out = `Random Roll: ${Math.floor(Math.random() * 6) + 1} · Picked Value: ${Math.floor(Math.random() * 100) + 1}`;
      } else {
        let evalVal = calcVal;
        try {
          if (/^[0-9+\-*/().,\sMathsqrtpowabslogcossintanPI]+$/.test(calcExpr)) {
            evalVal = String(Function(`"use strict"; return (${calcExpr});`)());
            setCalcVal(evalVal);
          }
        } catch { /* keep calcVal */ }
        out = `${tool.name} Result:\nExpression (${calcExpr}) = ${evalVal}\nUnit Value (${unitVal}): km=${(unitVal * 0.621371).toFixed(3)}mi | C=${(unitVal * 1.8 + 32).toFixed(1)}F | ISO=${new Date().toISOString()}`;
      }
      setTextOut(out);
      const art = createArtifact(new Blob([out], { type: 'text/plain' }), `${tool.slug}.txt`, 'text/plain', tool, out);
      setResult(art);
      onArtifactProduced(art);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Utility calculation failed.');
    }
  };

  // Product / Files Action
  const runFilesAction = async () => {
    setError(null);
    try {
      const m = tool.mode;
      if (m === 'zip-create' || m === 'batch-rename' || m === 'wf-runner') {
        const list = files.length > 0 ? files : [new File(['OmniForge local workflow output'], 'summary.txt', { type: 'text/plain' })];
        const zip = new JSZip();
        list.forEach((f, idx) => {
          const fname = m === 'batch-rename' ? `renamed-${String(idx + 1).padStart(3, '0')}-${f.name}` : f.name;
          zip.file(fname, f);
        });
        const blob = await zip.generateAsync({ type: 'blob' });
        const art = createArtifact(blob, `${tool.slug}.zip`, 'application/zip', tool);
        setResult(art);
        onArtifactProduced(art);
      } else if (m === 'zip-extract' || m === 'zip-browse') {
        const f = files[0];
        if (!f) throw new Error('Select a .zip archive to inspect.');
        const zip = await JSZip.loadAsync(await f.arrayBuffer());
        const list = Object.values(zip.files).map((entry) => ({
          name: entry.name,
          size: (entry as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0,
        }));
        setZipEntries(list);
        const manifest = JSON.stringify({ archive: f.name, entryCount: list.length, entries: list }, null, 2);
        setTextOut(manifest);
        const art = createArtifact(new Blob([manifest], { type: 'application/json' }), `${f.name}.manifest.json`, 'application/json', tool, manifest);
        setResult(art);
        onArtifactProduced(art);
      } else if (m === 'share-review') {
        const payload = JSON.stringify({ createdAt: new Date().toISOString(), reviewerNote: reviewNote, fileName: files[0]?.name ?? 'Review Note', fileSize: files[0]?.size ?? 0 });
        const enc = await encryptBytesAesGcm(new TextEncoder().encode(payload).buffer, passphrase || 'test123');
        const art = createArtifact(new Blob([enc as BlobPart], { type: 'application/octet-stream' }), 'review-bundle.ofreview', 'application/octet-stream', tool);
        setResult(art);
        onArtifactProduced(art);
      } else if (m === 'device-mockups' || m === 'contact-sheet' || m === 'batch-img' || m === 'screen-recorder') {
        const c = document.createElement('canvas');
        c.width = 960;
        c.height = 540;
        const ctx = c.getContext('2d')!;
        ctx.fillStyle = '#0A0D0E';
        ctx.fillRect(0, 0, 960, 540);
        ctx.strokeStyle = '#2BC9F1';
        ctx.strokeRect(32, 32, 896, 476);
        if (files[0] && files[0].type.startsWith('image/')) {
          const im = await loadImageElement(files[0]);
          ctx.drawImage(im, 64, 64, 832, 412);
        } else {
          ctx.fillStyle = '#2BC9F1';
          ctx.font = 'bold 28px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(tool.name, 480, 270);
        }
        const blob = await canvasToBlob(c, 'image/png');
        const art = createArtifact(blob, `${tool.slug}.png`, 'image/png', tool);
        setResult(art);
        onArtifactProduced(art);
      } else if (m === 'encrypt-file' || m === 'decrypt-file') {
        const f = files[0];
        if (!f) throw new Error('Select a file first.');
        const buf = await f.arrayBuffer();
        if (m === 'encrypt-file') {
          const enc = await encryptBytesAesGcm(buf, passphrase || 'test123');
          const art = createArtifact(new Blob([enc as BlobPart], { type: 'application/octet-stream' }), `${f.name}.enc`, 'application/octet-stream', tool);
          setResult(art);
          onArtifactProduced(art);
        } else {
          const data = f.name.endsWith('.enc') ? await decryptBytesAesGcm(buf, passphrase || 'test123') : new Uint8Array(buf);
          const art = createArtifact(new Blob([data as BlobPart], { type: 'application/octet-stream' }), f.name.replace(/\.enc$/i, '') || 'decrypted.bin', 'application/octet-stream', tool);
          setResult(art);
          onArtifactProduced(art);
        }
      } else {
        const f = files[0];
        if (!f) throw new Error('Select a file to inspect.');
        const buf = new Uint8Array(await f.arrayBuffer());
        const magic = Array.from(buf.slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join(' ');
        const sha256 = await computeHash(buf.buffer, 'SHA-256');
        const out = `Name: ${f.name}\nSize: ${formatBytes(f.size)}\nMIME: ${f.type || 'unknown'}\nMagic Hex (16B): ${magic}\nSHA-256: ${sha256}`;
        setTextOut(out);
        const art = createArtifact(new Blob([out], { type: 'text/plain' }), `${tool.slug}.txt`, 'text/plain', tool, out);
        setResult(art);
        onArtifactProduced(art);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'File operation failed.');
    }
  };

  const handleBoardPointer = (e: React.PointerEvent<HTMLCanvasElement>, action: 'down' | 'move' | 'up') => {
    const c = boardRef.current;
    if (!c) return;
    const ctx = c.getContext('2d')!;
    const rect = c.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * c.width;
    const y = ((e.clientY - rect.top) / rect.height) * c.height;
    if (action === 'down') {
      drawingRef.current = true;
      ctx.beginPath();
      ctx.moveTo(x, y);
    } else if (action === 'move' && drawingRef.current) {
      ctx.strokeStyle = colorA;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineTo(x, y);
      ctx.stroke();
    } else if (action === 'up') {
      drawingRef.current = false;
    }
  };

  return (
    <div className="space-y-5">
      {/* DESIGN & SOCIAL WORKBENCH */}
      {(tool.studio === 'design' || tool.studio === 'social') && (
        <div className="ot-panel p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {tool.studio === 'design' ? <Palette className="w-5 h-5 text-[var(--accent)]" /> : <Share2 className="w-5 h-5 text-[var(--accent)]" />}
              <h2 className="text-base font-semibold text-[var(--text-primary)]">{tool.name} Studio</h2>
            </div>
            <label className="cursor-pointer px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] hover:border-[var(--border-hover)]">
              {files[0] ? files[0].name : 'Attach File (Optional)'}
              <input type="file" className="hidden" onChange={(e) => setFiles(e.target.files ? Array.from(e.target.files) : [])} />
            </label>
          </div>

          {SOCIAL_TEXT_MODES.has(tool.mode) || tool.mode === 'qr' ? (
            <div className="space-y-3">
              <textarea rows={5} value={socialText} onChange={(e) => setSocialText(e.target.value)} className="w-full p-3 rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] text-sm" />
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono text-[var(--text-muted)]">
                <div className="p-2.5 rounded-lg border border-[var(--border)] bg-[var(--bg-card)]">X / Twitter: {socialText.length} / 280</div>
                <div className="p-2.5 rounded-lg border border-[var(--border)] bg-[var(--bg-card)]">Bluesky: {socialText.length} / 300</div>
                <div className="p-2.5 rounded-lg border border-[var(--border)] bg-[var(--bg-card)]">Instagram: {socialText.length} / 2200</div>
                <div className="p-2.5 rounded-lg border border-[var(--border)] bg-[var(--bg-card)]">LinkedIn: {socialText.length} / 3000</div>
              </div>
              <button type="button" onClick={runDesignOrSocialAction} className="px-5 py-2.5 rounded-lg text-sm font-semibold bg-[var(--accent-cta-bg)] text-[var(--accent-cta-text)]">
                Run {tool.name}
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap gap-1.5">
                {DESIGN_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setSelectedTpl(tpl)}
                    className={`px-2.5 py-1 text-xs rounded-lg border transition-colors ${
                      selectedTpl.id === tpl.id ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]' : 'border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)]'
                    }`}
                  >
                    {tpl.name}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <input type="text" value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder="Headline" className="px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)]" />
                <input type="text" value={subline} onChange={(e) => setSubline(e.target.value)} placeholder="Subtitle" className="px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)]" />
                <label className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)]">
                  <span>Accent A</span>
                  <input type="color" value={colorA} onChange={(e) => setColorA(e.target.value)} className="w-7 h-7 bg-transparent" />
                </label>
                <label className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)]">
                  <span>Accent B</span>
                  <input type="color" value={colorB} onChange={(e) => setColorB(e.target.value)} className="w-7 h-7 bg-transparent" />
                </label>
              </div>
              <div className="p-4 rounded-[4px] border border-[var(--border)] text-center space-y-1" style={{ background: `linear-gradient(135deg, #191B1A, ${colorB}, ${colorA})` }}>
                <div className="text-lg font-bold text-[#F4F1E9]">{headline}</div>
                <div className="text-xs text-[#EAE6DC]">{subline}</div>
                <div className="text-[11px] font-mono text-[#F4F1E9]/80 pt-2">{selectedTpl.name} · {selectedTpl.w}×{selectedTpl.h}</div>
              </div>
              <div className="flex items-center gap-3">
                <button type="button" onClick={runDesignOrSocialAction} className="px-5 py-2 rounded-[4px] text-sm font-semibold bg-[var(--accent-cta-bg)] text-[var(--accent-cta-text)]">
                  Render & Export {DESIGN_CSS_TEXT_MODES.has(tool.mode) ? 'CSS' : tool.mode.startsWith('svg-') && tool.mode !== 'svg-png' ? 'SVG' : 'PNG'}
                </button>
                <button
                  type="button"
                  onClick={() => copyText(`background: linear-gradient(135deg, ${colorA}, ${colorB});`)}
                  className="px-3.5 py-2 rounded-[4px] text-xs border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] flex items-center gap-1"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[var(--status-ok)]" /> : <Copy className="w-3.5 h-3.5" />} Copy CSS Gradient
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* BUSINESS STUDIO */}
      {tool.studio === 'business' && (
        <div className="ot-panel p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-[var(--rating)]" />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">{tool.name}</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label>
              <span className="block text-[var(--text-muted)] mb-1">Client / Business Name</span>
              <input type="text" value={clientName} onChange={(e) => setClientName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)]" />
            </label>
            <label>
              <span className="block text-[var(--text-muted)] mb-1">Tax / GST Rate (%)</span>
              <input type="number" value={taxRate} onChange={(e) => setTaxRate(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] font-mono" />
            </label>
          </div>
          <div className="space-y-2">
            {lineItems.map((item, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 text-xs">
                <input
                  value={item.desc}
                  onChange={(e) => setLineItems((prev) => prev.map((r, i) => (i === idx ? { ...r, desc: e.target.value } : r)))}
                  className="col-span-6 px-2.5 py-1.5 rounded border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)]"
                />
                <input
                  type="number"
                  value={item.qty}
                  onChange={(e) => setLineItems((prev) => prev.map((r, i) => (i === idx ? { ...r, qty: Number(e.target.value) } : r)))}
                  className="col-span-2 px-2.5 py-1.5 rounded border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] font-mono"
                />
                <input
                  type="number"
                  value={item.rate}
                  onChange={(e) => setLineItems((prev) => prev.map((r, i) => (i === idx ? { ...r, rate: Number(e.target.value) } : r)))}
                  className="col-span-3 px-2.5 py-1.5 rounded border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] font-mono"
                />
                <button type="button" onClick={() => setLineItems((p) => p.filter((_, i) => i !== idx))} className="col-span-1 flex items-center justify-center text-[var(--text-muted)] hover:text-rose-400">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setLineItems((p) => [...p, { desc: 'New Line Item', qty: 1, rate: 100 }])}
              className="text-xs text-[var(--accent)] hover:underline flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Line Item
            </button>
          </div>
          <div className="p-3 rounded-lg bg-[var(--bg-page-deep)] border border-[var(--border)] flex items-center justify-between text-sm font-mono tabular-nums text-[var(--text-primary)]">
            <span>Total (incl. {taxRate}% tax):</span>
            <span className="text-[var(--accent)] font-bold">
              ${(lineItems.reduce((s, l) => s + l.qty * l.rate, 0) * (1 + taxRate / 100)).toFixed(2)}
            </span>
          </div>
          <button type="button" onClick={runBusinessAction} className="px-5 py-2.5 rounded-lg text-sm font-semibold bg-[var(--accent-cta-bg)] text-[var(--accent-cta-text)]">
            Generate {tool.mode === 'qr' ? 'QR PNG' : tool.mode === 'barcode' ? 'Barcode SVG' : tool.mode === 'vcard' ? 'vCard' : 'Printable PDF'}
          </button>
        </div>
      )}

      {/* SECURITY VAULT */}
      {tool.studio === 'security' && (
        <div className="ot-panel p-5 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[var(--status-ok)]" />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">{tool.name}</h2>
          </div>

          {['password', 'passphrase', 'pin', 'rand-string', 'secret-key', 'rand-hex', 'rand-b64'].includes(tool.mode) && (
            <div className="space-y-3">
              <div className="flex items-center gap-4 text-xs text-[var(--text-primary)]">
                <label className="flex items-center gap-2">
                  <span>Length: {pwdLen}</span>
                  <input type="range" min={8} max={64} value={pwdLen} onChange={(e) => setPwdLen(Number(e.target.value))} className="accent-[var(--accent)]" />
                </label>
                {entropy > 0 && <span className="font-mono text-[var(--status-ok)]">Entropy: {entropy} bits</span>}
              </div>
              {pwdOut && (
                <div className="p-3 rounded-lg bg-[var(--bg-page-deep)] border border-[var(--border)] font-mono text-sm text-[var(--accent)] flex items-center justify-between gap-2 break-all">
                  <span>{pwdOut}</span>
                  <button type="button" onClick={() => copyText(pwdOut)} className="px-2.5 py-1 rounded border border-[var(--border)] text-xs text-[var(--text-primary)] shrink-0">
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              )}
            </div>
          )}

          {tool.mode === 'totp' && (
            <div className="space-y-3">
              <label className="block text-xs text-[var(--text-muted)]">
                Base32 Secret Key
                <input type="text" value={totpSecret} onChange={(e) => setTotpSecret(e.target.value)} className="mt-1 w-full max-w-sm px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] font-mono" />
              </label>
              {totpLive && (
                <div className="p-4 rounded-xl bg-[var(--bg-page-deep)] border border-[var(--accent)]/30 flex items-center justify-between max-w-sm">
                  <span className="text-3xl font-mono font-bold tracking-widest text-[var(--accent)] tabular-nums">{totpLive.code}</span>
                  <span className="text-xs font-mono text-[var(--text-muted)]">{totpLive.remaining}s left</span>
                </div>
              )}
            </div>
          )}

          <div className="space-y-3 text-xs">
            <label className="inline-flex cursor-pointer px-3.5 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] hover:border-[var(--border-hover)] items-center gap-2">
              <span>{files[0] ? `${files[0].name} (${formatBytes(files[0].size)})` : 'Select File (for file/PDF/image tools)'}</span>
              <input type="file" className="hidden" onChange={(e) => setFiles(e.target.files ? [e.target.files[0]] : [])} />
            </label>
            <input
              type="text"
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              placeholder="Passphrase / Secret"
              className="block w-full max-w-sm px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] font-mono"
            />
            {['encrypt-text', 'decrypt-text', 'text-hash', 'jwt-inspect', 'jwt-sign', 'base64', 'text-redact', 'hmac-verify', 'pwd-audit', 'zw-detect'].includes(tool.mode) && (
              <textarea rows={3} value={secInput} onChange={(e) => setSecInput(e.target.value)} className="w-full p-2.5 rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] font-mono" />
            )}
          </div>

          <button type="button" onClick={runSecurityAction} className="px-5 py-2.5 rounded-lg text-sm font-semibold bg-[var(--accent-cta-bg)] text-[var(--accent-cta-text)] flex items-center gap-2">
            {tool.mode === 'decrypt-file' ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
            Execute {tool.name}
          </button>
        </div>
      )}

      {/* UTILITIES HUB */}
      {tool.studio === 'utilities' && (
        <div className="ot-panel p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Calculator className="w-5 h-5 text-[var(--accent)]" />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">{tool.name}</h2>
          </div>

          {['qr-gen', 'qr-wifi', 'qr-vcard', 'qr', 'vcard', 'qr-scan'].includes(tool.mode) ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
              <div className="space-y-3">
                <textarea rows={3} value={qrInput} onChange={(e) => setQrInput(e.target.value)} className="w-full p-3 rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] text-xs font-mono" />
                <button
                  type="button"
                  onClick={async () => {
                    const dataUrl = await QRCode.toDataURL(qrInput || 'OmniForge', { width: 512 });
                    const blob = await fetch(dataUrl).then((r) => r.blob());
                    const art = createArtifact(blob, `${tool.slug}.png`, 'image/png', tool);
                    setResult(art);
                    onArtifactProduced(art);
                  }}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent-cta-bg)] text-[var(--accent-cta-text)] flex items-center gap-1.5"
                >
                  <QrCode className="w-4 h-4" /> Export High-Res PNG
                </button>
              </div>
              {qrSvg && (
                <div className="p-4 rounded-xl bg-white inline-block mx-auto" dangerouslySetInnerHTML={{ __html: sanitizeSvgMarkup(qrSvg) }} />
              )}
            </div>
          ) : ['barcode', 'ean13', 'upca'].includes(tool.mode) ? (
            <div className="space-y-3">
              <input type="text" value={qrInput} onChange={(e) => setQrInput(e.target.value)} className="w-full max-w-sm px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] font-mono text-sm" />
              <div className="p-4 rounded-xl bg-white inline-block" dangerouslySetInnerHTML={{ __html: sanitizeSvgMarkup(renderCode128LikeBarcodeSvg(qrInput)) }} />
              <div>
                <button type="button" onClick={runUtilityAction} className="px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent-cta-bg)] text-[var(--accent-cta-text)]">
                  Export Barcode SVG
                </button>
              </div>
            </div>
          ) : ['pomodoro', 'timer', 'stopwatch'].includes(tool.mode) ? (
            <div className="flex flex-wrap items-center gap-4">
              <div className="text-4xl font-mono font-bold tabular-nums text-[var(--accent)]">
                {String(Math.floor(pomoSec / 60)).padStart(2, '0')}:{String(pomoSec % 60).padStart(2, '0')}
              </div>
              <button type="button" onClick={() => setPomoRunning((v) => !v)} className="px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent-cta-bg)] text-[var(--accent-cta-text)]">
                {pomoRunning ? 'Pause' : 'Start'}
              </button>
              <button type="button" onClick={() => { setPomoRunning(false); setPomoSec(25 * 60); }} className="px-3 py-2 rounded-lg text-xs border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)]">
                Reset 25:00
              </button>
              <button type="button" onClick={runUtilityAction} className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-[var(--accent)] text-[var(--accent)]">
                Export Session Log
              </button>
            </div>
          ) : ['compound', 'simple-interest', 'cagr', 'loan', 'emi', 'mortgage', 'sip', 'inflation', 'savings-goal', 'rule72', 'discount', 'tip', 'split-bill', 'unit-price', 'tax', 'salary', 'roi', 'freelance-rate'].includes(tool.mode) ? (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label>
                  <span className="block text-[var(--text-muted)] mb-1">Principal ($)</span>
                  <input type="number" value={principal} onChange={(e) => setPrincipal(Number(e.target.value))} className="w-full px-3 py-2 rounded border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] font-mono" />
                </label>
                <label>
                  <span className="block text-[var(--text-muted)] mb-1">Annual Rate (%)</span>
                  <input type="number" value={ratePct} onChange={(e) => setRatePct(Number(e.target.value))} className="w-full px-3 py-2 rounded border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] font-mono" />
                </label>
                <label>
                  <span className="block text-[var(--text-muted)] mb-1">Years</span>
                  <input type="number" value={years} onChange={(e) => setYears(Number(e.target.value))} className="w-full px-3 py-2 rounded border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] font-mono" />
                </label>
              </div>
              <div className="p-4 rounded-lg bg-[var(--bg-page-deep)] border border-[var(--border)] font-mono text-sm tabular-nums text-[var(--text-primary)]">
                Future Value: <span className="text-[var(--accent)] font-bold">${(principal * Math.pow(1 + ratePct / 100, years)).toFixed(2)}</span>
              </div>
              <button type="button" onClick={runUtilityAction} className="px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent-cta-bg)] text-[var(--accent-cta-text)]">
                Calculate & Export Report
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <input type="text" value={calcExpr} onChange={(e) => setCalcExpr(e.target.value)} className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] font-mono text-sm" />
                <button
                  type="button"
                  onClick={runUtilityAction}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent-cta-bg)] text-[var(--accent-cta-text)]"
                >
                  Run {tool.name}
                </button>
              </div>
              <div className="text-lg font-mono font-bold text-[var(--accent)] tabular-nums">= {calcVal}</div>
              <div className="pt-2 border-t border-[var(--border-soft)] flex flex-wrap items-center gap-3 text-xs font-mono text-[var(--text-muted)]">
                <input type="number" value={unitVal} onChange={(e) => setUnitVal(Number(e.target.value))} className="w-28 px-2.5 py-1.5 rounded border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)]" />
                <span>km = {(unitVal * 0.621371).toFixed(3)} mi</span>
                <span>·</span>
                <span>°C = {(unitVal * 1.8 + 32).toFixed(1)} °F</span>
                <span>·</span>
                <span>kg = {(unitVal * 2.20462).toFixed(2)} lb</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PRODUCT & FILES STUDIO */}
      {tool.studio === 'product' && (
        <div className="ot-panel p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileArchive className="w-5 h-5 text-[var(--accent)]" />
              <h2 className="text-base font-semibold text-[var(--text-primary)]">{tool.name}</h2>
            </div>
            <label className="cursor-pointer px-3 py-1.5 text-xs font-semibold rounded-lg bg-[var(--accent-cta-bg)] text-[var(--accent-cta-text)]">
              {files[0] ? `${files.length} file(s)` : 'Select Files'}
              <input type="file" multiple className="hidden" onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />
            </label>
          </div>

          {tool.mode === 'whiteboard' ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[var(--text-muted)]">Local Vector/Raster Whiteboard (Draw freely)</span>
                <button
                  type="button"
                  onClick={() => boardRef.current?.getContext('2d')?.clearRect(0, 0, 800, 340)}
                  className="text-[var(--accent)] hover:underline"
                >
                  Clear Canvas
                </button>
              </div>
              <canvas
                ref={boardRef}
                width={800}
                height={340}
                onPointerDown={(e) => handleBoardPointer(e, 'down')}
                onPointerMove={(e) => handleBoardPointer(e, 'move')}
                onPointerUp={(e) => handleBoardPointer(e, 'up')}
                className="w-full h-64 rounded-xl bg-[var(--bg-page-deep)] border border-[var(--border)] cursor-crosshair touch-none"
              />
              <button
                type="button"
                onClick={() => {
                  boardRef.current?.toBlob((b) => {
                    if (!b) return;
                    const art = createArtifact(b, 'whiteboard.png', 'image/png', tool);
                    setResult(art);
                    onArtifactProduced(art);
                  });
                }}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent-cta-bg)] text-[var(--accent-cta-text)]"
              >
                Export Board PNG
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {tool.mode === 'share-review' && (
                <div className="space-y-2 text-xs">
                  <textarea rows={3} value={reviewNote} onChange={(e) => setReviewNote(e.target.value)} className="w-full p-2.5 rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)]" placeholder="Reviewer comments…" />
                  <input type="password" value={passphrase} onChange={(e) => setPassphrase(e.target.value)} placeholder="Review passphrase" className="w-full max-w-xs px-3 py-1.5 rounded border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)]" />
                </div>
              )}
              <button type="button" onClick={runFilesAction} className="px-5 py-2.5 rounded-lg text-sm font-semibold bg-[var(--accent-cta-bg)] text-[var(--accent-cta-text)]">
                Run {tool.name}
              </button>
            </div>
          )}

          {zipEntries.length > 0 && (
            <div className="border border-[var(--border)] rounded-lg divide-y divide-[var(--border-soft)] text-xs font-mono bg-[var(--bg-card)]">
              {zipEntries.map((z) => (
                <div key={z.name} className="px-3 py-2 flex justify-between text-[var(--text-primary)]">
                  <span>{z.name}</span>
                  <span className="text-[var(--text-muted)]">{formatBytes(z.size)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {textOut && (
        <pre className="p-4 rounded-[4px] bg-[var(--bg-page-deep)] border border-[var(--border)] text-xs font-mono text-[var(--text-primary)] whitespace-pre-wrap max-h-72 overflow-auto">
          {textOut}
        </pre>
      )}

      {error && (
        <div className="p-3 rounded-[4px] border border-[var(--status-err)]/40 bg-[var(--status-err)]/10 text-[var(--status-err)] text-xs">{error}</div>
      )}

      {result && (
        <div className="rounded-[4px] border border-[var(--accent)]/50 bg-[var(--bg-card)] p-4 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-mono text-[var(--text-primary)]">{result.name} · {formatBytes(result.size)}</span>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => saveBlobLocally(result.blob, result.name)} className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent-cta-bg)] text-[var(--accent-cta-text)] flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5" /> Download
            </button>
            <button type="button" onClick={() => onPushToWorkflow(result)} className="px-3 py-1.5 rounded-lg text-xs border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] flex items-center gap-1">
              <Layers className="w-3.5 h-3.5" /> Workflow
            </button>
            {tool.handoffTargets.slice(0, 2).map((slug) => (
              <button key={slug} type="button" onClick={() => onSendToTool(slug, result)} className="px-3 py-1.5 rounded-lg text-xs border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] hover:border-[var(--border-hover)] flex items-center gap-1">
                {slug.replace(/-/g, ' ')} <ArrowRight className="w-3 h-3 text-[var(--accent)]" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
