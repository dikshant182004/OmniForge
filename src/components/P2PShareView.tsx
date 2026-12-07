import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Share2, Copy, Check, Upload, Download, Radio, ShieldCheck, ArrowLeftRight
} from 'lucide-react';
import { PipelineArtifact } from '../types/omniforge';
import { createArtifact, formatBytes, saveBlobLocally } from '../services/download';

interface Props {
  initialArtifact?: PipelineArtifact | null;
  onArtifactProduced?: (artifact: PipelineArtifact) => void;
}

const CHANNEL_NAME = 'omniforge-p2p-local-signal';

export const P2PShareView: React.FC<Props> = ({ initialArtifact, onArtifactProduced }) => {
  const [role, setRole] = useState<'sender' | 'receiver'>('sender');
  const [roomCode, setRoomCode] = useState(() =>
    Math.random().toString(36).slice(2, 8).toUpperCase()
  );
  const [qrUrl, setQrUrl] = useState('');
  const [fileToSend, setFileToSend] = useState<File | null>(() =>
    initialArtifact ? new File([initialArtifact.blob], initialArtifact.name, { type: initialArtifact.mimeType }) : null
  );
  const [connState, setConnState] = useState<string>('idle');
  const [offerSdp, setOfferSdp] = useState('');
  const [answerSdp, setAnswerSdp] = useState('');
  const [remoteSdpInput, setRemoteSdpInput] = useState('');
  const [progressPct, setProgressPct] = useState(0);
  const [receivedFiles, setReceivedFiles] = useState<PipelineArtifact[]>([]);
  const [copied, setCopied] = useState(false);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);
  const bcRef = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    const shareLink = `${window.location.origin}${window.location.pathname}#p2p?room=${roomCode}`;
    QRCode.toDataURL(shareLink, { width: 176, margin: 1 })
      .then(setQrUrl)
      .catch(() => {});
  }, [roomCode]);

  const setupDataChannel = (dc: RTCDataChannel) => {
    dcRef.current = dc;
    dc.binaryType = 'arraybuffer';
    let incomingMeta: { name: string; mimeType: string; size: number } | null = null;
    let chunks: ArrayBuffer[] = [];
    let receivedBytes = 0;

    dc.onopen = () => setConnState('connected (DTLS-encrypted WebRTC channel open)');
    dc.onclose = () => setConnState('closed');
    dc.onmessage = (ev) => {
      if (typeof ev.data === 'string') {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'meta') {
          incomingMeta = msg;
          chunks = [];
          receivedBytes = 0;
          setProgressPct(0);
        } else if (msg.type === 'eof' && incomingMeta) {
          const blob = new Blob(chunks, { type: incomingMeta.mimeType });
          const art = createArtifact(blob, incomingMeta.name, incomingMeta.mimeType, {
            slug: 'p2p-file-share',
            name: 'P2P File Share',
          });
          setReceivedFiles((prev) => [art, ...prev]);
          onArtifactProduced?.(art);
          setProgressPct(100);
          incomingMeta = null;
        }
      } else if (ev.data instanceof ArrayBuffer && incomingMeta) {
        chunks.push(ev.data);
        receivedBytes += ev.data.byteLength;
        setProgressPct(Math.min(100, Math.round((receivedBytes / Math.max(1, incomingMeta.size)) * 100)));
      }
    };
  };

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const bc = new BroadcastChannel(CHANNEL_NAME);
    bcRef.current = bc;
    bc.onmessage = async (ev) => {
      const msg = ev.data;
      if (!msg || msg.room !== roomCode) return;
      if (msg.kind === 'offer' && role === 'receiver') {
        await acceptOfferAndCreateAnswer(msg.sdp, true);
      } else if (msg.kind === 'answer' && role === 'sender' && pcRef.current) {
        await pcRef.current.setRemoteDescription(JSON.parse(msg.sdp));
      }
    };
    return () => bc.close();
  });

  const createSenderOffer = async () => {
    pcRef.current?.close();
    const pc = new RTCPeerConnection({ iceServers: [] });
    pcRef.current = pc;
    setConnState('gathering ICE candidates…');

    const dc = pc.createDataChannel('omniforge-transfer', { ordered: true });
    setupDataChannel(dc);

    pc.onicecandidate = (e) => {
      if (!e.candidate && pc.localDescription) {
        const sdp = JSON.stringify(pc.localDescription);
        setOfferSdp(sdp);
        setConnState('offer ready (waiting for peer answer)');
        bcRef.current?.postMessage({ room: roomCode, kind: 'offer', sdp });
      }
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
  };

  const acceptOfferAndCreateAnswer = async (rawSdp: string, viaBc = false) => {
    try {
      pcRef.current?.close();
      const pc = new RTCPeerConnection({ iceServers: [] });
      pcRef.current = pc;
      setConnState('creating WebRTC answer…');
      pc.ondatachannel = (ev) => setupDataChannel(ev.channel);

      pc.onicecandidate = (e) => {
        if (!e.candidate && pc.localDescription) {
          const sdp = JSON.stringify(pc.localDescription);
          setAnswerSdp(sdp);
          setConnState('answer ready');
          if (viaBc) {
            bcRef.current?.postMessage({ room: roomCode, kind: 'answer', sdp });
          } else {
            bcRef.current?.postMessage({ room: roomCode, kind: 'answer', sdp });
          }
        }
      };

      await pc.setRemoteDescription(JSON.parse(rawSdp));
      const ans = await pc.createAnswer();
      await pc.setLocalDescription(ans);
    } catch {
      setConnState('invalid offer SDP');
    }
  };

  const applySenderAnswer = async () => {
    if (!pcRef.current || !remoteSdpInput.trim()) return;
    try {
      await pcRef.current.setRemoteDescription(JSON.parse(remoteSdpInput));
      setConnState('remote answer applied');
    } catch {
      setConnState('invalid answer SDP');
    }
  };

  const sendSelectedFile = async () => {
    if (!fileToSend || !dcRef.current || dcRef.current.readyState !== 'open') return;
    const dc = dcRef.current;
    dc.send(JSON.stringify({ type: 'meta', name: fileToSend.name, mimeType: fileToSend.type || 'application/octet-stream', size: fileToSend.size }));
    const buf = await fileToSend.arrayBuffer();
    const chunkSize = 16384;
    for (let offset = 0; offset < buf.byteLength; offset += chunkSize) {
      while (dc.bufferedAmount > 256 * 1024) {
        await new Promise((r) => setTimeout(r, 15));
      }
      dc.send(buf.slice(offset, offset + chunkSize));
      setProgressPct(Math.min(100, Math.round(((offset + chunkSize) / Math.max(1, buf.byteLength)) * 100)));
    }
    dc.send(JSON.stringify({ type: 'eof' }));
    setProgressPct(100);
  };

  return (
    <div className="space-y-6">
      <div className="ot-panel rounded-2xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-400">
              <Radio className="h-4 w-4" />
              <span>WebRTC P2P Encrypted File Share</span>
            </div>
            <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
              Direct browser-to-browser transfer with zero server relay
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Files travel over a DTLS-encrypted WebRTC DataChannel. Auto-pairs across browser tabs on this machine via BroadcastChannel, or exchange Offer/Answer SDP directly across devices.
            </p>
          </div>
          <div className="inline-flex rounded-xl border border-slate-200 p-1 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setRole('sender')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                role === 'sender' ? 'bg-cyan-500 text-slate-950' : 'text-slate-500 dark:text-slate-300'
              }`}
            >
              Sender
            </button>
            <button
              type="button"
              onClick={() => setRole('receiver')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                role === 'receiver' ? 'bg-cyan-500 text-slate-950' : 'text-slate-500 dark:text-slate-300'
              }`}
            >
              Receiver
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="ot-panel rounded-2xl p-5 lg:col-span-4 space-y-4">
          <div>
            <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Session Pairing Code
            </label>
            <div className="mt-1 flex items-center gap-2">
              <input
                type="text"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                className="w-full rounded-xl border border-slate-200 bg-white/70 px-3 py-2 font-mono text-sm font-bold tracking-widest text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(roomCode);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                className="rounded-xl border border-slate-200 p-2.5 dark:border-slate-700"
                aria-label="Copy room code"
              >
                {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {qrUrl && (
            <div className="flex flex-col items-center rounded-2xl border border-slate-200/70 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <img src={qrUrl} alt="P2P pairing QR code" className="h-40 w-40 rounded-lg" />
              <span className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                Room #{roomCode} · Local DTLS Encryption
              </span>
            </div>
          )}

          <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/5 px-3 py-2.5 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex items-center gap-1.5 font-semibold text-cyan-600 dark:text-cyan-400">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Channel Status</span>
            </div>
            <div className="mt-0.5 font-mono text-[11px]">{connState}</div>
          </div>
        </div>

        <div className="ot-panel rounded-2xl p-5 lg:col-span-8 space-y-5">
          {role === 'sender' ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  1. Pick file & create WebRTC offer
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={createSenderOffer}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-cta-bg)] px-4 py-2 text-xs font-semibold text-[var(--accent-cta-text)]"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    <span>Create Peer Offer</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const info = JSON.stringify({ roomCode, protocol: 'WebRTC-DTLS-P2P', offerReady: Boolean(offerSdp), timestamp: new Date().toISOString() }, null, 2);
                      const art = createArtifact(new Blob([info], { type: 'application/json' }), `p2p-room-${roomCode}.json`, 'application/json', { slug: 'p2p-file-share', name: 'P2P File Share' }, info);
                      onArtifactProduced?.(art);
                      saveBlobLocally(art.blob, art.name);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-control)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-hover)]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Export Pairing Card</span>
                  </button>
                </div>
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-cyan-500/40 bg-cyan-500/5 px-4 py-4 text-xs">
                <div className="flex items-center gap-2.5">
                  <Upload className="h-4 w-4 text-cyan-400" />
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {fileToSend
                      ? `${fileToSend.name} (${formatBytes(fileToSend.size)})`
                      : 'Choose any file to stream peer-to-peer'}
                  </span>
                </div>
                <span className="text-cyan-500 font-semibold">Browse</span>
                <input
                  type="file"
                  className="hidden"
                  onChange={(e) => setFileToSend(e.target.files?.[0] ?? null)}
                />
              </label>

              {offerSdp && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-500">Sender Offer SDP (auto-broadcast to same-origin tabs, or copy to remote peer)</span>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(offerSdp)}
                      className="text-cyan-400 hover:underline"
                    >
                      Copy Offer
                    </button>
                  </div>
                  <textarea
                    readOnly
                    value={offerSdp}
                    rows={3}
                    className="w-full rounded-xl border border-slate-200 bg-slate-950 p-2.5 font-mono text-[11px] text-cyan-300 dark:border-slate-800"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={remoteSdpInput}
                      onChange={(e) => setRemoteSdpInput(e.target.value)}
                      placeholder="Paste remote Receiver Answer SDP here (if on another device)…"
                      className="flex-1 rounded-xl border border-slate-200 bg-white/70 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                    <button
                      type="button"
                      onClick={applySenderAnswer}
                      className="rounded-xl border border-cyan-500/40 px-3 py-2 text-xs font-semibold text-cyan-400"
                    >
                      Pair
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-2">
                <div className="flex-1 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <button
                  type="button"
                  disabled={!fileToSend || dcRef.current?.readyState !== 'open'}
                  onClick={sendSelectedFile}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 disabled:opacity-40"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  <span>Send File ({progressPct}%)</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Receiver Mode — Waiting on Room #{roomCode}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                If Sender is open in another tab with the same Room Code, pairing happens automatically. For separate devices, paste the Sender Offer SDP below.
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={remoteSdpInput}
                  onChange={(e) => setRemoteSdpInput(e.target.value)}
                  placeholder="Paste Sender Offer SDP…"
                  className="flex-1 rounded-xl border border-slate-200 bg-white/70 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <button
                  type="button"
                  onClick={() => acceptOfferAndCreateAnswer(remoteSdpInput)}
                  className="rounded-xl bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950"
                >
                  Accept Offer
                </button>
              </div>
              {answerSdp && (
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">Your Answer SDP (send back to Sender if remote):</span>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(answerSdp)}
                      className="text-cyan-400 hover:underline"
                    >
                      Copy Answer
                    </button>
                  </div>
                  <textarea
                    readOnly
                    value={answerSdp}
                    rows={3}
                    className="w-full rounded-xl border border-slate-200 bg-slate-950 p-2.5 font-mono text-[11px] text-emerald-300 dark:border-slate-800"
                  />
                </div>
              )}

              {receivedFiles.length > 0 && (
                <div className="space-y-2 pt-2">
                  <div className="text-xs font-semibold text-emerald-400">Received Peer Files</div>
                  {receivedFiles.map((rf) => (
                    <div
                      key={rf.id}
                      className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs"
                    >
                      <span className="font-medium text-slate-900 dark:text-white">
                        {rf.name} ({formatBytes(rf.size)})
                      </span>
                      <button
                        type="button"
                        onClick={() => saveBlobLocally(rf.blob, rf.name)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1 font-semibold text-slate-950"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Save</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
