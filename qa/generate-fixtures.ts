import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';
import JSZip from 'jszip';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const FIXTURES_DIR = path.resolve(process.cwd(), 'qa/fixtures');
fs.mkdirSync(FIXTURES_DIR, { recursive: true });

// Standard PDF 1.4 RC4-40 (R=2) password encryptor so pdfjs-dist unlocks it cleanly with password "test123"
function buildEncryptedPdf(userPass: string, textBody: string): Uint8Array {
  const PAD = Buffer.from('28bf4e5e4e758a4164004e56fffa01082e2e00b6d0683e802f0ca9fe6453697a', 'hex');
  const padPass = (p: string) => {
    const b = Buffer.from(p, 'latin1');
    return b.length >= 32 ? b.subarray(0, 32) : Buffer.concat([b, PAD.subarray(0, 32 - b.length)]);
  };
  const rc4 = (key: Buffer, data: Buffer) => {
    const s = new Uint8Array(256);
    for (let i = 0; i < 256; i++) s[i] = i;
    let j = 0;
    for (let i = 0; i < 256; i++) {
      j = (j + s[i] + key[i % key.length]) & 255;
      [s[i], s[j]] = [s[j], s[i]];
    }
    const out = Buffer.alloc(data.length);
    let i = 0;
    j = 0;
    for (let k = 0; k < data.length; k++) {
      i = (i + 1) & 255;
      j = (j + s[i]) & 255;
      [s[i], s[j]] = [s[j], s[i]];
      out[k] = data[k] ^ s[(s[i] + s[j]) & 255];
    }
    return out;
  };

  const fileId = Buffer.from('0123456789abcdef0123456789abcdef', 'hex');
  const ownerPadded = padPass(userPass);
  const ownerHash = crypto.createHash('md5').update(ownerPadded).digest().subarray(0, 5);
  const O = rc4(ownerHash, padPass(userPass));
  const P = -4; // Print/Modify flags
  const pBuf = Buffer.alloc(4);
  pBuf.writeInt32LE(P, 0);

  const encKey = crypto
    .createHash('md5')
    .update(padPass(userPass))
    .update(O)
    .update(pBuf)
    .update(fileId)
    .digest()
    .subarray(0, 5);
  const U = rc4(encKey, PAD);

  const objKey = (objNum: number, genNum = 0) => {
    const numBuf = Buffer.alloc(5);
    numBuf[0] = objNum & 0xff;
    numBuf[1] = (objNum >> 8) & 0xff;
    numBuf[2] = (objNum >> 16) & 0xff;
    numBuf[3] = genNum & 0xff;
    numBuf[4] = (genNum >> 8) & 0xff;
    return crypto.createHash('md5').update(encKey).update(numBuf).digest().subarray(0, 10);
  };

  const streamPlain = Buffer.from(`BT /F1 16 Tf 72 720 Td (${textBody.replace(/[()\\]/g, '')}) Tj ET`, 'latin1');
  const streamEnc = rc4(objKey(4, 0), streamPlain);

  const parts: Buffer[] = [Buffer.from('%PDF-1.4\n', 'latin1')];
  const offsets: number[] = [0];
  let curLen = parts[0].length;
  const pushObj = (id: number, body: Buffer) => {
    offsets[id] = curLen;
    const head = Buffer.from(`${id} 0 obj\n`, 'latin1');
    const tail = Buffer.from('\nendobj\n', 'latin1');
    parts.push(head, body, tail);
    curLen += head.length + body.length + tail.length;
  };

  pushObj(1, Buffer.from('<< /Type /Catalog /Pages 2 0 R >>', 'latin1'));
  pushObj(2, Buffer.from('<< /Type /Pages /Kids [3 0 R] /Count 1 >>', 'latin1'));
  pushObj(3, Buffer.from('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>', 'latin1'));
  pushObj(4, Buffer.concat([
    Buffer.from(`<< /Length ${streamEnc.length} >>\nstream\n`, 'latin1'),
    streamEnc,
    Buffer.from('\nendstream', 'latin1'),
  ]));
  pushObj(5, Buffer.from('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', 'latin1'));
  pushObj(6, Buffer.from(`<< /Filter /Standard /V 1 /R 2 /O <${O.toString('hex')}> /U <${U.toString('hex')}> /P ${P} >>`, 'latin1'));

  const xrefStart = curLen;
  let xref = `xref\n0 7\n0000000000 65535 f \n`;
  for (let i = 1; i <= 6; i++) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  xref += `trailer\n<< /Size 7 /Root 1 0 R /Encrypt 6 0 R /ID [<${fileId.toString('hex')}> <${fileId.toString('hex')}>] >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  parts.push(Buffer.from(xref, 'latin1'));
  return new Uint8Array(Buffer.concat(parts));
}

async function main() {
  // 1. sample.png (2000x1400 RGB gradient) & sample.jpg & small.png
  const w = 2000;
  const h = 1400;
  const raw = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 3;
      const inBox = x > 500 && x < 1500 && y > 350 && y < 1050;
      raw[idx] = inBox ? 43 : Math.round((x / w) * 60 + ((x * 7 + y) % 15));
      raw[idx + 1] = inBox ? 201 : Math.round((y / h) * 110 + ((x + y * 5) % 15));
      raw[idx + 2] = inBox ? 241 : 90 + ((x ^ y) % 25);
    }
  }
  await sharp(raw, { raw: { width: w, height: h, channels: 3 } }).png({ compressionLevel: 1 }).toFile(path.join(FIXTURES_DIR, 'sample.png'));
  await sharp(raw, { raw: { width: w, height: h, channels: 3 } }).jpeg({ quality: 88 }).toFile(path.join(FIXTURES_DIR, 'sample.jpg'));

  // 2. sample.bmp (160x120 uncompressed 24-bit BMP)
  const bw = 160, bh = 120;
  const rowStride = bw * 3;
  const bmpSize = 54 + rowStride * bh;
  const bmp = Buffer.alloc(bmpSize);
  bmp.write('BM', 0, 'ascii');
  bmp.writeUInt32LE(bmpSize, 2);
  bmp.writeUInt32LE(54, 10);
  bmp.writeUInt32LE(40, 14);
  bmp.writeInt32LE(bw, 18);
  bmp.writeInt32LE(bh, 22);
  bmp.writeUInt16LE(1, 26);
  bmp.writeUInt16LE(24, 28);
  bmp.writeUInt32LE(rowStride * bh, 34);
  for (let i = 54; i < bmpSize; i += 3) {
    bmp[i] = 241; bmp[i + 1] = 201; bmp[i + 2] = 43;
  }
  fs.writeFileSync(path.join(FIXTURES_DIR, 'sample.bmp'), bmp);

  // 3. sample.svg
  fs.writeFileSync(
    path.join(FIXTURES_DIR, 'sample.svg'),
    `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180"><rect width="320" height="180" fill="#12171A"/><circle cx="160" cy="90" r="56" fill="#2BC9F1"/><text x="160" y="96" font-family="sans-serif" font-size="18" text-anchor="middle" fill="#0A0D0E">OmniForge</text></svg>`
  );

  // 4. square.ico (64x64 valid ICO wrapping PNG)
  const iconPng = await sharp({ create: { width: 64, height: 64, channels: 4, background: { r: 43, g: 201, b: 241, alpha: 1 } } }).png().toBuffer();
  const icoBuf = Buffer.alloc(22 + iconPng.length);
  icoBuf.writeUInt16LE(0, 0);
  icoBuf.writeUInt16LE(1, 2);
  icoBuf.writeUInt16LE(1, 4);
  icoBuf[6] = 64; icoBuf[7] = 64;
  icoBuf.writeUInt16LE(1, 10);
  icoBuf.writeUInt16LE(32, 12);
  icoBuf.writeUInt32LE(iconPng.length, 14);
  icoBuf.writeUInt32LE(22, 18);
  iconPng.copy(icoBuf, 22);
  fs.writeFileSync(path.join(FIXTURES_DIR, 'square.ico'), icoBuf);

  // 5. sample.pdf (2 pages selectable text)
  const doc = await PDFDocument.create();
  doc.setTitle('OmniForge QA Sample');
  doc.setAuthor('OmniForge QA');
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= 2; i++) {
    const p = doc.addPage([595, 842]);
    p.drawText(`OmniForge QA Document — Page ${i}`, { x: 48, y: 760, size: 18, font, color: rgb(0.1, 0.15, 0.2) });
    p.drawText(`Deterministic sample fixture content for local verification. Contact qa@example.com`, { x: 48, y: 720, size: 11, font, color: rgb(0.2, 0.25, 0.3) });
  }
  fs.writeFileSync(path.join(FIXTURES_DIR, 'sample.pdf'), await doc.save());

  // 6. encrypted.pdf (password: test123)
  fs.writeFileSync(path.join(FIXTURES_DIR, 'encrypted.pdf'), buildEncryptedPdf('test123', 'Unlocked OmniForge QA Content'));

  // 7. scanned-like.pdf (image-only PDF with zero text layer)
  const scanPng = await sharp({ create: { width: 400, height: 500, channels: 3, background: { r: 240, g: 244, b: 245 } } }).png().toBuffer();
  const scanDoc = await PDFDocument.create();
  const embPng = await scanDoc.embedPng(scanPng);
  const scanPage = scanDoc.addPage([400, 500]);
  scanPage.drawImage(embPng, { x: 0, y: 0, width: 400, height: 500 });
  fs.writeFileSync(path.join(FIXTURES_DIR, 'scanned-like.pdf'), await scanDoc.save());

  // 8. Structured text/data fixtures
  fs.writeFileSync(path.join(FIXTURES_DIR, 'sample.csv'), `id,name,role,revenue,region\n1,Aarav Patel,Founder,4200,APAC\n2,Maya Lin,Designer,3150,NA\n3,Liam OConnor,Engineer,5100,EU\n4,Aarav Patel,Founder,4200,APAC\n5,Elena Rostova,PM,3800,EU\n`);
  fs.writeFileSync(path.join(FIXTURES_DIR, 'sample.tsv'), `id\tname\trole\tscore\n1\tAarav\tFounder\t98\n2\tMaya\tDesigner\t92\n3\tLiam\tEngineer\t95\n`);
  fs.writeFileSync(path.join(FIXTURES_DIR, 'sample.json'), JSON.stringify({ store: { book: [{ title: 'Local-First Craft', price: 29 }, { title: 'Obsidian Tide Systems', price: 39 }], open: true } }, null, 2));
  fs.writeFileSync(path.join(FIXTURES_DIR, 'sample.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<catalog><item id="1"><name>OmniForge</name><tier>local</tier></item><item id="2"><name>Vault</name><tier>pro</tier></item></catalog>\n`);
  fs.writeFileSync(path.join(FIXTURES_DIR, 'sample.yaml'), `name: omniforge\nversion: 2\nfeatures:\n  - offline\n  - zero-uploads\n`);
  fs.writeFileSync(path.join(FIXTURES_DIR, 'sample.sql'), `SELECT id, name, revenue FROM customers WHERE region = 'APAC' ORDER BY revenue DESC LIMIT 10;\n`);
  fs.writeFileSync(path.join(FIXTURES_DIR, 'sample.txt'), `OmniForge local-first toolbox\ncontact@example.com #localfirst @omniforge\n+1 (555) 234-5678 https://omniforge.local/docs?utm_source=qa\nDuplicate line\nDuplicate line\n`);
  fs.writeFileSync(path.join(FIXTURES_DIR, 'sample.md'), `# OmniForge Guide\n\nLocal processing with **zero uploads**.\n\n## Features\n\n- [Docs](https://omniforge.local)\n- Fast WASM & Canvas pipelines\n`);
  fs.writeFileSync(path.join(FIXTURES_DIR, 'sample.eml'), `From: qa@omniforge.local\nTo: dev@omniforge.local\nSubject: QA Fixture Verification\n\nLocal offline test payload.\n`);
  fs.writeFileSync(path.join(FIXTURES_DIR, 'sample.hex'), `4f6d6e69466f726765204f6273696469616e2054696465\n`);

  // 9. Office & ZIP fixtures via JSZip
  const docx = new JSZip();
  docx.file('[Content_Types].xml', `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>`);
  docx.file('word/document.xml', `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>OmniForge DOCX Sample Document</w:t></w:r></w:p></w:body></w:document>`);
  fs.writeFileSync(path.join(FIXTURES_DIR, 'sample.docx'), await docx.generateAsync({ type: 'nodebuffer' }));

  const xlsx = new JSZip();
  xlsx.file('xl/sharedStrings.xml', `<sst><si><t>OmniForge Sheet Revenue</t></si><si><t>4200</t></si></sst>`);
  xlsx.file('xl/worksheets/sheet1.xml', `<worksheet><sheetData><row r="1"><c r="A1"><v>0</v></c></row></sheetData></worksheet>`);
  fs.writeFileSync(path.join(FIXTURES_DIR, 'sample.xlsx'), await xlsx.generateAsync({ type: 'nodebuffer' }));

  const pptx = new JSZip();
  pptx.file('ppt/slides/slide1.xml', `<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:txBody><a:p><a:r><a:t>OmniForge Deck Slide 1</a:t></a:r></a:p></p:txBody></p:sld>`);
  fs.writeFileSync(path.join(FIXTURES_DIR, 'sample.pptx'), await pptx.generateAsync({ type: 'nodebuffer' }));

  const sampleZip = new JSZip();
  sampleZip.file('hello.txt', 'Hello from OmniForge ZIP fixture');
  sampleZip.file('meta.json', '{"fixture":true,"count":3}');
  sampleZip.file('nested/readme.md', '# Nested Entry');
  fs.writeFileSync(path.join(FIXTURES_DIR, 'sample.zip'), await sampleZip.generateAsync({ type: 'nodebuffer' }));

  // 10. Audio & Video fixtures via ffmpeg (2s/3s deterministic streams)
  execFileSync('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2', '-ac', '1', '-ar', '44100', path.join(FIXTURES_DIR, 'sample.wav')], { stdio: 'ignore' });
  execFileSync('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2', '-b:a', '128k', path.join(FIXTURES_DIR, 'sample.mp3')], { stdio: 'ignore' });
  execFileSync('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'testsrc2=size=320x240:rate=15:duration=2', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', path.join(FIXTURES_DIR, 'sample.mp4')], { stdio: 'ignore' });
  execFileSync('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'testsrc2=size=320x240:rate=15:duration=2', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2', '-c:v', 'libvpx', '-c:a', 'libopus', '-shortest', path.join(FIXTURES_DIR, 'sample.webm')], { stdio: 'ignore' });

  // 11. Font fixture (copy local DejaVuSans.ttf)
  fs.copyFileSync('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', path.join(FIXTURES_DIR, 'sample.ttf'));

  console.log('Generated all', fs.readdirSync(FIXTURES_DIR).length, 'QA fixtures in', FIXTURES_DIR);
}

main().catch((e) => { console.error(e); process.exit(1); });
