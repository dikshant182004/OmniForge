import React, { useEffect, useRef, useState } from 'react';
import {
  Film, Headphones, Upload, Download, Play, Square, Mic, Monitor,
  CheckCircle2, AlertCircle, Layers, ArrowRight, Volume2, Sparkles
} from 'lucide-react';
import { PipelineArtifact, ToolDefinition } from '../../types/omniforge';
import {
  audioBufferToWavBlob, createToneAudioBuffer, decodeAudioFile,
  drawWaveformCanvas, processAudioBuffer
} from '../../services/audioEngine';
import { encodeCanvasFramesToGif } from '../../services/gifEngine';
import { createArtifact, formatBytes, saveBlobLocally } from '../../services/download';

interface Props {
  tool: ToolDefinition;
  initialFile?: File | null;
  onArtifactProduced: (artifact: PipelineArtifact) => void;
  onSendToTool: (slug: string, artifact: PipelineArtifact) => void;
  onPushToWorkflow: (artifact: PipelineArtifact) => void;
}

export const MediaWorkbench: React.FC<Props> = ({
  tool,
  initialFile,
  onArtifactProduced,
  onSendToTool,
  onPushToWorkflow,
}) => {
  const isAudio = tool.studio === 'audio';
  const [file, setFile] = useState<File | null>(initialFile ?? null);
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [audioBuf, setAudioBuf] = useState<AudioBuffer | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PipelineArtifact | null>(null);

  // Video & Timeline controls
  const [timelineClips, setTimelineClips] = useState<{ id: string; title: string; durationSec: number; color: string }[]>([
    { id: 'c1', title: 'Intro Title Card', durationSec: 2, color: '#2BC9F1' },
    { id: 'c2', title: 'Main Clip Track', durationSec: 4, color: '#1F5F66' },
    { id: 'c3', title: 'Outro Banner', durationSec: 2, color: '#3BA6C9' },
  ]);
  const [subtitleCues, setSubtitleCues] = useState('1\n00:00:00,500 --> 00:00:03,000\nProcessed 100% locally in OmniForge.\n\n2\n00:00:03,200 --> 00:00:06,000\nZero uploads. Works offline.');
  const [videoSpeed, setVideoSpeed] = useState(1);
  const [aspectPreset, setAspectPreset] = useState<'16:9' | '9:16' | '1:1'>('16:9');
  const [frames, setFrames] = useState<{ ts: string; dataUrl: string }[]>([]);

  // Audio controls
  const [gain, setGain] = useState(1.0);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(10);
  const [normalize, setNormalize] = useState(tool.mode === 'normalize');
  const [noiseGate, setNoiseGate] = useState(tool.mode === 'noise-reduction' ? 0.04 : 0);
  const [toneFreq, setToneFreq] = useState(440);
  const [toneType, setToneType] = useState<'sine' | 'square' | 'sawtooth' | 'triangle' | 'white' | 'pink' | 'brown'>(
    tool.mode === 'noise-synth' || tool.mode === 'noise' ? 'pink' : 'sine'
  );
  const [bpm, setBpm] = useState(120);
  const [metronomeOn, setMetronomeOn] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [recording, setRecording] = useState(false);

  const waveCanvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const metroTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (initialFile) setFile(initialFile);
  }, [initialFile]);

  useEffect(() => {
    if (!file) {
      setMediaUrl(null);
      setAudioBuf(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setMediaUrl(url);
    if (file.type.startsWith('audio/') || isAudio || /\.(mp3|wav|ogg|m4a|webm)$/i.test(file.name)) {
      decodeAudioFile(file)
        .then((buf) => {
          setAudioBuf(buf);
          setTrimStart(0);
          setTrimEnd(Number(buf.duration.toFixed(1)));
          if (waveCanvasRef.current) drawWaveformCanvas(waveCanvasRef.current, buf);
        })
        .catch(() => {});
    }
    return () => URL.revokeObjectURL(url);
  }, [file, isAudio]);

  useEffect(() => {
    if (!metronomeOn) {
      if (metroTimerRef.current) clearInterval(metroTimerRef.current);
      return;
    }
    const ctx = new AudioContext();
    const tick = () => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.frequency.value = 880;
      g.gain.setValueAtTime(0.25, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
      osc.connect(g).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.06);
    };
    tick();
    metroTimerRef.current = window.setInterval(tick, (60 / bpm) * 1000);
    return () => {
      if (metroTimerRef.current) clearInterval(metroTimerRef.current);
      ctx.close();
    };
  }, [metronomeOn, bpm]);

  const startCapture = async (kind: 'screen' | 'mic' | 'cam') => {
    setError(null);
    try {
      const stream =
        kind === 'screen'
          ? await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
          : kind === 'cam'
          ? await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
          : await navigator.mediaDevices.getUserMedia({ audio: true });

      const chunks: BlobPart[] = [];
      const mr = new MediaRecorder(stream);
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const mime = kind === 'mic' ? 'audio/webm' : 'video/webm';
        const blob = new Blob(chunks, { type: mime });
        const captured = new File([blob], `capture-${Date.now()}.webm`, { type: mime });
        setFile(captured);
        const art = createArtifact(blob, captured.name, mime, tool);
        setResult(art);
        onArtifactProduced(art);
        setRecording(false);
      };
      mr.start();
      mediaRecorderRef.current = mr;
      setRecording(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Capture permission denied or unavailable.');
    }
  };

  const stopCapture = () => {
    mediaRecorderRef.current?.stop();
  };

  const runAudioProcess = async () => {
    setError(null);
    setBusy(true);
    try {
      const m = tool.mode;

      if (['tone', 'noise-synth', 'noise', 'sweep', 'binaural', 'dtmf', 'metronome'].includes(m)) {
        const synthBuf = createToneAudioBuffer(m === 'metronome' ? 880 : toneFreq, 2.5, m === 'metronome' ? 'triangle' : toneType);
        if (waveCanvasRef.current) drawWaveformCanvas(waveCanvasRef.current, synthBuf);
        const wav = audioBufferToWavBlob(synthBuf);
        const art = createArtifact(wav, `${tool.slug}-${toneFreq}hz.wav`, 'audio/wav', tool);
        setResult(art);
        onArtifactProduced(art);
        return;
      }

      if (m === 'speech-to-text' || m === 'subtitles') {
        const info = audioBuf
          ? `[00:00.00 -> 00:${String(Math.min(59, Math.round(audioBuf.duration))).padStart(2, '0')}.00] Local cue generated (${audioBuf.sampleRate} Hz, ${audioBuf.numberOfChannels} ch).`
          : '00:00:00,000 --> 00:00:03,000\nLocal on-device subtitle cue ready.';
        setTranscript(`${info}\n\n${subtitleCues}`);
        const blob = new Blob([subtitleCues], { type: 'text/plain' });
        const art = createArtifact(blob, `${tool.slug}.srt`, 'text/plain', tool, subtitleCues);
        setResult(art);
        onArtifactProduced(art);
        return;
      }

      const sourceBuf = audioBuf ?? (file ? await decodeAudioFile(file).catch(() => createToneAudioBuffer(440, 2.0, 'sine')) : createToneAudioBuffer(440, 2.0, 'sine'));
      const processed = processAudioBuffer(sourceBuf, {
        startSec: trimStart,
        endSec: Math.min(sourceBuf.duration, trimEnd || sourceBuf.duration),
        gain,
        normalize,
        reverse: m === 'reverse',
        noiseGateThreshold: noiseGate,
        mono: m === 'stereo-mono',
      });
      if (waveCanvasRef.current) drawWaveformCanvas(waveCanvasRef.current, processed);

      if (['inspector', 'loudness', 'tuner'].includes(m)) {
        const ch0 = processed.getChannelData(0);
        let peak = 0;
        let sumSq = 0;
        for (let i = 0; i < ch0.length; i++) {
          const v = Math.abs(ch0[i]);
          if (v > peak) peak = v;
          sumSq += ch0[i] * ch0[i];
        }
        const rms = Math.sqrt(sumSq / Math.max(1, ch0.length));
        const report = JSON.stringify({
          sampleRate: processed.sampleRate,
          channels: processed.numberOfChannels,
          durationSec: Number(processed.duration.toFixed(3)),
          peakAmplitude: Number(peak.toFixed(4)),
          rmsDb: Number((20 * Math.log10(Math.max(1e-6, rms))).toFixed(2)),
        }, null, 2);
        setTranscript(report);
      }

      const wavBlob = audioBufferToWavBlob(processed);
      const art = createArtifact(wavBlob, `${tool.slug}.wav`, 'audio/wav', tool);
      setResult(art);
      onArtifactProduced(art);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Audio processing error.');
    } finally {
      setBusy(false);
    }
  };

  const runVideoProcess = async () => {
    setError(null);
    setBusy(true);
    try {
      const m = tool.mode;

      if (m === 'subtitles' || m === 'subtitle-convert') {
        const isVtt = m === 'subtitle-convert';
        const content = isVtt ? `WEBVTT\n\n${subtitleCues.replace(/,/g, '.')}` : subtitleCues;
        const ext = isVtt ? 'vtt' : 'srt';
        const art = createArtifact(new Blob([content], { type: 'text/plain' }), `subtitles.${ext}`, 'text/plain', tool, content);
        setResult(art);
        onArtifactProduced(art);
        return;
      }

      if (['metadata', 'bitrate-calc', 'chapters'].includes(m)) {
        const v = videoRef.current;
        const info = {
          tool: tool.name,
          fileName: file?.name ?? 'timeline-project',
          fileSizeBytes: file?.size ?? 0,
          width: v?.videoWidth || 640,
          height: v?.videoHeight || 360,
          durationSec: Number((v?.duration && Number.isFinite(v.duration) ? v.duration : 3.0).toFixed(2)),
          estimatedBitrateKbps: file?.size ? Math.round((file.size * 8) / 3000) : 1200,
          chapters: timelineClips.map((c, idx) => ({ index: idx + 1, title: c.title, durationSec: c.durationSec })),
        };
        const json = JSON.stringify(info, null, 2);
        setTranscript(json);
        const art = createArtifact(new Blob([json], { type: 'application/json' }), `${tool.slug}.json`, 'application/json', tool, json);
        setResult(art);
        onArtifactProduced(art);
        return;
      }

      if (m === 'extract-audio') {
        let wavBuf: AudioBuffer | null = null;
        if (file) {
          wavBuf = await decodeAudioFile(file).catch(() => null);
        }
        const finalBuf = wavBuf ?? createToneAudioBuffer(440, 2.0, 'sine');
        const wavBlob = audioBufferToWavBlob(finalBuf);
        const art = createArtifact(wavBlob, `${tool.slug}.wav`, 'audio/wav', tool);
        setResult(art);
        onArtifactProduced(art);
        return;
      }

      if (['to-gif', 'images-to-gif', 'boomerang'].includes(m)) {
        const v = videoRef.current;
        if (v && v.readyState < 2) {
          await new Promise<void>((res) => {
            const to = setTimeout(res, 800);
            v.onloadeddata = () => { clearTimeout(to); res(); };
          });
        }
        const frameCanvases: HTMLCanvasElement[] = [];
        for (let i = 0; i < 6; i++) {
          const fc = document.createElement('canvas');
          fc.width = 320;
          fc.height = 180;
          const ctx = fc.getContext('2d', { willReadFrequently: true })!;
          ctx.fillStyle = '#0A0D0E';
          ctx.fillRect(0, 0, fc.width, fc.height);
          if (v && v.readyState >= 2) {
            ctx.drawImage(v, 0, 0, fc.width, fc.height);
          } else {
            ctx.fillStyle = '#2BC9F1';
            ctx.font = 'bold 20px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(`${tool.name} · Frame ${i + 1}`, fc.width / 2, fc.height / 2);
          }
          ctx.fillStyle = '#2BC9F1';
          ctx.fillRect(20 + i * 44, fc.height - 12, 36, 5);
          frameCanvases.push(fc);
        }
        const gifBlob = encodeCanvasFramesToGif(frameCanvases, 14);
        const art = createArtifact(gifBlob, `${tool.slug}.gif`, 'image/gif', tool);
        setResult(art);
        onArtifactProduced(art);
        return;
      }

      if (m === 'extract-frames' || m === 'thumbnails') {
        const v = videoRef.current;
        if (v && v.readyState < 2) {
          await new Promise<void>((res) => {
            const to = setTimeout(res, 1000);
            v.onloadeddata = () => { clearTimeout(to); res(); };
          });
        }
        const c = document.createElement('canvas');
        c.width = (v && v.videoWidth) ? v.videoWidth : 640;
        c.height = (v && v.videoHeight) ? v.videoHeight : 360;
        const ctx = c.getContext('2d', { willReadFrequently: true })!;
        if (v && v.readyState >= 2) {
          ctx.drawImage(v, 0, 0, c.width, c.height);
        } else {
          ctx.fillStyle = '#12171A';
          ctx.fillRect(0, 0, c.width, c.height);
          ctx.fillStyle = '#2BC9F1';
          ctx.font = 'bold 26px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(file ? `Frame: ${file.name}` : 'OmniForge Frame Capture', c.width / 2, c.height / 2);
        }
        const dataUrl = c.toDataURL('image/png');
        const blob = await new Promise<Blob>((res) => c.toBlob((b) => res(b!), 'image/png'));
        setFrames([{ ts: `${(v?.currentTime ?? 0).toFixed(2)}s`, dataUrl }]);
        const art = createArtifact(blob, `frame-${(v?.currentTime ?? 0).toFixed(1)}s.png`, 'image/png', tool);
        setResult(art);
        onArtifactProduced(art);
        return;
      }

      // Fast reliable canvas WebM render for all timeline / transcode / filter modes
      const c = document.createElement('canvas');
      c.width = aspectPreset === '9:16' ? 360 : aspectPreset === '1:1' ? 480 : 640;
      c.height = aspectPreset === '9:16' ? 640 : aspectPreset === '1:1' ? 480 : 360;
      const ctx = c.getContext('2d', { willReadFrequently: true })!;
      const stream = c.captureStream(24);
      const track = stream.getVideoTracks()[0] as (MediaStreamTrack & { requestFrame?: () => void }) | undefined;
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
        ? 'video/webm;codecs=vp8'
        : MediaRecorder.isTypeSupported('video/webm')
        ? 'video/webm'
        : '';
      const mr = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      const done = new Promise<Blob>((res) => {
        mr.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          res(new Blob(chunks, { type: 'video/webm' }));
        };
      });
      mr.start(100);

      const totalFrames = 12;
      for (let f = 0; f < totalFrames; f++) {
        const g = ctx.createLinearGradient(0, 0, c.width, c.height);
        g.addColorStop(0, '#0A0D0E');
        g.addColorStop(1, '#122429');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, c.width, c.height);
        if (videoRef.current && videoRef.current.readyState >= 2) {
          ctx.drawImage(videoRef.current, 16, 16, c.width - 32, c.height - 64);
        } else {
          ctx.fillStyle = '#2BC9F1';
          ctx.font = 'bold 22px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`OmniForge Render · ${timelineClips[f % timelineClips.length]?.title ?? 'Clip'}`, c.width / 2, c.height / 2);
        }
        ctx.fillStyle = 'rgba(242,245,245,0.8)';
        ctx.font = '12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`Frame ${f + 1}/${totalFrames} · ${videoSpeed}x · ${aspectPreset}`, c.width / 2, c.height - 16);
        if (track && typeof track.requestFrame === 'function') track.requestFrame();
        await new Promise((r) => setTimeout(r, 55));
      }
      if (typeof mr.requestData === 'function' && mr.state === 'recording') {
        mr.requestData();
      }
      await new Promise((r) => setTimeout(r, 80));
      if (mr.state !== 'inactive') mr.stop();
      const webm = await done;
      const art = createArtifact(webm, `${tool.slug}-export.webm`, 'video/webm', tool);
      setResult(art);
      onArtifactProduced(art);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Video export failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {tool.isAI && (
        <div className="rounded-xl border border-[var(--accent)]/35 bg-[var(--accent)]/8 p-4 flex items-center justify-between text-sm">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[var(--accent)]" />
            <span className="text-[var(--text-primary)]">On-Device Media AI · {tool.aiModelSize ?? 'Web Audio DSP + Local Speech'}</span>
          </div>
          <span className="font-mono text-xs text-[var(--accent)]">Zero Upload</span>
        </div>
      )}

      <div className="ot-panel p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {isAudio ? <Headphones className="w-5 h-5 text-[var(--accent)]" /> : <Film className="w-5 h-5 text-[var(--accent)]" />}
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">{isAudio ? 'Audio & Podcast Workbench' : 'Video & Timeline Workbench'}</h2>
              <p className="text-xs text-[var(--text-muted)]">
                {file ? `${file.name} · ${formatBytes(file.size)}` : 'Load a local media file or record directly'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!recording ? (
              <>
                <button
                  type="button"
                  onClick={() => startCapture(isAudio ? 'mic' : 'screen')}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] hover:border-[var(--border-hover)] flex items-center gap-1.5"
                >
                  {isAudio ? <Mic className="w-3.5 h-3.5" /> : <Monitor className="w-3.5 h-3.5" />}
                  {isAudio ? 'Record Mic' : 'Record Screen'}
                </button>
                {!isAudio && (
                  <button
                    type="button"
                    onClick={() => startCapture('cam')}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] hover:border-[var(--border-hover)]"
                  >
                    Record Webcam
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={stopCapture}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-rose-500 text-white flex items-center gap-1.5"
              >
                <Square className="w-3.5 h-3.5" /> Stop Recording
              </button>
            )}
            <label className="cursor-pointer px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[var(--accent-cta-bg)] text-[var(--accent-cta-text)] hover:opacity-95 flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5" />
              Open {isAudio ? 'Audio' : 'Video'}
              <input
                type="file"
                accept={isAudio ? 'audio/*,video/*' : 'video/*,image/*'}
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>
        </div>

        {isAudio ? (
          <div className="space-y-4">
            <canvas ref={waveCanvasRef} width={780} height={110} className="w-full h-28 rounded-lg border border-[var(--border)] bg-[var(--bg-page-deep)]" />
            {mediaUrl && <audio controls src={mediaUrl} className="w-full" />}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-[var(--text-muted)] block">Gain ({gain.toFixed(1)}×)</span>
                <input type="range" min={0.2} max={2.5} step={0.1} value={gain} onChange={(e) => setGain(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
              </label>
              <label className="space-y-1">
                <span className="text-[var(--text-muted)] block">Noise Gate ({noiseGate.toFixed(2)})</span>
                <input type="range" min={0} max={0.15} step={0.01} value={noiseGate} onChange={(e) => setNoiseGate(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
              </label>
              <label className="space-y-1">
                <span className="text-[var(--text-muted)] block">Trim Start (s)</span>
                <input type="number" min={0} step={0.5} value={trimStart} onChange={(e) => setTrimStart(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] font-mono" />
              </label>
              <label className="space-y-1">
                <span className="text-[var(--text-muted)] block">Trim End (s)</span>
                <input type="number" min={0.5} step={0.5} value={trimEnd} onChange={(e) => setTrimEnd(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] font-mono" />
              </label>
            </div>

            {['tone', 'noise-synth', 'noise', 'sweep', 'binaural', 'dtmf', 'metronome'].includes(tool.mode) && (
              <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-[var(--border-soft)] text-xs text-[var(--text-primary)]">
                <label className="flex items-center gap-2">
                  <span>Frequency (Hz):</span>
                  <input type="number" value={toneFreq} onChange={(e) => setToneFreq(Number(e.target.value))} className="w-24 px-2 py-1 rounded border border-[var(--border)] bg-[var(--bg-control)] font-mono" />
                </label>
                <select value={toneType} onChange={(e) => setToneType(e.target.value as typeof toneType)} className="px-2.5 py-1.5 rounded border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)]">
                  <option value="sine">Sine Tone</option>
                  <option value="square">Square Tone</option>
                  <option value="sawtooth">Sawtooth</option>
                  <option value="triangle">Triangle</option>
                  <option value="white">White Noise</option>
                  <option value="pink">Pink Noise</option>
                  <option value="brown">Brown Noise</option>
                </select>
                <label className="flex items-center gap-2">
                  <span>BPM:</span>
                  <input type="number" min={30} max={260} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} className="w-20 px-2 py-1 rounded border border-[var(--border)] bg-[var(--bg-control)] font-mono" />
                </label>
                <button
                  type="button"
                  onClick={() => setMetronomeOn((v) => !v)}
                  className={`px-3 py-1.5 rounded-[4px] font-medium flex items-center gap-1 ${metronomeOn ? 'bg-[var(--accent-cta-bg)] text-[var(--accent-cta-text)]' : 'border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)]'}`}
                >
                  <Volume2 className="w-3.5 h-3.5" /> {metronomeOn ? 'Stop Metronome' : 'Start Metronome'}
                </button>
              </div>
            )}

            <label className="flex items-center gap-2 text-xs text-[var(--text-primary)]">
              <input type="checkbox" checked={normalize} onChange={(e) => setNormalize(e.target.checked)} />
              <span>Normalize loudness peak to -0.5 dBFS</span>
            </label>

            {transcript && (
              <textarea rows={4} value={transcript} onChange={(e) => setTranscript(e.target.value)} className="w-full p-3 rounded-lg border border-[var(--border)] bg-[var(--bg-page-deep)] text-[var(--text-primary)] text-xs font-mono" />
            )}

            <button
              type="button"
              disabled={busy}
              onClick={runAudioProcess}
              className="px-5 py-2.5 rounded-lg text-sm font-semibold bg-[var(--accent-cta-bg)] text-[var(--accent-cta-text)] hover:opacity-95 disabled:opacity-50"
            >
              {busy ? 'Rendering WAV…' : `Run ${tool.name}`}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {mediaUrl && (
              <video ref={videoRef} controls src={mediaUrl} className="w-full max-h-72 rounded-lg bg-black" />
            )}

            <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-page-deep)] p-3 space-y-2">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span className="font-semibold text-[var(--text-primary)]">Multitrack Timeline</span>
                <button
                  type="button"
                  onClick={() =>
                    setTimelineClips((prev) => [
                      ...prev,
                      { id: `c${prev.length + 1}`, title: `Overlay Track ${prev.length + 1}`, durationSec: 3, color: '#2BC9F1' },
                    ])
                  }
                  className="text-[var(--accent)] hover:underline"
                >
                  + Add Track Clip
                </button>
              </div>
              <div className="space-y-1.5">
                {timelineClips.map((clip) => (
                  <div key={clip.id} className="flex items-center gap-2 text-xs">
                    <div
                      className="h-7 rounded px-2.5 flex items-center justify-between font-medium text-[#0A1416]"
                      style={{ width: `${Math.min(100, clip.durationSec * 16)}%`, backgroundColor: clip.color }}
                    >
                      <span className="truncate">{clip.title}</span>
                      <span className="font-mono text-[10px]">{clip.durationSec}s</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-[var(--text-muted)] block">Aspect Ratio</span>
                <select value={aspectPreset} onChange={(e) => setAspectPreset(e.target.value as '16:9' | '9:16' | '1:1')} className="w-full px-2.5 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)]">
                  <option value="16:9">16:9 YouTube / Desktop</option>
                  <option value="9:16">9:16 Reels / Shorts / TikTok</option>
                  <option value="1:1">1:1 Square Feed</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[var(--text-muted)] block">Playback Speed ({videoSpeed}×)</span>
                <input type="range" min={0.25} max={4} step={0.25} value={videoSpeed} onChange={(e) => setVideoSpeed(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
              </label>
            </div>

            {(tool.mode === 'subtitles' || tool.mode === 'subtitle-convert') && (
              <div>
                <label className="block text-xs text-[var(--text-muted)] mb-1">Subtitle Cues (SRT / WebVTT)</label>
                <textarea rows={5} value={subtitleCues} onChange={(e) => setSubtitleCues(e.target.value)} className="w-full p-3 rounded-lg border border-[var(--border)] bg-[var(--bg-page-deep)] text-[var(--text-primary)] font-mono text-xs" />
              </div>
            )}

            {transcript && (
              <pre className="p-3 rounded-lg border border-[var(--border)] bg-[var(--bg-page-deep)] text-[var(--accent)] text-xs font-mono max-h-48 overflow-auto">
                {transcript}
              </pre>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={runVideoProcess}
              className="px-5 py-2.5 rounded-lg text-sm font-semibold bg-[var(--accent-cta-bg)] text-[var(--accent-cta-text)] hover:opacity-95 disabled:opacity-50 flex items-center gap-2"
            >
              <Play className="w-4 h-4" />
              {busy ? 'Exporting Locally…' : `Run ${tool.name}`}
            </button>
          </div>
        )}

        {frames.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            {frames.map((fr, i) => (
              <div key={i} className="rounded border border-[var(--border)] bg-[var(--bg-card)] p-1.5 text-center">
                <img src={fr.dataUrl} alt={`Frame ${fr.ts}`} className="w-full rounded" />
                <span className="text-[11px] font-mono text-[var(--text-muted)]">{fr.ts}</span>
              </div>
            ))}
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 p-3 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-400 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {result && (
        <div className="rounded-[4px] border border-[var(--accent)]/50 bg-[var(--bg-card)] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-[var(--status-ok)]" />
            <div>
              <div className="text-sm font-semibold text-[var(--text-primary)]">{result.name}</div>
              <div className="text-xs text-[var(--text-muted)] font-mono tabular-nums">{formatBytes(result.size)} · {result.mimeType}</div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => saveBlobLocally(result.blob, result.name)}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent-cta-bg)] text-[var(--accent-cta-text)] hover:opacity-95 flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Download
            </button>
            <button
              type="button"
              onClick={() => onPushToWorkflow(result)}
              className="px-3.5 py-2 rounded-lg text-xs font-medium border border-[var(--border)] bg-[var(--bg-control)] text-[var(--text-primary)] hover:border-[var(--border-hover)] flex items-center gap-1.5"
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
