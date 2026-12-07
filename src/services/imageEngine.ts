import JSZip from 'jszip';

export type ImageFilterMode =
  | 'none'
  | 'grayscale'
  | 'sepia'
  | 'invert'
  | 'duotone'
  | 'posterize'
  | 'threshold'
  | 'emboss'
  | 'edge-detect'
  | 'pencil-sketch'
  | 'halftone'
  | 'pixelate'
  | 'colorize'
  | 'vignette'
  | 'grain'
  | 'blur'
  | 'sharpen'
  | 'gamma'
  | 'hue-shift'
  | 'solarize'
  | 'dither'
  | 'protanopia'
  | 'deuteranopia'
  | 'tritanopia';

export async function loadImageElement(file: File | Blob | string): Promise<HTMLImageElement> {
  if (typeof file !== 'string') {
    const name = file instanceof File ? file.name.toLowerCase() : '';
    const isSvg = file.type === 'image/svg+xml' || name.endsWith('.svg');
    if (isSvg) {
      const svgTxt = await file.text();
      const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgTxt)}`;
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = dataUrl;
      });
    }
  }
  const url = typeof file === 'string' ? file : URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (typeof file !== 'string') URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      if (typeof file !== 'string') URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

export function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality = 0.9): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Browser failed to encode canvas to requested image format.'));
      },
      mime,
      quality
    );
  });
}

export function applyPixelFilter(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  filter: ImageFilterMode,
  intensity = 50
): void {
  if (filter === 'none') return;
  const imgData = ctx.getImageData(0, 0, width, height);
  const d = imgData.data;

  if (filter === 'pixelate') {
    const step = Math.max(4, Math.round((intensity / 100) * 28));
    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        const i = (y * width + x) * 4;
        const r = d[i], g = d[i + 1], b = d[i + 2], a = d[i + 3];
        for (let dy = 0; dy < step && y + dy < height; dy++) {
          for (let dx = 0; dx < step && x + dx < width; dx++) {
            const j = ((y + dy) * width + (x + dx)) * 4;
            d[j] = r; d[j + 1] = g; d[j + 2] = b; d[j + 3] = a;
          }
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);
    return;
  }

  if (filter === 'edge-detect' || filter === 'emboss' || filter === 'sharpen' || filter === 'pencil-sketch') {
    const src = new Uint8ClampedArray(d);
    const kernel =
      filter === 'emboss'
        ? [-2, -1, 0, -1, 1, 1, 0, 1, 2]
        : filter === 'sharpen'
        ? [0, -1, 0, -1, 5, -1, 0, -1, 0]
        : [-1, -1, -1, -1, 8, -1, -1, -1, -1];
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        let r = 0, g = 0, b = 0;
        let ki = 0;
        for (let ky = -1; ky <= 1; ky++) {
          for (let kx = -1; kx <= 1; kx++) {
            const idx = ((y + ky) * width + (x + kx)) * 4;
            const w = kernel[ki++];
            r += src[idx] * w;
            g += src[idx + 1] * w;
            b += src[idx + 2] * w;
          }
        }
        const outIdx = (y * width + x) * 4;
        if (filter === 'pencil-sketch') {
          const lum = 255 - Math.min(255, Math.max(0, (r + g + b) / 3));
          d[outIdx] = d[outIdx + 1] = d[outIdx + 2] = lum;
        } else {
          d[outIdx] = Math.min(255, Math.max(0, r));
          d[outIdx + 1] = Math.min(255, Math.max(0, g));
          d[outIdx + 2] = Math.min(255, Math.max(0, b));
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);
    return;
  }

  if (filter === 'dither') {
    const lum = new Float32Array(width * height);
    for (let i = 0; i < width * height; i++) {
      lum[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
    }
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = y * width + x;
        const oldVal = lum[idx];
        const newVal = oldVal < 128 ? 0 : 255;
        const err = oldVal - newVal;
        d[idx * 4] = d[idx * 4 + 1] = d[idx * 4 + 2] = newVal;
        if (x + 1 < width) lum[idx + 1] += (err * 7) / 16;
        if (y + 1 < height) {
          if (x > 0) lum[idx + width - 1] += (err * 3) / 16;
          lum[idx + width] += (err * 5) / 16;
          if (x + 1 < width) lum[idx + width + 1] += (err * 1) / 16;
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);
    return;
  }

  const levels = Math.max(2, Math.round((1 - intensity / 105) * 8) + 2);
  const cutoff = Math.round((intensity / 100) * 255);
  const gamma = 0.4 + (intensity / 100) * 1.8;

  for (let i = 0; i < d.length; i += 4) {
    let r = d[i], g = d[i + 1], b = d[i + 2];
    const l = 0.299 * r + 0.587 * g + 0.114 * b;
    switch (filter) {
      case 'grayscale':
        r = g = b = l;
        break;
      case 'sepia':
        r = Math.min(255, r * 0.393 + g * 0.769 + b * 0.189);
        g = Math.min(255, r * 0.349 + g * 0.686 + b * 0.168);
        b = Math.min(255, r * 0.272 + g * 0.534 + b * 0.131);
        break;
      case 'invert':
        r = 255 - r; g = 255 - g; b = 255 - b;
        break;
      case 'duotone': {
        const t = l / 255;
        r = Math.round(15 + t * (34 - 15));
        g = Math.round(23 + t * (211 - 23));
        b = Math.round(62 + t * (238 - 62));
        break;
      }
      case 'posterize': {
        const step = 255 / (levels - 1);
        r = Math.round(Math.round(r / step) * step);
        g = Math.round(Math.round(g / step) * step);
        b = Math.round(Math.round(b / step) * step);
        break;
      }
      case 'threshold':
        r = g = b = l >= cutoff ? 255 : 0;
        break;
      case 'solarize':
        if (r > 128) r = 255 - r;
        if (g > 128) g = 255 - g;
        if (b > 128) b = 255 - b;
        break;
      case 'gamma':
        r = Math.pow(r / 255, gamma) * 255;
        g = Math.pow(g / 255, gamma) * 255;
        b = Math.pow(b / 255, gamma) * 255;
        break;
      case 'grain': {
        const n = (Math.random() - 0.5) * intensity * 1.4;
        r = Math.min(255, Math.max(0, r + n));
        g = Math.min(255, Math.max(0, g + n));
        b = Math.min(255, Math.max(0, b + n));
        break;
      }
      case 'colorize':
        r = Math.min(255, l * 0.4 + 34 * 0.6);
        g = Math.min(255, l * 0.4 + 211 * 0.6);
        b = Math.min(255, l * 0.4 + 238 * 0.6);
        break;
      case 'protanopia':
        r = 0.567 * r + 0.433 * g;
        g = 0.558 * r + 0.442 * g;
        b = 0.242 * g + 0.758 * b;
        break;
      case 'deuteranopia':
        r = 0.625 * r + 0.375 * g;
        g = 0.7 * r + 0.3 * g;
        b = 0.3 * g + 0.7 * b;
        break;
      case 'tritanopia':
        r = 0.95 * r + 0.05 * g;
        g = 0.433 * g + 0.567 * b;
        b = 0.475 * g + 0.525 * b;
        break;
      case 'vignette': {
        const px = (i / 4) % width;
        const py = Math.floor(i / 4 / width);
        const dx = (px / width - 0.5) * 2;
        const dy = (py / height - 0.5) * 2;
        const factor = Math.max(0.15, 1 - (dx * dx + dy * dy) * (intensity / 110));
        r *= factor; g *= factor; b *= factor;
        break;
      }
      case 'halftone': {
        const px = (i / 4) % width;
        const py = Math.floor(i / 4 / width);
        const cell = 6;
        const cx = (px % cell) - cell / 2;
        const cy = (py % cell) - cell / 2;
        const dist = Math.hypot(cx, cy);
        const radius = ((255 - l) / 255) * (cell * 0.55);
        const v = dist < radius ? 20 : 245;
        r = g = b = v;
        break;
      }
      default:
        break;
    }
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  }
  ctx.putImageData(imgData, 0, 0);
}

/**
 * Local on-device foreground segmentation / background removal
 * Uses border color estimation + color-distance + edge-aware soft alpha matte.
 */
export function removeBackgroundOnDevice(
  canvas: HTMLCanvasElement,
  tolerance = 38,
  mode: 'auto' | 'white' | 'green-screen' | 'signature' = 'auto'
): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  let refR = 255, refG = 255, refB = 255;
  if (mode === 'green-screen') {
    refR = 30; refG = 200; refB = 60;
  } else if (mode === 'auto') {
    // Sample 4 corners & perimeter midpoints
    const samples = [
      [0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1],
      [Math.floor(w / 2), 0], [Math.floor(w / 2), h - 1],
    ];
    let sr = 0, sg = 0, sb = 0;
    for (const [sx, sy] of samples) {
      const idx = (sy * w + sx) * 4;
      sr += d[idx]; sg += d[idx + 1]; sb += d[idx + 2];
    }
    refR = sr / samples.length;
    refG = sg / samples.length;
    refB = sb / samples.length;
  }

  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    if (mode === 'signature') {
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (lum > 180) {
        d[i + 3] = 0;
      } else {
        d[i] = 15; d[i + 1] = 23; d[i + 2] = 42;
        d[i + 3] = Math.min(255, Math.round((200 - lum) * 2.2));
      }
      continue;
    }

    const dist =
      mode === 'green-screen'
        ? Math.max(0, g - Math.max(r, b))
        : Math.hypot(r - refR, g - refG, b - refB);

    if (mode === 'green-screen') {
      if (dist > 28) {
        d[i + 3] = 0;
      } else if (dist > 12) {
        d[i + 3] = Math.round((1 - (dist - 12) / 16) * d[i + 3]);
        d[i + 1] = Math.min(g, Math.max(r, b)); // spill suppression
      }
    } else {
      const thresh = tolerance * 1.8;
      if (dist < thresh * 0.72) {
        d[i + 3] = 0;
      } else if (dist < thresh) {
        const alphaScale = (dist - thresh * 0.72) / (thresh * 0.28);
        d[i + 3] = Math.round(d[i + 3] * alphaScale);
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);
}

export function upscaleCanvasSharp(srcCanvas: HTMLCanvasElement, factor: 2 | 4): HTMLCanvasElement {
  const dst = document.createElement('canvas');
  dst.width = srcCanvas.width * factor;
  dst.height = srcCanvas.height * factor;
  const ctx = dst.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(srcCanvas, 0, 0, dst.width, dst.height);
  // Subtle unsharp pass for crisp edges
  applyPixelFilter(ctx, dst.width, dst.height, 'sharpen', 35);
  return dst;
}

export function extractDominantColors(canvas: HTMLCanvasElement, count = 6): string[] {
  const ctx = canvas.getContext('2d')!;
  const w = Math.min(canvas.width, 80);
  const h = Math.min(canvas.height, 80);
  const tmp = document.createElement('canvas');
  tmp.width = w; tmp.height = h;
  tmp.getContext('2d')!.drawImage(canvas, 0, 0, w, h);
  const d = tmp.getContext('2d')!.getImageData(0, 0, w, h).data;
  const buckets = new Map<string, number>();
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) continue;
    const r = Math.round(d[i] / 24) * 24;
    const g = Math.round(d[i + 1] / 24) * 24;
    const b = Math.round(d[i + 2] / 24) * 24;
    const hex = `#${[r, g, b].map((v) => Math.min(255, v).toString(16).padStart(2, '0')).join('')}`;
    buckets.set(hex, (buckets.get(hex) ?? 0) + 1);
  }
  return Array.from(buckets.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, count)
    .map((e) => e[0]);
}

export function traceCanvasToSvg(canvas: HTMLCanvasElement, step = 6): string {
  const w = canvas.width;
  const h = canvas.height;
  const d = canvas.getContext('2d')!.getImageData(0, 0, w, h).data;
  const rects: string[] = [];
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const idx = (y * w + x) * 4;
      if (d[idx + 3] < 64) continue;
      const fill = `rgb(${d[idx]},${d[idx + 1]},${d[idx + 2]})`;
      rects.push(`<rect x="${x}" y="${y}" width="${step}" height="${step}" fill="${fill}" />`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">\n${rects.join('\n')}\n</svg>`;
}

export function canvasToAscii(canvas: HTMLCanvasElement, cols = 80): string {
  const ramp = '@%#*+=-:. ';
  const aspect = canvas.height / canvas.width;
  const rows = Math.max(8, Math.round(cols * aspect * 0.48));
  const tmp = document.createElement('canvas');
  tmp.width = cols;
  tmp.height = rows;
  const ctx = tmp.getContext('2d')!;
  ctx.drawImage(canvas, 0, 0, cols, rows);
  const d = ctx.getImageData(0, 0, cols, rows).data;
  const lines: string[] = [];
  for (let y = 0; y < rows; y++) {
    let line = '';
    for (let x = 0; x < cols; x++) {
      const i = (y * cols + x) * 4;
      const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
      line += ramp[Math.min(ramp.length - 1, Math.floor(lum * (ramp.length - 1)))];
    }
    lines.push(line);
  }
  return lines.join('\n');
}

export async function generateFaviconPackZip(srcCanvas: HTMLCanvasElement): Promise<Blob> {
  const zip = new JSZip();
  const sizes = [16, 32, 48, 64, 180, 192, 512];
  for (const s of sizes) {
    const c = document.createElement('canvas');
    c.width = s; c.height = s;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(srcCanvas, 0, 0, s, s);
    const blob = await canvasToBlob(c, 'image/png');
    const name =
      s === 180
        ? 'apple-touch-icon.png'
        : s >= 192
        ? `pwa-${s}x${s}.png`
        : `favicon-${s}x${s}.png`;
    zip.file(name, blob);
  }
  zip.file(
    'manifest.webmanifest',
    JSON.stringify(
      {
        name: 'App',
        icons: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      null,
      2
    )
  );
  return zip.generateAsync({ type: 'blob' });
}
