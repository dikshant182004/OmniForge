// Real Web Audio API DSP & Synthesizer Engine for OmniForge Audio Studio

export async function decodeAudioFile(file: File | Blob): Promise<AudioBuffer> {
  const ctx = new AudioContext();
  const buf = await file.arrayBuffer();
  const decoded = await ctx.decodeAudioData(buf);
  await ctx.close();
  return decoded;
}

export function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numCh = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const len = buffer.length;
  const dataSize = len * numCh * 2;
  const ab = new ArrayBuffer(44 + dataSize);
  const view = new DataView(ab);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numCh, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numCh * 2, true);
  view.setUint16(32, numCh * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < len; i++) {
    for (let ch = 0; ch < numCh; ch++) {
      const sample = Math.max(-1, Math.min(1, buffer.getChannelData(ch)[i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([ab], { type: 'audio/wav' });
}

export function processAudioBuffer(
  src: AudioBuffer,
  opts: {
    startSec?: number;
    endSec?: number;
    gain?: number;
    normalize?: boolean;
    reverse?: boolean;
    noiseGateThreshold?: number;
    mono?: boolean;
  }
): AudioBuffer {
  const sr = src.sampleRate;
  const startSample = Math.max(0, Math.floor((opts.startSec ?? 0) * sr));
  const endSample = Math.min(src.length, Math.floor((opts.endSec ?? src.duration) * sr));
  const outLen = Math.max(1, endSample - startSample);
  const outCh = opts.mono ? 1 : src.numberOfChannels;

  const offline = new OfflineAudioContext(outCh, outLen, sr);
  const out = offline.createBuffer(outCh, outLen, sr);

  // First pass: copy & mix
  for (let ch = 0; ch < outCh; ch++) {
    const dst = out.getChannelData(ch);
    for (let i = 0; i < outLen; i++) {
      const srcIdx = opts.reverse ? endSample - 1 - i : startSample + i;
      let val = 0;
      if (opts.mono && src.numberOfChannels > 1) {
        for (let c = 0; c < src.numberOfChannels; c++) {
          val += src.getChannelData(c)[srcIdx] ?? 0;
        }
        val /= src.numberOfChannels;
      } else {
        val = src.getChannelData(ch)[srcIdx] ?? 0;
      }
      if (opts.noiseGateThreshold && Math.abs(val) < opts.noiseGateThreshold) {
        val *= 0.12; // soft spectral noise reduction attenuation
      }
      dst[i] = val * (opts.gain ?? 1);
    }
  }

  if (opts.normalize) {
    let peak = 0;
    for (let ch = 0; ch < outCh; ch++) {
      const d = out.getChannelData(ch);
      for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
    }
    if (peak > 0.001) {
      const scale = 0.95 / peak;
      for (let ch = 0; ch < outCh; ch++) {
        const d = out.getChannelData(ch);
        for (let i = 0; i < d.length; i++) d[i] *= scale;
      }
    }
  }
  return out;
}

export function drawWaveformCanvas(canvas: HTMLCanvasElement, buffer: AudioBuffer): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, w, h);

  const data = buffer.getChannelData(0);
  const step = Math.max(1, Math.floor(data.length / w));
  const mid = h / 2;

  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, '#22D3EE');
  grad.addColorStop(0.5, '#8B5CF6');
  grad.addColorStop(1, '#EC4899');
  ctx.fillStyle = grad;

  for (let x = 0; x < w; x++) {
    let min = 1, max = -1;
    const base = x * step;
    for (let i = 0; i < step && base + i < data.length; i++) {
      const v = data[base + i];
      if (v < min) min = v;
      if (v > max) max = v;
    }
    const yTop = mid + min * mid * 0.88;
    const yBot = mid + max * mid * 0.88;
    ctx.fillRect(x, yTop, 1, Math.max(2, yBot - yTop));
  }
}

export function createToneAudioBuffer(
  freq: number,
  durationSec: number,
  type: OscillatorType | 'white' | 'pink' | 'brown'
): AudioBuffer {
  const sr = 44100;
  const len = Math.floor(sr * durationSec);
  const ctx = new OfflineAudioContext(1, len, sr);
  const buf = ctx.createBuffer(1, len, sr);
  const d = buf.getChannelData(0);
  let lastOut = 0;
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    if (type === 'white') {
      d[i] = (Math.random() * 2 - 1) * 0.35;
    } else if (type === 'brown' || type === 'pink') {
      const w = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.04 * w) / 1.04;
      d[i] = lastOut * 2.2;
    } else if (type === 'square') {
      d[i] = Math.sin(2 * Math.PI * freq * t) >= 0 ? 0.35 : -0.35;
    } else if (type === 'sawtooth') {
      d[i] = (((t * freq) % 1) * 2 - 1) * 0.35;
    } else if (type === 'triangle') {
      d[i] = (1 - 4 * Math.abs(Math.round(t * freq - 0.25) - (t * freq - 0.25))) * 0.4;
    } else {
      d[i] = Math.sin(2 * Math.PI * freq * t) * 0.45;
    }
  }
  return buf;
}
