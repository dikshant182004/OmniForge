// Pure client-side binary GIF89a encoder & ICO container builder (zero external deps)

function lzwEncode(minCodeSize: number, indices: Uint8Array): Uint8Array {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;
  const table = new Map<string, number>();

  const resetTable = () => {
    table.clear();
    for (let i = 0; i < clearCode; i++) table.set(String(i), i);
    codeSize = minCodeSize + 1;
    nextCode = eoiCode + 1;
  };

  resetTable();

  const bytes: number[] = [];
  let bitBuf = 0;
  let bitCount = 0;

  const pushCode = (code: number) => {
    bitBuf |= code << bitCount;
    bitCount += codeSize;
    while (bitCount >= 8) {
      bytes.push(bitBuf & 0xff);
      bitBuf >>= 8;
      bitCount -= 8;
    }
  };

  pushCode(clearCode);
  let prefix = String(indices[0] ?? 0);

  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const combined = `${prefix},${k}`;
    if (table.has(combined)) {
      prefix = combined;
    } else {
      pushCode(table.get(prefix)!);
      if (nextCode < 4096) {
        table.set(combined, nextCode++);
        if (nextCode > (1 << codeSize) && codeSize < 12) codeSize++;
      } else {
        pushCode(clearCode);
        resetTable();
      }
      prefix = String(k);
    }
  }
  pushCode(table.get(prefix)!);
  pushCode(eoiCode);
  if (bitCount > 0) bytes.push(bitBuf & 0xff);

  // Split into LZW sub-blocks (max 255 bytes each)
  const out: number[] = [minCodeSize];
  for (let i = 0; i < bytes.length; i += 255) {
    const chunk = bytes.slice(i, i + 255);
    out.push(chunk.length, ...chunk);
  }
  out.push(0); // block terminator
  return new Uint8Array(out);
}

/**
 * Encodes canvas frames into a real animated GIF89a Blob using a 6x6x6 web-safe RGB + grayscale 256-color table.
 */
export function encodeCanvasFramesToGif(canvases: HTMLCanvasElement[], delayCentisec = 12): Blob {
  if (canvases.length === 0) throw new Error('No frames provided for GIF encoding.');
  const w = Math.min(480, canvases[0].width || 320);
  const h = Math.min(360, Math.round((w / (canvases[0].width || 320)) * (canvases[0].height || 240)));

  // Build 256-color global palette: 216 (6x6x6) RGB cube + 40 grays
  const palette = new Uint8Array(256 * 3);
  let pi = 0;
  for (let r = 0; r < 6; r++) {
    for (let g = 0; g < 6; g++) {
      for (let b = 0; b < 6; b++) {
        palette[pi++] = r * 51;
        palette[pi++] = g * 51;
        palette[pi++] = b * 51;
      }
    }
  }
  for (let i = 0; i < 40; i++) {
    const v = Math.round((i / 39) * 255);
    palette[pi++] = v;
    palette[pi++] = v;
    palette[pi++] = v;
  }

  const out: number[] = [];
  const pushStr = (s: string) => {
    for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i));
  };
  const pushU16 = (v: number) => {
    out.push(v & 0xff, (v >> 8) & 0xff);
  };

  // GIF89a Header + Logical Screen Descriptor
  pushStr('GIF89a');
  pushU16(w);
  pushU16(h);
  out.push(0xf7, 0x00, 0x00); // Global color table flag=1, 8-bit color, size=7 (256 colors)
  for (let i = 0; i < palette.length; i++) out.push(palette[i]);

  // NETSCAPE2.0 looping application extension
  out.push(0x21, 0xff, 0x0b);
  pushStr('NETSCAPE2.0');
  out.push(0x03, 0x01, 0x00, 0x00, 0x00);

  const tmp = document.createElement('canvas');
  tmp.width = w;
  tmp.height = h;
  const tctx = tmp.getContext('2d')!;

  for (const frameCanvas of canvases) {
    tctx.clearRect(0, 0, w, h);
    tctx.fillStyle = '#0A0D0E';
    tctx.fillRect(0, 0, w, h);
    tctx.drawImage(frameCanvas, 0, 0, w, h);
    const data = tctx.getImageData(0, 0, w, h).data;
    const indices = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const r = data[i * 4];
      const g = data[i * 4 + 1];
      const b = data[i * 4 + 2];
      const rq = Math.min(5, Math.round(r / 51));
      const gq = Math.min(5, Math.round(g / 51));
      const bq = Math.min(5, Math.round(b / 51));
      indices[i] = rq * 36 + gq * 6 + bq;
    }

    // Graphic Control Extension
    out.push(0x21, 0xf9, 0x04, 0x00);
    pushU16(delayCentisec);
    out.push(0x00, 0x00);

    // Image Descriptor
    out.push(0x2c);
    pushU16(0);
    pushU16(0);
    pushU16(w);
    pushU16(h);
    out.push(0x00);

    const compressed = lzwEncode(8, indices);
    for (let i = 0; i < compressed.length; i++) out.push(compressed[i]);
  }

  out.push(0x3b); // GIF Trailer
  return new Blob([new Uint8Array(out)], { type: 'image/gif' });
}

/**
 * Wraps a canvas into a valid Windows ICO binary embedding a 64x64 PNG frame.
 */
export async function canvasToIcoBlob(srcCanvas: HTMLCanvasElement): Promise<Blob> {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(srcCanvas, 0, 0, 64, 64);
  const pngBlob = await new Promise<Blob>((res, rej) =>
    c.toBlob((b) => (b ? res(b) : rej(new Error('PNG export failed'))), 'image/png')
  );
  const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());

  // ICO Header (6 bytes) + 1 ICONDIRENTRY (16 bytes) + PNG payload
  const out = new Uint8Array(22 + pngBytes.length);
  const view = new DataView(out.buffer);
  view.setUint16(0, 0, true); // Reserved
  view.setUint16(2, 1, true); // Type 1 = ICO
  view.setUint16(4, 1, true); // Count = 1
  out[6] = 64; // width
  out[7] = 64; // height
  out[8] = 0; // colors
  out[9] = 0; // reserved
  view.setUint16(10, 1, true); // planes
  view.setUint16(12, 32, true); // bpp
  view.setUint32(14, pngBytes.length, true); // size
  view.setUint32(18, 22, true); // offset
  out.set(pngBytes, 22);
  return new Blob([out], { type: 'image/x-icon' });
}
