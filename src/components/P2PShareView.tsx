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

type TransferPhase =
  | 'IDLE'
  | 'GATHERING_ICE'
  | 'WAITING_PEER'
  | 'CONNECTING'
  | 'CONNECTED'
  | 'TRANSFERRING'
  | 'COMPLETED'
  | 'FAILED';

export const P2PShareView: React.FC<Props> = ({ initialArtifact, onArtifactProduced }) => {
  const [role, setRole] = useState<'sender' | 'receiver'>('sender');
  const [roomCode, setRoomCode] = useState(() =>
    Math.random().toString(36).slice(2, 8).toUpperCase()
  );
  const [qrUrl, setQrUrl] = useState('');
  const [fileToSend, setFileToSend] = useState<File | null>(() =>
    initialArtifact ? new File([initialArtifact.blob], initialArtifact.name, { type: initialArtifact.mimeType }) : null
  );
  const [phase, setPhase] = useState<TransferPhase>('IDLE');
  const [connDetail, setConnDetail] = useState<string>('Ready to create or join a local WebRTC pairing session');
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

    dc.onopen = () => {
      setPhase('CONNECTED');
      setConnDetail('DTLS-encrypted WebRTC DataChannel active');
    };
    dc.onclose = () => {
      setPhase('IDLE');
      setConnDetail('Peer channel closed');
    };
    dc.onmessage = (ev) => {
      if (typeof ev.data === 'string') {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'meta') {
          incomingMeta = msg;
          chunks = [];
          receivedBytes = 0;
          setProgressPct(0);
          setPhase('TRANSFERRING');
          setConnDetail(`Receiving ${msg.name} (${formatBytes(msg.size)})`);
        } else if (msg.type === 'eof' && incomingMeta) {
          const blob = new Blob(chunks, { type: incomingMeta.mimeType });
          const art = createArtifact(blob, incomingMeta.name, incomingMeta.mimeType, {
            slug: 'p2p-file-share',
            name: 'P2P File Share',
          });
          setReceivedFiles((prev) => [art, ...prev]);
          onArtifactProduced?.(art);
          setProgressPct(100);
          setPhase('COMPLETED');
          setConnDetail(`Transfer complete: ${incomingMeta.name}`);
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
        await acceptOfferAndCreateAnswer(msg.sdp);
      } else if (msg.kind === 'answer' && role === 'sender' && pcRef.current) {
        setPhase('CONNECTING');
        await pcRef.current.setRemoteDescription(JSON.parse(msg.sdp));
      }
    };
    return () => bc.close();
  });

  const createSenderOffer = async () => {
    pcRef.current?.close();
    const pc = new RTCPeerConnection({ iceServers: [] });
    pcRef.current = pc;
    setPhase('GATHERING_ICE');
    setConnDetail('Gathering local ICE candidates…');

    const dc = pc.createDataChannel('omniforge-transfer', { ordered: true });
    setupDataChannel(dc);

    pc.onicecandidate = (e) => {
      if (!e.candidate && pc.localDescription) {
        const sdp = JSON.stringify(pc.localDescription);
        setOfferSdp(sdp);
        setPhase('WAITING_PEER');
        setConnDetail('Offer created — waiting for receiver on same room or remote SDP answer');
        bcRef.current?.postMessage({ room: roomCode, kind: 'offer', sdp });
      }
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
  };

  const acceptOfferAndCreateAnswer = async (rawSdp: string) => {
    try {
      pcRef.current?.close();
      const pc = new RTCPeerConnection({ iceServers: [] });
      pcRef.current = pc;
      setPhase('CONNECTING');
      setConnDetail('Creating WebRTC answer SDP…');
      pc.ondatachannel = (ev) => setupDataChannel(ev.channel);

      pc.onicecandidate = (e) => {
        if (!e.candidate && pc.localDescription) {
          const sdp = JSON.stringify(pc.localDescription);
          setAnswerSdp(sdp);
          setPhase('WAITING_PEER');
          setConnDetail('Answer ready — awaiting DTLS handshake completion');
          bcRef.current?.postMessage({ room: roomCode, kind: 'answer', sdp });
        }
      };

      await pc.setRemoteDescription(JSON.parse(rawSdp));
      const ans = await pc.createAnswer();
      await pc.setLocalDescription(ans);
    } catch {
      setPhase('FAILED');
      setConnDetail('Invalid offer SDP payload');
    }
  };

  const applySenderAnswer = async () => {
    if (!pcRef.current || !remoteSdpInput.trim()) return;
    try {
      setPhase('CONNECTING');
      await pcRef.current.setRemoteDescription(JSON.parse(remoteSdpInput));
      setConnDetail('Remote answer applied — opening DataChannel…');
    } catch {
      setPhase('FAILED');
      setConnDetail('Invalid answer SDP payload');
    }
  };

  const sendSelectedFile = async () => {
    if (!fileToSend || !dcRef.current || dcRef.current.readyState !== 'open') return;
    const dc = dcRef.current;
    setPhase('TRANSFERRING');
    setConnDetail(`Streaming ${fileToSend.name}…`);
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
    setPhase('COMPLETED');
    setConnDetail(`Sent ${fileToSend.name} cleanly over DTLS DataChannel`);
  };

  const phaseColor =
    phase === 'CONNECTED' || phase === 'COMPLETED'
      ? 'text-[var(--status-ok)]'
      : phase === 'FAILED'
      ? 'text-[var(--status-err)]'
      : 'text-[var(--accent)]';

  return (
    <div className="space-y-6">
      {/* Header Instrument Panel */}
      <div className="of-sheet p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl space-y-1.5">
            <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--tech-blue)]">
              <Radio className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>WEBRTC P2P TRANSFER INSTRUMENT · ZERO SERVER RELAY</span>
            </div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Direct Peer-to-Peer File Transfer
            </h1>
            <p className="text-sm leading-relaxed text-[var(--text-muted)]">
              Streams binary chunks directly across a DTLS-encrypted WebRTC DataChannel. Auto-pairs across browser tabs on the same host via BroadcastChannel or manual Offer/Answer SDP exchange across devices.
            </p>
          </div>

          <div className="inline-flex border border-[var(--border)] bg-[var(--bg-control)] p-1 shrink-0">
            <button
              type="button"
              onClick={() => setRole('sender')}
              className={`px-3.5 py-1.5 font-mono text-xs font-semibold transition ${
                role === 'sender'
                  ? 'bg-[var(--accent-cta-bg)] text-[var(--accent-cta-text)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Sender
            </button>
            <button
              type="button"
              onClick={() => setRole('receiver')}
              className={`px-3.5 py-1.5 font-mono text-xs font-semibold transition ${
                role === 'receiver'
                  ? 'bg-[var(--accent-cta-bg)] text-[var(--accent-cta-text)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Receiver
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Pairing & Channel State Console */}
        <div className="of-sheet p-5 lg:col-span-4 space-y-4">
          <div>
            <label className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--text-dim)]">
              Session Room Code
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                type="text"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                className="of-control w-full px-3 py-2 font-mono text-sm font-bold tracking-widest"
              />
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(roomCode);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                className="of-control p-2.5"
                aria-label="Copy room code"
              >
                {copied ? <Check className="h-4 w-4 text-[var(--status-ok)]" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {qrUrl && (
            <div className="flex flex-col items-center border border-[var(--border)] bg-white p-4">
              <img src={qrUrl} alt="P2P pairing QR code" className="h-40 w-40" />
              <span className="mt-2 font-mono text-[10px] text-[#20211F]">
                ROOM #{roomCode} · DTLS PEER LINK
              </span>
            </div>
          )}

          {/* Explicit Connection State Instrument Readout */}
          <div className="border border-[var(--border)] bg-[var(--bg-card)] p-3.5 space-y-1.5">
            <div className="flex items-center justify-between font-mono text-[10px] uppercase">
              <span className="inline-flex items-center gap-1.5 text-[var(--text-dim)]">
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--status-ok)]" />
                <span>CHANNEL STATE</span>
              </span>
              <span className={`font-semibold ${phaseColor}`}>{phase}</span>
            </div>
            <div className="font-mono text-[11px] leading-snug text-[var(--text-muted)]">
              {connDetail}
            </div>
          </div>
        </div>

        {/* Active Transfer Bench */}
        <div className="of-sheet p-5 lg:col-span-8 space-y-5">
          {role === 'sender' ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-soft)] pb-3">
                <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  01 / Select File &amp; Open Peer Channel
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={createSenderOffer}
                    className="of-cta inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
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
                    className="of-control inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Export Pairing Card</span>
                  </button>
                </div>
              </div>

              <label className="of-draft-grid flex cursor-pointer items-center justify-between border border-dashed border-[var(--border-strong)] bg-[var(--bg-card)] px-4 py-5 text-xs hover:border-[var(--accent)]">
                <div className="flex items-center gap-3 min-w-0">
                  <Upload className="h-4 w-4 text-[var(--accent)] shrink-0" />
                  <span className="truncate font-medium text-[var(--text-primary)]">
                    {fileToSend
                      ? `${fileToSend.name} (${formatBytes(fileToSend.size)})`
                      : 'Choose any file to stream peer-to-peer'}
                  </span>
                </div>
                <span className="font-mono font-semibold text-[var(--accent)] shrink-0 ml-2">BROWSE</span>
                <input
                  type="file"
                  className="hidden"
                  onChange={(e) => setFileToSend(e.target.files?.[0] ?? null)}
                />
              </label>

              {offerSdp && (
                <div className="space-y-2 border border-[var(--border)] bg-[var(--bg-card)] p-3.5">
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="text-[var(--text-muted)]">Sender Offer SDP</span>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(offerSdp)}
                      className="of-link font-semibold hover:underline"
                    >
                      Copy Offer
                    </button>
                  </div>
                  <textarea
                    readOnly
                    value={offerSdp}
                    rows={3}
                    className="w-full border border-[var(--border)] bg-[var(--bg-page-deep)] p-2.5 font-mono text-[11px] text-[var(--text-primary)]"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={remoteSdpInput}
                      onChange={(e) => setRemoteSdpInput(e.target.value)}
                      placeholder="Paste remote Receiver Answer SDP (cross-device)…"
                      className="of-control flex-1 px-3 py-2 font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={applySenderAnswer}
                      className="of-control px-3 py-2 font-mono text-xs font-semibold text-[var(--accent)]"
                    >
                      Pair
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-2">
                <div className="flex-1 h-2 overflow-hidden border border-[var(--border)] bg-[var(--bg-control)]">
                  <div
                    className="h-full bg-[var(--accent)] transition-all"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <button
                  type="button"
                  disabled={!fileToSend || dcRef.current?.readyState !== 'open'}
                  onClick={sendSelectedFile}
                  className="of-cta inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold disabled:opacity-40"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  <span>Send File ({progressPct}%)</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="border-b border-[var(--border-soft)] pb-3">
                <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  Receiver Mode — Listening on Room #{roomCode}
                </h2>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Same-browser tabs pair automatically on matching Room Codes. For separate devices, paste the Sender Offer SDP below.
                </p>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={remoteSdpInput}
                  onChange={(e) => setRemoteSdpInput(e.target.value)}
                  placeholder="Paste Sender Offer SDP…"
                  className="of-control flex-1 px-3 py-2 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => acceptOfferAndCreateAnswer(remoteSdpInput)}
                  className="of-cta px-4 py-2 text-xs font-semibold"
                >
                  Accept Offer
                </button>
              </div>

              {answerSdp && (
                <div className="space-y-1 border border-[var(--border)] bg-[var(--bg-card)] p-3.5">
                  <div className="flex justify-between font-mono text-[11px]">
                    <span className="text-[var(--text-muted)]">Your Answer SDP</span>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(answerSdp)}
                      className="of-link font-semibold hover:underline"
                    >
                      Copy Answer
                    </button>
                  </div>
                  <textarea
                    readOnly
                    value={answerSdp}
                    rows={3}
                    className="w-full border border-[var(--border)] bg-[var(--bg-page-deep)] p-2.5 font-mono text-[11px] text-[var(--text-primary)]"
                  />
                </div>
              )}

              {receivedFiles.length > 0 && (
                <div className="space-y-2 pt-2">
                  <div className="font-mono text-xs font-semibold uppercase text-[var(--status-ok)]">
                    Received Peer Artifacts ({receivedFiles.length})
                  </div>
                  <div className="divide-y divide-[var(--border-soft)] border border-[var(--status-ok)]/50 bg-[var(--bg-card)]">
                    {receivedFiles.map((rf) => (
                      <div
                        key={rf.id}
                        className="flex items-center justify-between px-4 py-2.5 text-xs"
                      >
                        <span className="font-mono font-medium text-[var(--text-primary)]">
                          {rf.name} ({formatBytes(rf.size)})
                        </span>
                        <button
                          type="button"
                          onClick={() => saveBlobLocally(rf.blob, rf.name)}
                          className="of-cta inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Save</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
