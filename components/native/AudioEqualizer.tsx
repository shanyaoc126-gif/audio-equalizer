"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, DragEvent, KeyboardEvent, MouseEvent } from "react";
import type { AudioEqualizerUiStrings } from "@/lib/ui-strings";
import { track } from "@/lib/shipsite-events";
import {
  BAND_FREQUENCIES,
  PRESETS,
  type EqSettings,
  type ExportFormat,
  type PresetId,
  bandLabel,
  calculateResponse,
  clampGain,
  createFilterChain,
  encodeMp3,
  encodeWav,
  renderOffline,
} from "@/lib/audio-equalizer-engine";

type EqualizerStrings = AudioEqualizerUiStrings;
const token = (template: string, values: Record<string, string | number>) => template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? `{${key}}`));

type Phase = "empty" | "decoding" | "ready" | "rendering" | "encoding" | "success" | "error";
type SourceMode = "original" | "equalized";
type LoadedAudio = { buffer: AudioBuffer; name: string; size: number; sourceName?: string };
type DownloadEntry = { blob: Blob; url: string; bytes: number; fileName: string };
type SuccessState = { settings: EqSettings; primary: ExportFormat };

const ACCEPTED_EXTENSIONS = ["mp3", "wav", "ogg", "flac", "m4a", "webm", "aac", "mp4", "opus"];
const MAX_WAV_BYTES = 0xffffffff - 36;

function safeFileStem(name: string) {
  return name.replace(/\.[^.]+$/, "").replace(/[^a-z0-9_-]+/gi, "-").replace(/^-+|-+$/g, "") || "audio";
}

type Failure = { message: string; reason: string };

function makeFailure(error: unknown, strings: EqualizerStrings): Failure {
  const message = error instanceof Error ? error.message.toLowerCase() : "";
  if (message.includes("memory") || message.includes("allocation")) return { message: strings.memoryError, reason: "out_of_memory" };
  if (message.includes("too large")) return { message: strings.memoryError, reason: "too_large" };
  if (message.includes("decode") || message.includes("encoding") || message.includes("supported")) return { message: strings.decodeError, reason: "decode_failed" };
  return { message: strings.genericError, reason: "unknown" };
}

function validateFile(file: File, strings: EqualizerStrings) {
  if (!file.size) return strings.emptyFile;
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (file.type && !file.type.startsWith("audio/") && !file.type.includes("video/webm") && !file.type.includes("video/mp4")) return strings.invalidFile;
  if (!file.type && !ACCEPTED_EXTENSIONS.includes(extension)) return strings.invalidFile;
  return null;
}

async function readFile(file: File, onProgress: (progress: number) => void) {
  if (!file.stream) {
    const buffer = await file.arrayBuffer();
    onProgress(0.88);
    return buffer;
  }
  const reader = file.stream().getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      received += value.byteLength;
      onProgress(Math.min(0.85, (received / file.size) * 0.85));
    }
  }
  const bytes = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes.buffer;
}

function readEmptyWaveFormat(bytes: ArrayBuffer) {
  if (bytes.byteLength < 44) return null;
  const view = new DataView(bytes);
  const tag = (offset: number) => String.fromCharCode(...new Uint8Array(bytes, offset, 4));
  if (tag(0) !== "RIFF" || tag(8) !== "WAVE") return null;
  let channels = 1;
  let sampleRate = 44100;
  let hasFormat = false;
  for (let offset = 12; offset + 8 <= view.byteLength;) {
    const kind = tag(offset);
    const size = view.getUint32(offset + 4, true);
    if (kind === "fmt " && size >= 16 && offset + 24 <= view.byteLength) {
      channels = Math.max(1, view.getUint16(offset + 10, true));
      sampleRate = view.getUint32(offset + 12, true);
      hasFormat = true;
    }
    if (kind === "data") return hasFormat && size === 0 ? { channels, sampleRate } : null;
    offset += 8 + size + (size % 2);
  }
  return null;
}

function Waveform({ buffer, playing, position, strings }: { buffer: AudioBuffer | null; playing: boolean; position: number; strings: EqualizerStrings }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !buffer) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(320, canvas.clientWidth);
    const height = Math.max(54, canvas.clientHeight);
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.scale(ratio, ratio);
    context.clearRect(0, 0, width, height);
    context.fillStyle = "#14140f";
    context.fillRect(0, 0, width, height);
    const data = buffer.getChannelData(0);
    const step = Math.max(1, Math.floor(data.length / width));
    context.fillStyle = "#f2c518";
    const middle = height / 2;
    for (let x = 0; x < width; x += 1) {
      const start = Math.floor(x * step);
      let peak = 0;
      for (let i = start; i < Math.min(data.length, start + step); i += 4) peak = Math.max(peak, Math.abs(data[i] ?? 0));
      const bar = Math.max(1, peak * (height - 12));
      context.fillRect(x, middle - bar / 2, 1, bar);
    }
    if (position > 0) {
      const x = Math.min(width, (position / buffer.duration) * width);
      context.fillStyle = playing ? "#ffffff" : "#9a978b";
      context.fillRect(x, 0, 2, height);
    }
  }, [buffer, playing, position]);
  return <canvas ref={canvasRef} className="ae-waveform" role="img" aria-label={strings.waveformLabel} />;
}

function ResponseChart({ gains, sampleRate, strings }: { gains: number[]; sampleRate: number; strings: EqualizerStrings }) {
  const response = useMemo(() => calculateResponse(gains, sampleRate), [gains, sampleRate]);
  const width = 720;
  const height = 156;
  const x = (frequency: number) => ((Math.log10(frequency) - Math.log10(20)) / (Math.log10(16000) - Math.log10(20))) * width;
  const y = (db: number) => height / 2 - (Math.max(-12, Math.min(12, db)) / 12) * (height / 2 - 10);
  const path = response.map((point, index) => `${index === 0 ? "M" : "L"}${x(point.frequency).toFixed(2)},${y(point.db).toFixed(2)}`).join(" ");
  return (
    <figure className="ae-response">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={strings.responseLabel} preserveAspectRatio="none">
        <line x1="0" y1={height / 2} x2={width} y2={height / 2} stroke="#ccc8ba" strokeWidth="1" />
        {BAND_FREQUENCIES.map((frequency) => <line key={frequency} x1={x(frequency)} y1="0" x2={x(frequency)} y2={height} stroke="#e5e1d5" strokeWidth="1" />)}
        <path d={path} fill="none" stroke="#14140f" strokeWidth="3" vectorEffect="non-scaling-stroke" />
      </svg>
      <figcaption aria-hidden="true"><span>20 Hz</span><span>0 dB</span><span>16 kHz</span></figcaption>
    </figure>
  );
}

export function AudioEqualizer({ strings }: { strings: EqualizerStrings }) {
  const [phase, setPhase] = useState<Phase>("empty");
  const [audio, setAudio] = useState<LoadedAudio | null>(null);
  const [gains, setGains] = useState<number[]>(() => Array(10).fill(0));
  const [outputGain, setOutputGain] = useState(0);
  const [activePreset, setActivePreset] = useState<PresetId>("flat");
  const [exportFormat, setExportFormat] = useState<ExportFormat>("wav");
  const [progress, setProgress] = useState(0);
  const [progressStage, setProgressStage] = useState("");
  const [error, setError] = useState("");
  const [failReason, setFailReason] = useState("");
  const [cancelled, setCancelled] = useState(false);
  const [notice, setNotice] = useState("");
  const [dragging, setDragging] = useState(false);
  const [sourceMode, setSourceMode] = useState<SourceMode>("equalized");
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [result, setResult] = useState<SuccessState | null>(null);
  const [downloads, setDownloads] = useState<{ wav: DownloadEntry | null; mp3: DownloadEntry | null }>({ wav: null, mp3: null });
  const [hasInteracted, setHasInteracted] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const regionRef = useRef<HTMLDivElement>(null);
  const playButtonRef = useRef<HTMLButtonElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const filtersRef = useRef<BiquadFilterNode[]>([]);
  const outputNodeRef = useRef<GainNode | null>(null);
  const startedAtRef = useRef(0);
  const offsetRef = useRef(0);
  const operationRef = useRef(0);
  const positionFrameRef = useRef<number | null>(null);
  const sourceModeRef = useRef<SourceMode>(sourceMode);
  const playingRef = useRef(false);
  const gainsRef = useRef(gains);
  const outputGainRef = useRef(outputGain);

  useEffect(() => { sourceModeRef.current = sourceMode; }, [sourceMode]);
  useEffect(() => { gainsRef.current = gains; }, [gains]);
  useEffect(() => { outputGainRef.current = outputGain; }, [outputGain]);
  const clearResult = useCallback(() => {
    setResult(null);
    setDownloads((current) => {
      if (current.wav) URL.revokeObjectURL(current.wav.url);
      if (current.mp3) URL.revokeObjectURL(current.mp3.url);
      return { wav: null, mp3: null };
    });
  }, []);

  const updatePosition = useCallback(() => {
    const buffer = audio?.buffer;
    const context = audioContextRef.current;
    if (buffer && context && playingRef.current) {
      const next = Math.min(buffer.duration, offsetRef.current + context.currentTime - startedAtRef.current);
      setPosition(next);
      if (next >= buffer.duration) {
        playingRef.current = false;
        setPlaying(false);
        offsetRef.current = 0;
        setPosition(0);
      }
    }
    if (playingRef.current) positionFrameRef.current = requestAnimationFrame(updatePosition);
  }, [audio?.buffer]);

  const stopPlayback = useCallback((reset = false) => {
    try { sourceRef.current?.stop(); } catch { /* source already stopped */ }
    sourceRef.current?.disconnect();
    sourceRef.current = null;
    playingRef.current = false;
    setPlaying(false);
    if (positionFrameRef.current) cancelAnimationFrame(positionFrameRef.current);
    positionFrameRef.current = null;
    if (reset) {
      offsetRef.current = 0;
      setPosition(0);
    }
  }, []);

  const startPlayback = useCallback(async (requestedMode: SourceMode = sourceModeRef.current, requestedOffset = offsetRef.current) => {
    if (!audio) return;
    try {
      stopPlayback(false);
      const AudioContextConstructor = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextConstructor) throw new Error(strings.browserError);
      const context = audioContextRef.current ?? new AudioContextConstructor({ sampleRate: audio.buffer.sampleRate });
      audioContextRef.current = context;
      await context.resume();
      const source = context.createBufferSource();
      source.buffer = audio.buffer;
      sourceRef.current = source;
      if (requestedMode === "equalized") {
        const chain = createFilterChain(context, { gains: gainsRef.current, outputGain: outputGainRef.current });
        source.connect(chain.filters[0] as BiquadFilterNode);
        chain.output.connect(context.destination);
        filtersRef.current = chain.filters;
        outputNodeRef.current = chain.output;
      } else {
        source.connect(context.destination);
        filtersRef.current = [];
        outputNodeRef.current = null;
      }
      const offset = Math.max(0, Math.min(requestedOffset, audio.buffer.duration - 0.001));
      offsetRef.current = offset;
      startedAtRef.current = context.currentTime;
      source.onended = () => {
        if (sourceRef.current !== source) return;
        const finished = offsetRef.current + context.currentTime - startedAtRef.current >= audio.buffer.duration - 0.08;
        if (finished) {
          playingRef.current = false;
          setPlaying(false);
          offsetRef.current = 0;
          setPosition(0);
        }
      };
      source.start(0, offset);
      sourceModeRef.current = requestedMode;
      setSourceMode(requestedMode);
      playingRef.current = true;
      setPlaying(true);
      positionFrameRef.current = requestAnimationFrame(updatePosition);
    } catch (reason) {
      const failure = makeFailure(reason, strings);
      setError(failure.message);
      setFailReason(failure.reason);
      setPhase("error");
    }
  }, [audio, stopPlayback, strings, updatePosition]);

  useEffect(() => {
    if (!audioContextRef.current) return;
    filtersRef.current.forEach((filter, index) => {
      filter.gain.setTargetAtTime(clampGain(gains[index] ?? 0), audioContextRef.current?.currentTime ?? 0, 0.015);
    });
    outputNodeRef.current?.gain.setTargetAtTime(10 ** (clampGain(outputGain) / 20), audioContextRef.current?.currentTime ?? 0, 0.015);
  }, [gains, outputGain]);

  useEffect(() => {
    if (!downloads.wav && !downloads.mp3) return;
    return () => {
      if (downloads.wav) URL.revokeObjectURL(downloads.wav.url);
      if (downloads.mp3) URL.revokeObjectURL(downloads.mp3.url);
    };
  }, [downloads]);

  useEffect(() => () => {
    operationRef.current += 1;
    try { sourceRef.current?.stop(); } catch { /* no active source */ }
    void audioContextRef.current?.close();
  }, []);

  const loadFile = useCallback(async (file: File) => {
    const validation = validateFile(file, strings);
    if (validation) {
      setError(validation);
      setFailReason("unsupported_format");
      setPhase("error");
      return;
    }
    const operation = ++operationRef.current;
    stopPlayback(true);
    clearResult();
    setError("");
    setFailReason("");
    setNotice("");
    setCancelled(false);
    setPhase("decoding");
    setProgress(0.02);
    setProgressStage(strings.stageRead);
    setHasInteracted(true);
    try {
      const bytes = await readFile(file, setProgress);
      if (operation !== operationRef.current) return;
      setProgressStage(strings.stageDecode);
      setProgress(0.9);
      const AudioContextConstructor = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextConstructor) throw new Error(strings.browserError);
      const decodeContext = audioContextRef.current ?? new AudioContextConstructor();
      audioContextRef.current = decodeContext;
      const emptyWave = readEmptyWaveFormat(bytes);
      const decoded = emptyWave
        ? decodeContext.createBuffer(emptyWave.channels, emptyWave.sampleRate, emptyWave.sampleRate)
        : await decodeContext.decodeAudioData(bytes.slice(0));
      if (operation !== operationRef.current) return;
      if (!Number.isFinite(decoded.duration)) throw new Error("decode empty audio");
      // A zero-data but otherwise valid WAV still opens in audio players. Give
      // its empty stream one second of silence so preview and export remain
      // usable instead of failing in OfflineAudioContext with a zero length.
      const buffer = decoded.length
        ? decoded
        : decodeContext.createBuffer(Math.max(1, decoded.numberOfChannels), decoded.sampleRate, decoded.sampleRate);
      setAudio({ buffer, name: file.name, size: file.size });
      setPosition(0);
      offsetRef.current = 0;
      setPhase("ready");
      setProgress(1);
      setNotice(strings.fileReady);
      } catch (reason) {
      if (operation !== operationRef.current) return;
      const failure = makeFailure(reason, strings);
      setError(failure.message);
      setFailReason(failure.reason);
      setPhase("error");
    }
  }, [clearResult, stopPlayback, strings]);

  const loadSample = useCallback(async () => {
    const operation = ++operationRef.current;
    stopPlayback(true);
    clearResult();
    setPhase("decoding");
    setProgress(0.02);
    setProgressStage(strings.stageRead);
    setError("");
    setFailReason("");
    setCancelled(false);
    setHasInteracted(true);
    try {
      const response = await fetch("/audio/airport-lounge.m4a");
      if (!response.ok) throw new Error("sample unavailable");
      const total = Number(response.headers.get("content-length")) || 1;
      const bytes = await readFile(new File([await response.arrayBuffer()], "Airport Lounge - Kevin MacLeod.mp3", { type: "audio/mpeg" }), (value) => setProgress(value * 0.85));
      if (operation !== operationRef.current) return;
      setProgress(0.9);
      setProgressStage(strings.stageDecode);
      const AudioContextConstructor = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextConstructor) throw new Error(strings.browserError);
      const context = audioContextRef.current ?? new AudioContextConstructor();
      audioContextRef.current = context;
      const buffer = await context.decodeAudioData(bytes.slice(0));
      if (operation !== operationRef.current) return;
      setAudio({ buffer, name: strings.sampleName, size: total, sourceName: "Airport Lounge — Kevin MacLeod" });
      setPhase("ready");
      setProgress(1);
      setNotice(strings.fileReady);
    } catch (reason) {
      if (operation !== operationRef.current) return;
      const failure = makeFailure(reason, strings);
      setError(failure.message);
      setFailReason(failure.reason);
      setPhase("error");
    }
  }, [clearResult, stopPlayback, strings]);

  const cancelJob = useCallback(() => {
    operationRef.current += 1;
    setPhase(audio ? "ready" : "empty");
    setNotice(strings.cancelled);
    setError("");
    setCancelled(true);
    setProgress(0);
  }, [audio, strings]);

  const editAnother = useCallback(() => {
    stopPlayback(true);
    clearResult();
    setAudio(null);
    setPhase("empty");
    setNotice("");
    setError("");
    setFailReason("");
    setCancelled(false);
    setProgress(0);
    regionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [clearResult, stopPlayback]);

  const applyPreset = useCallback((presetId: PresetId) => {
    const preset = PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    setGains([...preset.gains]);
    setActivePreset(presetId);
    setNotice(token(strings.presetApplied, { preset: preset.label }));
    clearResult();
  }, [clearResult, strings]);

  const changeGain = useCallback((index: number, value: number) => {
    setGains((current) => current.map((gain, band) => band === index ? clampGain(value) : gain));
    setActivePreset("custom");
    clearResult();
  }, [clearResult]);

  const downloadWhenReady = useCallback((format: ExportFormat) => {
    // Export makes both formats from the same render. If a visitor asks for a
    // download while that work is still running, wait for its real blob URL
    // and activate the completed download rather than creating a second job.
    const timer = window.setInterval(() => {
      const link = regionRef.current?.querySelector<HTMLAnchorElement>(`a[data-download-format="${format}"][href]`);
      if (!link) return;
      window.clearInterval(timer);
      link.click();
    }, 40);
    window.setTimeout(() => window.clearInterval(timer), 180000);
  }, []);

  const exportAudio = useCallback(async (format: ExportFormat) => {
    if (!audio) {
      setNotice(strings.exportNeedsFile);
      inputRef.current?.focus();
      return;
    }
    const operation = ++operationRef.current;
    clearResult();
    setError("");
    setFailReason("");
    setNotice("");
    setCancelled(false);
    setPhase("rendering");
    setProgress(0.02);
    setProgressStage(strings.stageRender);
    setHasInteracted(true);
    let cancelled = false;
    try {
      const settings = { gains: [...gains], outputGain };
      const rendered = await renderOffline(audio.buffer, settings, {
        onProgress: setProgress,
        shouldCancel: () => operation !== operationRef.current,
      });
      if (operation !== operationRef.current) return;
      // One render feeds both promised formats: the success area always offers
      // the WAV and the MP3 download, whichever format was selected first.
      const stem = safeFileStem(audio.name);
      const nextDownloads: { wav: DownloadEntry | null; mp3: DownloadEntry | null } = { wav: null, mp3: null };
      if (44 + rendered.length * Math.min(2, rendered.numberOfChannels) * 2 <= MAX_WAV_BYTES) {
        setPhase("encoding");
        setProgressStage(strings.encodingWav);
        setProgress(0);
        const wavBlob = encodeWav(rendered);
        nextDownloads.wav = { blob: wavBlob, url: URL.createObjectURL(wavBlob), bytes: wavBlob.size, fileName: `${stem}-equalized.wav` };
      }
      if (operation !== operationRef.current) {
        if (nextDownloads.wav) URL.revokeObjectURL(nextDownloads.wav.url);
        return;
      }
      setPhase("encoding");
      setProgressStage(strings.encodingMp3);
      setProgress(0);
      const mp3Blob = await encodeMp3(rendered, 128, (value) => {
        if (operation !== operationRef.current) cancelled = true;
        setProgress(value);
      });
      if (cancelled || operation !== operationRef.current) {
        if (nextDownloads.wav) URL.revokeObjectURL(nextDownloads.wav.url);
        return;
      }
      nextDownloads.mp3 = { blob: mp3Blob, url: URL.createObjectURL(mp3Blob), bytes: mp3Blob.size, fileName: `${stem}-equalized.mp3` };
      setDownloads(nextDownloads);
      setResult({ settings, primary: format });
      setPhase("success");
      setProgress(1);
      setNotice(strings.downloadReady);
      track("export", { format, bytes: nextDownloads.wav?.bytes ?? nextDownloads.mp3?.bytes });
    } catch (reason) {
      if (operation !== operationRef.current) return;
      const failure = makeFailure(reason, strings);
      setError(failure.message);
      setFailReason(failure.reason);
      setPhase("error");
    }
  }, [audio, clearResult, gains, outputGain, strings]);

  const togglePlayback = useCallback(() => {
    if (playingRef.current) {
      const context = audioContextRef.current;
      if (context) offsetRef.current = Math.min(audio?.buffer.duration ?? 0, offsetRef.current + context.currentTime - startedAtRef.current);
      stopPlayback(false);
    } else void startPlayback();
  }, [audio?.buffer.duration, startPlayback, stopPlayback]);

  const switchSource = useCallback((mode: SourceMode) => {
    setSourceMode(mode);
    sourceModeRef.current = mode;
    if (playingRef.current) {
      const context = audioContextRef.current;
      if (context) offsetRef.current = Math.min(audio?.buffer.duration ?? 0, offsetRef.current + context.currentTime - startedAtRef.current);
      void startPlayback(mode, offsetRef.current);
    } else {
      try { sourceRef.current?.stop(); } catch { /* stopped */ }
      sourceRef.current = null;
      filtersRef.current = [];
      outputNodeRef.current = null;
    }
  }, [audio?.buffer.duration, startPlayback]);

  const seek = useCallback((value: number) => {
    if (!audio) return;
    offsetRef.current = value;
    setPosition(value);
    if (playingRef.current) void startPlayback(sourceModeRef.current, value);
  }, [audio, startPlayback]);

  const onFileInput = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) void loadFile(file);
  };
  const onFileInputClick = (event: MouseEvent<HTMLInputElement>) => {
    // Allow re-choosing the same file: clear before the dialog opens. Never clear inside change —
    // the chosen file must stay on the input for the visitor and any measurement right after selection.
    event.currentTarget.value = "";
  };
  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void loadFile(file);
  };
  const onZoneKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      inputRef.current?.click();
    }
  };
  const isWorking = phase === "decoding" || phase === "rendering" || phase === "encoding";
  // Funnel vocabulary the measurement kit reads (lib/shipsite-steps.ts TOOL_FRAME):
  // loading/working count a started run, success/ready a finished one, and
  // data-error carries the reason the run did not finish.
  const frameState = cancelled
    ? "error"
    : phase === "decoding" ? "loading"
    : phase === "rendering" || phase === "encoding" ? "working"
    : phase;
  const isBusyExport = phase === "rendering" || phase === "encoding";
  const playLabel = playing
    ? sourceMode === "original" ? strings.pauseOriginal : strings.pauseEqualized
    : sourceMode === "original" ? strings.playOriginal : strings.playEqualized;
  const currentPreset = PRESETS.find((preset) => preset.id === activePreset);
  const appliedLabel = currentPreset?.label ?? strings.settingsCustom;
  const duration = audio?.buffer.duration ?? 0;

  return (
    <>
    <div
      ref={regionRef}
      className={`ae-tool ss-tool ae-panel ${audio ? "has-audio" : "is-empty"}`}
      data-tool="browser-audio-equalizer"
      data-capability="browser-audio-equalizer"
      data-operation="audio-equalize"
      data-tool-primary='[data-action="export"]'
      data-tool-id="browser-audio-equalizer"
      data-state={frameState}
      data-error={cancelled ? "cancelled" : failReason || undefined}
      id="tool"
    >
      <div
        className={`ae-upload ${dragging ? "is-dragging" : ""} ${audio ? "is-loaded" : ""}`}
        role="region"
        aria-label={strings.dropTitle}
        tabIndex={0}
        onKeyDown={onZoneKey}
        onDragEnter={(event) => { event.preventDefault(); setDragging(true); }}
        onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = "copy"; setDragging(true); }}
        onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false); }}
        onDrop={onDrop}
      >
        <input ref={inputRef} data-tool-input="audio-file" type="file" accept="audio/*,.mp3,.wav,.ogg,.flac,.m4a,.webm,.aac,.mp4,.opus" onClick={onFileInputClick} onChange={onFileInput} className="ae-file-input" aria-label={strings.chooseFile} />
        <div className="ae-upload-icon" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M8 19v10h8l10 8V11L16 19H8Zm23-2c3 3 3 11 0 14m5-19c6 6 6 18 0 24" /></svg></div>
        <div className="ae-upload-copy">
          <strong>{audio ? audio.name : dragging ? strings.dropHere : strings.dropTitle}</strong>
          <span>{audio ? `${strings.fileLoaded} · ${Math.floor(duration / 60)}:${String(Math.floor(duration % 60)).padStart(2, "0")} · ${audio.buffer.numberOfChannels === 2 ? strings.stereo : token(strings.channelCount, { count: audio.buffer.numberOfChannels })}` : strings.fileHint}</span>
        </div>
        <button type="button" className="ae-choose" onClick={() => inputRef.current?.click()}>{audio || phase === "error" ? strings.chooseAnother : strings.chooseFile}</button>
      </div>
      <div className="ae-under-upload">
        <button type="button" className="ae-sample" data-shipsite-example onClick={() => void loadSample()} disabled={isWorking}>{strings.sample}</button>
      </div>

      <div className="ae-selects">
        <label><span>{strings.presetLabel}</span><select aria-label={strings.presetLabel} data-input="preset" data-tool-input="preset" value={activePreset} onChange={(event) => applyPreset(event.target.value as PresetId)} disabled={isWorking}>{PRESETS.map((preset) => <option key={preset.id} value={preset.id}>{preset.id === "flat" ? strings.reset : preset.label}</option>)}</select></label>
        <label><span>{strings.exportFormat}</span><select aria-label={strings.exportFormat} data-input="export-format" data-tool-input="export-format" value={exportFormat} onChange={(event) => { setExportFormat(event.target.value as ExportFormat); clearResult(); }} disabled={isWorking}><option value="wav">{strings.wav}</option><option value="mp3">{strings.mp3}</option></select></label>
      </div>
      <div className="ae-export-row">
        <button type="button" className="ae-export-primary primary" data-action="export" data-jtbd-action="export" aria-disabled={isWorking} onClick={() => { if (!audio) { setNotice(strings.exportNeedsFile); inputRef.current?.focus(); return; } void exportAudio(exportFormat); }}>{!audio ? strings.exportNeedsFile : isBusyExport ? phase === "rendering" ? strings.renderingShort : strings.encodingShort : exportFormat === "wav" ? strings.exportWav : strings.exportMp3}</button>
      </div>

      {(isWorking || notice || error) && (
        <div className={`ae-feedback ${error ? "has-error" : ""}`} data-testid="tool-status" data-tool-output>
          {isWorking && <>
            <div className="ae-progress-copy"><strong>{progressStage}</strong><span>{Math.round(progress * 100)}%</span></div>
            <div className="ae-progress" role="progressbar" aria-label={strings.progress} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}><span style={{ transform: `scaleX(${progress})` }} /></div>
            <div className="ae-steps" role="group" aria-label={progressStage}>
              {[strings.stageRead, strings.stageDecode, strings.stageRender, strings.stageEncode].map((stage) => <span key={stage} className={progressStage === stage ? "is-current" : ""}>{stage}</span>)}
            </div>
            <button type="button" className="ae-cancel" onClick={cancelJob}>{strings.cancel}</button>
          </>}
          {notice && !isWorking && <p role="status" aria-live="polite">{notice}</p>}
          {error && <div className="ae-error" role="alert"><strong>{audio ? strings.exportErrorTitle : strings.loadErrorTitle}</strong><p>{error} {strings.chooseAnother}.</p><p>{strings.memoryAdvice}</p>{audio && <button type="button" className="ae-retry" onClick={() => void exportAudio(exportFormat)}>{strings.retry}</button>}</div>}
        </div>
      )}

      {isBusyExport && (
        <div className="ae-download-pending" role="group" aria-label={strings.resultTitle}>
          <button type="button" className="ae-download" data-action="download" data-download-format={exportFormat} onClick={() => downloadWhenReady(exportFormat)}>
            {exportFormat === "wav" ? strings.downloadWav : strings.downloadMp3}
          </button>
        </div>
      )}

      {audio && <>
        <Waveform buffer={audio.buffer} playing={playing} position={position} strings={strings} />
        <div className="ae-bands-wrap" id="ae-bands">
          <ResponseChart gains={gains} sampleRate={audio.buffer.sampleRate} strings={strings} />

          <div className="ae-bands" role="group" aria-label={strings.adjust}>
            {BAND_FREQUENCIES.map((frequency, index) => <label className="ae-band" key={frequency}>
              <output htmlFor={`ae-band-${index}`} aria-live="off">{(gains[index] ?? 0) > 0 ? "+" : ""}{(gains[index] ?? 0).toFixed(1)}<small>dB</small></output>
              <span className="ae-slider-shell">
                <input id={`ae-band-${index}`} data-input={`band-${frequency}`} data-tool-input={`band-${frequency}`} type="range" min="-12" max="12" step="0.1" value={gains[index] ?? 0} onChange={(event) => changeGain(index, Number(event.target.value))} aria-label={`${bandLabel(frequency)} ${strings.gain}`} aria-valuetext={`${gains[index] ?? 0} decibels`} style={{ "--fill": `${((gains[index] ?? 0) + 12) / 24 * 100}%` } as React.CSSProperties} />
              </span>
              <span className="ae-band-frequency">{bandLabel(frequency)}<small>{frequency >= 1000 ? strings.khz : strings.hz}</small></span>
            </label>)}
          </div>
          <label className="ae-output-gain"><span>{strings.outputGain}</span><input id="output-gain" data-input="output-gain" data-tool-input="output-gain" aria-label={strings.outputGain} type="range" min="-12" max="12" step="0.1" value={outputGain} onChange={(event) => { setOutputGain(Number(event.target.value)); clearResult(); }} style={{ "--fill": `${(outputGain + 12) / 24 * 100}%` } as React.CSSProperties} /><output>{outputGain > 0 ? "+" : ""}{outputGain.toFixed(1)} dB</output></label>
        </div>

        <section className="ae-player" aria-label={strings.preview}>
          <div className="ae-ab" role="group" aria-label={strings.abGroup}>
            <button type="button" aria-pressed={sourceMode === "original"} className={sourceMode === "original" ? "is-active" : ""} onClick={() => switchSource("original")}>{strings.original}</button>
            <button type="button" aria-pressed={sourceMode === "equalized"} className={sourceMode === "equalized" ? "is-active" : ""} onClick={() => switchSource("equalized")}>{strings.equalized}</button>
          </div>
          <button ref={playButtonRef} type="button" className="ae-play" aria-label={playLabel} data-testid="preview-play" onClick={togglePlayback}>{playing ? strings.pause : strings.play}</button>
          <div className="ae-timeline"><span>{Math.floor(position / 60)}:{String(Math.floor(position % 60)).padStart(2, "0")}</span><input type="range" min="0" max={duration} step="0.01" value={Math.min(position, duration)} onChange={(event) => seek(Number(event.target.value))} aria-label={strings.seek} style={{ "--fill": `${duration ? position / duration * 100 : 0}%` } as React.CSSProperties} /><span>{Math.floor(duration / 60)}:{String(Math.floor(duration % 60)).padStart(2, "0")}</span></div>
        </section>


      </>}

      {result && phase === "success" && <section className="ae-result" data-state="success" aria-label={strings.resultTitle}>
        <div><strong>{strings.resultTitle}</strong><span>{strings.resultHint}</span></div>
        <dl><div><dt>{strings.appliedSettings}</dt><dd>{appliedLabel}; {strings.outputGain} {result.settings.outputGain > 0 ? "+" : ""}{result.settings.outputGain.toFixed(1)} dB</dd></div></dl>
        {downloads.wav && <>
          <a className={`ae-download${result.primary === "wav" ? "" : " is-secondary"}`} data-action="download" data-download-format="wav" data-shipsite-export="wav" href={downloads.wav.url} download={downloads.wav.fileName} aria-describedby="ae-download-note-wav">{strings.downloadWav}</a>
          <span className="ae-download-note" id="ae-download-note-wav">{strings.wavDescription} · {(downloads.wav.bytes / 1024 / 1024).toFixed(1)} MB</span>
        </>}
        {!downloads.wav && <span className="ae-download-note" id="ae-download-note-wav">{strings.memoryError}</span>}
        {downloads.mp3 && <>
          <a className={`ae-download${result.primary === "mp3" ? "" : " is-secondary"}`} data-action="download" data-download-format="mp3" data-shipsite-export="mp3" href={downloads.mp3.url} download={downloads.mp3.fileName} aria-describedby="ae-download-note-mp3">{strings.downloadMp3}</a>
          <span className="ae-download-note" id="ae-download-note-mp3">{strings.mp3Description} · {(downloads.mp3.bytes / 1024 / 1024).toFixed(1)} MB</span>
        </>}
        <button type="button" className="ae-edit-another" onClick={editAnother}>{strings.editAnother}</button>
      </section>}

      {!audio && !isWorking && <div className="ae-empty-guide" aria-hidden="true"><span>32 Hz</span><span>16 kHz</span><span>±12 dB</span><span>WAV + MP3</span></div>}
    </div>
    <div className="ae-tool-notes">
      <p className="ae-privacy-line">{strings.localNote}</p>
      <p className="ae-credit" data-shipsite-example-credit>{strings.sampleCredit} <a href="https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100806" target="_blank" rel="noreferrer">{strings.licence}</a></p>
    </div>
    </>
  );
}
