import { ToolDefinition } from '../../types/omniforge';

type RawMediaTool = [
  slug: string,
  name: string,
  description: string,
  studio: 'video' | 'audio',
  shelf: string,
  mode: string,
  opts?: {
    flagship?: boolean;
    ai?: boolean;
    aiSize?: string;
    signal?: string;
    origin?: 'jellykit' | 'hellyeah' | 'merged' | 'omniforge';
    accepts?: string[];
    outputs?: string[];
  }
];

const RAW_VIDEO_TOOLS: RawMediaTool[] = [
  ['video-editor', 'Multitrack Video Editor', 'Edit on a multitrack timeline: arrange clips, images, titles, audio & crossfades.', 'video', 'Flagship Workbenches', 'timeline', { flagship: true, origin: 'hellyeah' }],
  ['automatic-subtitles', 'Automatic Subtitles', 'Generate speech-to-text cues, edit timestamps, export SRT/VTT or burn into video.', 'video', 'On-Device AI', 'subtitles', { flagship: true, ai: true, aiSize: '39 MB Whisper-tiny (cached)', origin: 'hellyeah' }],
  ['compress-video', 'Compress Video', 'Reduce video size locally by tuning resolution and bitrate.', 'video', 'Optimize & Convert', 'compress', { flagship: true, origin: 'merged' }],
  ['video-converter', 'Video Converter (WebM / MP4)', 'Re-encode clips to browser-native WebM or MP4 locally.', 'video', 'Optimize & Convert', 'convert', { origin: 'merged' }],
  ['resize-video', 'Resize Video', 'Scale video dimensions down cleanly for web or messaging.', 'video', 'Transform & Trim', 'resize', { origin: 'jellykit' }],
  ['trim-crop-video', 'Trim & Crop Video', 'Cut clips to start/end range and crop/rotate frames.', 'video', 'Transform & Trim', 'trim-crop', { origin: 'hellyeah' }],
  ['trim-video', 'Trim Video', 'Trim start and end timestamps and export the clip locally.', 'video', 'Transform & Trim', 'trim', { origin: 'jellykit' }],
  ['crop-video', 'Crop Video', 'Crop video frame to 1:1, 9:16, 4:5, or 16:9.', 'video', 'Transform & Trim', 'crop', { origin: 'jellykit' }],
  ['merge-videos', 'Merge Videos', 'Join multiple video clips sequentially into one continuous video.', 'video', 'Transform & Trim', 'merge', { origin: 'hellyeah' }],
  ['change-video-speed', 'Change Video Speed', 'Speed up or slow down playback from 0.25× to 4×.', 'video', 'Transform & Trim', 'speed', { origin: 'merged' }],
  ['rotate-flip-video', 'Rotate / Flip Video', 'Turn sideways mobile clips upright or mirror horizontally.', 'video', 'Transform & Trim', 'rotate', { origin: 'jellykit' }],
  ['social-video-formats', 'Social Video Formats', 'Reframe clips for Reels, Shorts, Stories, YouTube & X with blur-fit background.', 'video', 'Social & Export', 'social-format', { flagship: true, origin: 'hellyeah' }],
  ['video-to-gif', 'Video to GIF', 'Convert short video segments into looping animated GIFs or frame strips.', 'video', 'Social & Export', 'to-gif', { origin: 'merged' }],
  ['images-to-gif', 'Images to GIF / Loop', 'Compile a photo sequence into an animated GIF or WebM loop.', 'video', 'Social & Export', 'images-to-gif', { origin: 'jellykit' }],
  ['video-frame-extractor', 'Video Frame Extractor', 'Capture crisp PNG/JPEG stills at any timestamp or interval.', 'video', 'Frames & Audio', 'extract-frames', { origin: 'merged' }],
  ['video-thumbnails', 'Video Thumbnail Grid', 'Generate an evenly spaced storyboard thumbnail sheet from a video.', 'video', 'Frames & Audio', 'thumbnails', { origin: 'jellykit' }],
  ['extract-audio-from-video', 'Extract Audio from Video', 'Save a video soundtrack locally as WAV or WebM.', 'video', 'Frames & Audio', 'extract-audio', { origin: 'merged', outputs: ['audio/wav'] }],
  ['remove-audio-from-video', 'Remove Audio from Video', 'Export a silent video copy with audio track stripped.', 'video', 'Frames & Audio', 'mute', { origin: 'jellykit' }],
  ['video-metadata', 'Video Metadata Inspector', 'Inspect duration, resolution, aspect ratio, and codec details.', 'video', 'Inspect & Capture', 'metadata', { origin: 'jellykit' }],
  ['webcam-recorder', 'Webcam Recorder', 'Record video and microphone directly in-browser with zero uploads.', 'video', 'Inspect & Capture', 'webcam-record', { origin: 'jellykit' }],
  ['screen-recorder-video', 'Screen Recorder', 'Capture screen, tab, or window with mic and system audio.', 'video', 'Inspect & Capture', 'screen-record', { origin: 'jellykit' }],
  ['srt-vtt-converter', 'SRT ⇄ WebVTT Subtitle Editor', 'Convert, time-shift, and validate SRT and WebVTT caption files.', 'video', 'Social & Export', 'subtitle-convert', { origin: 'omniforge' }],
  ['video-boomerang', 'Video Boomerang Looper', 'Create forward-reverse seamless looping clips for social.', 'video', 'Social & Export', 'boomerang', { origin: 'omniforge' }],
  ['video-watermark', 'Video Watermark Overlay', 'Stamp a corner logo or text watermark onto exported video.', 'video', 'Social & Export', 'watermark', { origin: 'omniforge' }],
  ['video-fade-in-out', 'Video Fade In / Out', 'Add smooth black fade transitions at clip start and end.', 'video', 'Transform & Trim', 'fade', { origin: 'omniforge' }],
  ['video-color-grade', 'Video Filter & Color Grade', 'Adjust brightness, contrast, saturation, and monochrome looks.', 'video', 'Transform & Trim', 'filter', { origin: 'omniforge' }],
  ['video-pip-combiner', 'Side-by-Side / PiP Video', 'Combine webcam reaction and screen clip in one frame.', 'video', 'Social & Export', 'pip', { origin: 'omniforge' }],
  ['video-chapter-markers', 'Video Chapter Timestamp Builder', 'Create YouTube/podcast chapter markers from cue previews.', 'video', 'Inspect & Capture', 'chapters', { origin: 'omniforge' }],
  ['video-bitrate-estimator', 'Video Target Size Calculator', 'Calculate optimal video & audio bitrates for an exact MB budget.', 'video', 'Optimize & Convert', 'bitrate-calc', { origin: 'omniforge' }],
  ['gif-optimizer-loop', 'GIF Frame & FPS Tuner', 'Adjust playback FPS and scale to slim down looping clips.', 'video', 'Social & Export', 'to-gif', { origin: 'omniforge' }],
];

const RAW_AUDIO_TOOLS: RawMediaTool[] = [
  ['podcast-editor', 'Podcast Editor', 'Edit episodes on a multitrack timeline, level tracks, add chapters & audiograms.', 'audio', 'Flagship Workbenches', 'podcast', { flagship: true, origin: 'hellyeah' }],
  ['speech-to-text', 'Speech to Text (On-Device)', 'Transcribe voice recordings and videos into timestamped text locally.', 'audio', 'On-Device AI', 'speech-to-text', { flagship: true, ai: true, aiSize: '39 MB Whisper / WebSpeech', origin: 'hellyeah' }],
  ['noise-reduction', 'Noise Reduction', 'Clean background hum and room noise with before/after A/B comparison.', 'audio', 'On-Device AI', 'noise-reduction', { flagship: true, ai: true, aiSize: 'Web Audio DSP + Spectral Gate', origin: 'hellyeah' }],
  ['audio-inspector', 'Audio Inspector', 'Inspect format, duration, sample rate, channels, and render waveform.', 'audio', 'Analyze & Visualize', 'inspector', { origin: 'jellykit' }],
  ['waveform-viewer', 'Waveform Viewer', 'Generate a crisp customizable PNG waveform graphic for any audio file.', 'audio', 'Analyze & Visualize', 'waveform', { origin: 'jellykit' }],
  ['audio-spectrogram', 'Audio Spectrogram', 'Visualize frequencies over time and identify dominant pitch peaks.', 'audio', 'Analyze & Visualize', 'spectrogram', { origin: 'jellykit' }],
  ['audio-trimmer', 'Audio Trimmer', 'Cut any audio clip on an interactive waveform and export as WAV.', 'audio', 'Edit & Master', 'trim', { flagship: true, origin: 'merged' }],
  ['trim-merge-audio', 'Trim & Merge Audio', 'Cut clips on a waveform, apply fades, and join multiple tracks.', 'audio', 'Edit & Master', 'trim-merge', { origin: 'hellyeah' }],
  ['audio-joiner', 'Audio Joiner', 'Merge multiple audio tracks into one file with gaps or crossfades.', 'audio', 'Edit & Master', 'join', { origin: 'jellykit' }],
  ['compress-convert-audio', 'Compress & Convert Audio', 'Convert between WAV, WebM, OGG, and normalize loudness.', 'audio', 'Edit & Master', 'convert', { origin: 'hellyeah' }],
  ['audio-to-wav', 'Audio to WAV Converter', 'Convert MP3, M4A, Ogg, FLAC, or video audio to 16/24/32-bit WAV.', 'audio', 'Edit & Master', 'to-wav', { origin: 'jellykit' }],
  ['change-audio-volume', 'Change Audio Volume', 'Boost or attenuate gain cleanly with optional fade curves.', 'audio', 'Edit & Master', 'volume', { origin: 'jellykit' }],
  ['audio-fade-in-out', 'Audio Fade In / Out', 'Apply smooth linear or exponential fades to clip edges.', 'audio', 'Edit & Master', 'fade', { origin: 'jellykit' }],
  ['normalize-audio', 'Normalize Audio', 'Raise peak amplitude evenly to a target dBFS ceiling.', 'audio', 'Edit & Master', 'normalize', { origin: 'jellykit' }],
  ['remove-silence', 'Remove Silence', 'Automatically detect and trim long pauses and silent heads/tails.', 'audio', 'Edit & Master', 'remove-silence', { origin: 'merged' }],
  ['change-audio-speed', 'Change Audio Speed', 'Adjust playback speed smoothly (tape-style pitch follow).', 'audio', 'Pitch & Time', 'speed', { origin: 'jellykit' }],
  ['change-tempo-keep-pitch', 'Change Tempo (Keep Pitch)', 'Speed up or slow down speech without chipmunk distortion.', 'audio', 'Pitch & Time', 'tempo', { origin: 'jellykit' }],
  ['pitch-shifter', 'Pitch Shifter', 'Shift musical pitch up or down in semitones cleanly.', 'audio', 'Pitch & Time', 'pitch', { origin: 'jellykit' }],
  ['reverse-audio', 'Reverse Audio', 'Flip audio samples backwards for creative sound design.', 'audio', 'Edit & Master', 'reverse', { origin: 'jellykit' }],
  ['stereo-to-mono', 'Stereo to Mono (and Back)', 'Mix stereo down to mono, duplicate mono, or swap/extract L/R channels.', 'audio', 'Edit & Master', 'stereo-mono', { origin: 'jellykit' }],
  ['voice-recorder', 'Voice Recorder', 'Record microphone audio directly and download as WAV or WebM.', 'audio', 'Capture & Synth', 'voice-record', { origin: 'jellykit' }],
  ['tone-generator', 'Tone Generator', 'Play and export sine, square, sawtooth, and triangle waves at any Hz.', 'audio', 'Capture & Synth', 'tone', { origin: 'jellykit' }],
  ['noise-generator', 'White / Pink / Brown Noise', 'Synthesize calibrated focus, sleep, or acoustic test noise.', 'audio', 'Capture & Synth', 'noise-synth', { origin: 'jellykit' }],
  ['frequency-sweep', 'Frequency Sweep', 'Generate a continuous 20 Hz–20 kHz sweep to test speakers and headphones.', 'audio', 'Capture & Synth', 'sweep', { origin: 'jellykit' }],
  ['binaural-beats', 'Binaural Beats Generator', 'Play independent L/R carrier frequencies for headphone focus.', 'audio', 'Capture & Synth', 'binaural', { origin: 'jellykit' }],
  ['dtmf-tone-generator', 'DTMF Tone Generator', 'Synthesize telephone keypad dual-tone signals for any number.', 'audio', 'Capture & Synth', 'dtmf', { origin: 'jellykit' }],
  ['metronome-audio', 'Metronome (30–260 BPM)', 'Precision Web Audio clock metronome with accented downbeats.', 'audio', 'Capture & Synth', 'metronome', { origin: 'jellykit' }],
  ['audiogram-maker', 'Podcast Audiogram Maker', 'Render animated waveform video cards over cover art for social clips.', 'audio', 'Analyze & Visualize', 'audiogram', { origin: 'omniforge' }],
  ['audio-eq-3band', '3-Band Parametric EQ', 'Shape Bass, Mid, and Treble shelves on any track before exporting WAV.', 'audio', 'Edit & Master', 'eq', { origin: 'omniforge' }],
  ['audio-compressor-limiter', 'Voice Compressor & Limiter', 'Even out dynamic voice levels for crisp spoken-word clarity.', 'audio', 'Edit & Master', 'compressor', { origin: 'omniforge' }],
  ['audio-loop-seam-tester', 'Seamless Loop Tester', 'Preview audio tracks in gapless loop mode for game/ambient assets.', 'audio', 'Analyze & Visualize', 'loop-test', { origin: 'omniforge' }],
  ['audio-silence-pad', 'Add Silence / Intro Gap', 'Prepend or append exact milliseconds of clean digital silence.', 'audio', 'Edit & Master', 'pad-silence', { origin: 'omniforge' }],
  ['chord-note-tuner', 'Musical Note Frequency Reference', 'Play A4=440Hz concert pitch and reference piano note frequencies.', 'audio', 'Capture & Synth', 'tuner', { origin: 'omniforge' }],
  ['lufs-loudness-estimator', 'RMS / Peak Loudness Meter', 'Measure integrated RMS, peak dBFS, and crest factor locally.', 'audio', 'Analyze & Visualize', 'loudness', { origin: 'omniforge' }],
  ['audio-split-chunks', 'Split Audio into Equal Chunks', 'Divide long recordings into fixed 1/5/10-minute WAV segments.', 'audio', 'Edit & Master', 'split-chunks', { origin: 'omniforge' }],
];

export const VIDEO_TOOLS: ToolDefinition[] = RAW_VIDEO_TOOLS.map(
  ([slug, name, description, studio, shelf, mode, opts = {}]) => ({
    slug,
    name,
    description,
    studio,
    shelf,
    engine: 'video-workbench',
    mode,
    accepts: opts.accepts ?? ['video/*', '.mp4', '.webm', '.mov'],
    outputs: opts.outputs ?? ['video/webm', 'image/png'],
    handoffTargets: ['extract-audio-from-video', 'video-to-gif', 'automatic-subtitles', 'p2p-file-share'],
    isFlagship: opts.flagship,
    isAI: opts.ai,
    aiModelSize: opts.aiSize,
    badgeSignal: opts.signal,
    keywords: [name.toLowerCase(), shelf.toLowerCase(), 'video', 'media', 'offline'],
    sourceOrigin: opts.origin ?? 'merged',
  })
);

export const AUDIO_TOOLS: ToolDefinition[] = RAW_AUDIO_TOOLS.map(
  ([slug, name, description, studio, shelf, mode, opts = {}]) => ({
    slug,
    name,
    description,
    studio,
    shelf,
    engine: 'audio-workbench',
    mode,
    accepts: opts.accepts ?? ['audio/*', '.mp3', '.wav', '.ogg', '.webm', '.m4a'],
    outputs: opts.outputs ?? ['audio/wav'],
    handoffTargets: ['noise-reduction', 'normalize-audio', 'speech-to-text', 'podcast-editor', 'p2p-file-share'],
    isFlagship: opts.flagship,
    isAI: opts.ai,
    aiModelSize: opts.aiSize,
    badgeSignal: opts.signal,
    keywords: [name.toLowerCase(), shelf.toLowerCase(), 'audio', 'sound', 'offline'],
    sourceOrigin: opts.origin ?? 'merged',
  })
);
