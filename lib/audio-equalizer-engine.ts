// Static import, not a dynamic one: the encoder lands in the main bundle and
// an export never waits on a runtime chunk fetch to start encoding.
import { Mp3Encoder } from "@breezystack/lamejs";

export const BAND_FREQUENCIES = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000] as const;

export type EqualizerGains = number[];
export type ExportFormat = "wav" | "mp3";
export type PresetId = "flat" | "bass-boost" | "treble-boost" | "vocal" | "podcast" | "warm" | "bright" | "rock" | "electronic" | "custom";
export type RenderProgress = (percent: number) => void;

export interface ExportResult {
  blob: Blob;
  url: string;
  format: ExportFormat;
  bytes: number;
  fileName: string;
  settings: EqSettings;
}

export interface PresetDefinition {
  id: string;
  label: string;
  gains: EqualizerGains;
}

export const PRESETS: readonly PresetDefinition[] = [
  { id: "flat", label: "Flat / Reset", gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { id: "bass-boost", label: "Bass Boost", gains: [7, 6, 4.5, 2, 0, -0.5, 0, 0, 1, 1] },
  { id: "treble-boost", label: "Treble Boost", gains: [0, 0, -1, -1, 0, 1, 2.5, 4, 5.5, 6.5] },
  { id: "vocal", label: "Vocal", gains: [-3, -2, 0, 1, 2.5, 3.5, 4, 3, 1.5, -1] },
  { id: "podcast", label: "Podcast", gains: [-4, -2, 0, 2, 3, 3, 2, 1, -2, -4] },
  { id: "warm", label: "Warm Style", gains: [3, 2, 1, 0, -1, 0, 1, 0, -1, -2] },
  { id: "bright", label: "Bright Style", gains: [-1, -1, 0, 0, 1, 2, 3, 4, 5, 4] },
  { id: "rock", label: "Rock Style", gains: [5, 4, 2, -1, -2, 1, 3, 4, 4, 3] },
  { id: "electronic", label: "Electronic Style", gains: [6, 5, 2, 0, -1, 0, 2, 3, 4, 5] },
] as const;

export interface EqSettings {
  gains: EqualizerGains;
  outputGain: number;
}

export interface FilterChain {
  filters: BiquadFilterNode[];
  output: GainNode;
}

export function createFilterChain(context: BaseAudioContext, settings: EqSettings): FilterChain {
  const filters: BiquadFilterNode[] = [];
  for (const [index, frequency] of BAND_FREQUENCIES.entries()) {
    const filter = context.createBiquadFilter();
    filter.type = index === 0 ? "lowshelf" : index === BAND_FREQUENCIES.length - 1 ? "highshelf" : "peaking";
    filter.frequency.value = frequency;
    filter.Q.value = index === 0 || index === BAND_FREQUENCIES.length - 1 ? 0.75 : 1.1;
    filter.gain.value = clampGain(settings.gains[index] ?? 0);
    if (index > 0) filters[index - 1]?.connect(filter);
    filters.push(filter);
  }
  const output = context.createGain();
  output.gain.value = decibelsToGain(settings.outputGain);
  filters[filters.length - 1]?.connect(output);
  return { filters, output };
}

export function clampGain(value: number): number {
  return Math.max(-12, Math.min(12, Number.isFinite(value) ? value : 0));
}

export function decibelsToGain(decibels: number): number {
  return 10 ** (clampGain(decibels) / 20);
}

export async function renderEqualizedAudio(
  buffer: AudioBuffer,
  settings: EqSettings,
  onProgress: RenderProgress,
  shouldCancel: () => boolean,
): Promise<AudioBuffer> {
  if (!buffer.length || !buffer.numberOfChannels) throw new Error("The decoded audio is empty.");
  const frameCount = buffer.length;
  const context = new OfflineAudioContext(buffer.numberOfChannels, frameCount, buffer.sampleRate);
  const source = context.createBufferSource();
  source.buffer = buffer;
  const chain = createFilterChain(context, settings);
  source.connect(chain.filters[0]);
  chain.output.connect(context.destination);
  source.start(0);

  // Progress checkpoints suspend the render; each suspend/resume round-trip
  // costs more than a whole short render, so clips under 2s render in one pass
  // (same rendered audio; the progress line simply completes at once).
  const checkpoints = buffer.duration >= 2
    ? Array.from({ length: 24 }, (_, index) => ((index + 1) / 25) * buffer.duration)
        .filter((time) => time < buffer.duration - 0.001)
    : [];
  let checkpointIndex = 0;
  onProgress(1);
  const rendering = context.startRendering();
  for (const time of checkpoints) {
    const suspended = context.suspend(time).then(async () => {
      checkpointIndex += 1;
      onProgress(Math.round((checkpointIndex / (checkpoints.length + 1)) * 100));
      await context.resume();
    });
    // Older engines may reject a scheduled suspend. Rendering still completes
    // through the same OfflineAudioContext path and the final state is exact.
    suspended.catch(() => undefined);
  }
  const rendered = await rendering;
  if (shouldCancel()) throw new DOMException("Rendering cancelled", "AbortError");
  onProgress(100);
  return rendered;
}

export function encodeWav(buffer: AudioBuffer): Blob {
  const channels = Math.min(2, buffer.numberOfChannels);
  const bytesPerSample = 2;
  const dataLength = buffer.length * channels * bytesPerSample;
  const arrayBuffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(arrayBuffer);
  writeAscii(view, 0, "RIFF");
  view.setUint32(4, 36 + dataLength, true);
  writeAscii(view, 8, "WAVE");
  writeAscii(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * channels * bytesPerSample, true);
  view.setUint16(32, channels * bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, "data");
  view.setUint32(40, dataLength, true);

  const channelData = Array.from({ length: channels }, (_, channel) => buffer.getChannelData(channel));
  let offset = 44;
  for (let frame = 0; frame < buffer.length; frame += 1) {
    for (let channel = 0; channel < channels; channel += 1) {
      const sample = Math.max(-1, Math.min(1, channelData[channel][frame]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([arrayBuffer], { type: "audio/wav" });
}

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let index = 0; index < text.length; index += 1) view.setUint8(offset + index, text.charCodeAt(index));
}

export function sanitizeFileStem(name: string): string {
  const stem = name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9 _-]+/g, "-").trim();
  return (stem || "audio").slice(0, 100);
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function formatDuration(seconds: number): string {
  const safeSeconds = Math.max(0, Math.round(Number.isFinite(seconds) ? seconds : 0));
  return `${Math.floor(safeSeconds / 60)}:${String(safeSeconds % 60).padStart(2, "0")}`;
}

export function formatFrequency(frequency: number): string {
  return frequency >= 1000 ? `${frequency / 1000} kHz` : `${frequency} Hz`;
}

export function formatDecibels(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return `${rounded > 0 ? "+" : ""}${rounded.toFixed(1)} dB`;
}

export function waveformPeaks(buffer: AudioBuffer, count = 720): number[] {
  const channel = buffer.getChannelData(0);
  const blockSize = Math.max(1, Math.floor(channel.length / count));
  const peaks: number[] = [];
  for (let block = 0; block < count; block += 1) {
    const start = block * blockSize;
    const end = Math.min(channel.length, start + blockSize);
    let peak = 0;
    const stride = Math.max(1, Math.floor((end - start) / 80));
    for (let index = start; index < end; index += stride) peak = Math.max(peak, Math.abs(channel[index]));
    peaks.push(peak);
  }
  return peaks;
}

interface BiquadCoefficients { b0: number; b1: number; b2: number; a0: number; a1: number; a2: number }

function biquadCoefficients(type: BiquadFilterType, frequency: number, q: number, gain: number, sampleRate: number): BiquadCoefficients {
  const safeFrequency = Math.min(frequency, sampleRate / 2 - 1);
  const w0 = 2 * Math.PI * safeFrequency / sampleRate;
  const cos = Math.cos(w0);
  const sin = Math.sin(w0);
  const alpha = sin / (2 * q);
  const a = 10 ** (gain / 40);
  if (type === "lowshelf" || type === "highshelf") {
    const shelfAlpha = sin / 2 * Math.sqrt(2);
    const twoSqrtAAlpha = 2 * Math.sqrt(a) * shelfAlpha;
    if (type === "lowshelf") {
      return {
        b0: a * ((a + 1) - (a - 1) * cos + twoSqrtAAlpha),
        b1: 2 * a * ((a - 1) - (a + 1) * cos),
        b2: a * ((a + 1) - (a - 1) * cos - twoSqrtAAlpha),
        a0: (a + 1) + (a - 1) * cos + twoSqrtAAlpha,
        a1: -2 * ((a - 1) + (a + 1) * cos),
        a2: (a + 1) + (a - 1) * cos - twoSqrtAAlpha,
      };
    }
    return {
      b0: a * ((a + 1) + (a - 1) * cos + twoSqrtAAlpha),
      b1: -2 * a * ((a - 1) + (a + 1) * cos),
      b2: a * ((a + 1) + (a - 1) * cos - twoSqrtAAlpha),
      a0: (a + 1) - (a - 1) * cos + twoSqrtAAlpha,
      a1: 2 * ((a - 1) - (a + 1) * cos),
      a2: (a + 1) - (a - 1) * cos - twoSqrtAAlpha,
    };
  }
  return {
    b0: 1 + alpha * a,
    b1: -2 * cos,
    b2: 1 - alpha * a,
    a0: 1 + alpha / a,
    a1: -2 * cos,
    a2: 1 - alpha / a,
  };
}

export function responseCurve(settings: EqSettings, sampleRate = 44100, points = 180): { x: number; y: number; db: number }[] {
  const filters = BAND_FREQUENCIES.map((frequency, index) => biquadCoefficients(
    index === 0 ? "lowshelf" : index === BAND_FREQUENCIES.length - 1 ? "highshelf" : "peaking",
    frequency,
    index === 0 || index === BAND_FREQUENCIES.length - 1 ? 0.75 : 1.1,
    clampGain(settings.gains[index] ?? 0),
    sampleRate,
  ));
  const minLog = Math.log10(20);
  const maxLog = Math.log10(20000);
  return Array.from({ length: points }, (_, index) => {
    const ratio = index / (points - 1);
    const frequency = 10 ** (minLog + ratio * (maxLog - minLog));
    const omega = 2 * Math.PI * frequency / sampleRate;
    const cos1 = Math.cos(-omega);
    const sin1 = Math.sin(-omega);
    const cos2 = Math.cos(-2 * omega);
    const sin2 = Math.sin(-2 * omega);
    let db = settings.outputGain;
    for (const c of filters) {
      const numeratorReal = c.b0 + c.b1 * cos1 + c.b2 * cos2;
      const numeratorImag = c.b1 * sin1 + c.b2 * sin2;
      const denominatorReal = c.a0 + c.a1 * cos1 + c.a2 * cos2;
      const denominatorImag = c.a1 * sin1 + c.a2 * sin2;
      const numerator = numeratorReal ** 2 + numeratorImag ** 2;
      const denominator = denominatorReal ** 2 + denominatorImag ** 2;
      db += 10 * Math.log10(Math.max(numerator, 1e-12) / Math.max(denominator, 1e-12));
    }
    return { x: 30 + ratio * 660, y: 115 - (Math.max(-12, Math.min(12, db)) / 12) * 75, db };
  });
}

export function responsePath(settings: EqSettings, sampleRate = 44100): string {
  return responseCurve(settings, sampleRate).map((point, index) => `${index ? "L" : "M"}${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(" ");
}

/** Labels are split from their units in the fader grid, so 1000 reads “1 kHz”. */
export function bandLabel(frequency: number): string {
  return frequency >= 1000 ? String(frequency / 1000) : String(frequency);
}

export function calculateResponse(gains: EqualizerGains, sampleRate = 44100): { frequency: number; db: number }[] {
  const points = responseCurve({ gains, outputGain: 0 }, sampleRate, 180);
  const minLog = Math.log10(20);
  const maxLog = Math.log10(16000);
  return points.map((point, index) => ({
    frequency: 10 ** (minLog + (index / (points.length - 1)) * (maxLog - minLog)),
    db: point.db,
  }));
}

export async function renderOffline(
  buffer: AudioBuffer,
  settings: EqSettings,
  options: { onProgress: (progress: number) => void; shouldCancel: () => boolean },
): Promise<AudioBuffer> {
  return renderEqualizedAudio(
    buffer,
    settings,
    (percent) => options.onProgress(Math.max(0, Math.min(1, percent / 100))),
    options.shouldCancel,
  );
}

/** Encode real MPEG Layer III audio in chunks, yielding so progress and cancel stay responsive. */
export async function encodeMp3(
  buffer: AudioBuffer,
  kbps = 128,
  onProgress: (progress: number) => void = () => undefined,
): Promise<Blob> {
  const channels = Math.min(2, buffer.numberOfChannels);
  const encoder = new Mp3Encoder(channels, buffer.sampleRate, kbps);
  const left = buffer.getChannelData(0);
  const right = channels === 2 ? buffer.getChannelData(1) : left;
  const blockSize = 1152;
  const chunksPerYield = 24;
  const mp3Chunks: Uint8Array[] = [];
  const totalBlocks = Math.ceil(buffer.length / blockSize);
  const toPcm = (source: Float32Array, start: number, length: number) => {
    const pcm = new Int16Array(length);
    for (let index = 0; index < length; index += 1) {
      const sample = Math.max(-1, Math.min(1, source[start + index] ?? 0));
      pcm[index] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
    }
    return pcm;
  };
  for (let block = 0; block < totalBlocks; block += 1) {
    const start = block * blockSize;
    const length = Math.min(blockSize, buffer.length - start);
    const leftPcm = toPcm(left, start, length);
    const encoded = channels === 2
      ? encoder.encodeBuffer(leftPcm, toPcm(right, start, length))
      : encoder.encodeBuffer(leftPcm);
    if (encoded.length) mp3Chunks.push(new Uint8Array(encoded));
    if (block % chunksPerYield === 0 || block === totalBlocks - 1) {
      onProgress((block + 1) / (totalBlocks + 1));
      if (totalBlocks > chunksPerYield) {
        // Yield through a MessageChannel, not setTimeout: chained DOM timers
        // are throttled (up to a minute, intensive throttling) when the tab is
        // hidden or occluded, which would stall the encode indefinitely. A
        // MessageChannel task is a regular task on the message queue and never
        // throttled, so progress and cancel stay responsive in any tab state.
        await new Promise<void>((resolve) => {
          const channel = new MessageChannel();
          channel.port1.onmessage = () => {
            channel.port1.close();
            resolve();
          };
          channel.port2.postMessage(null);
        });
      }
    }
  }
  const tail = encoder.flush();
  if (tail.length) mp3Chunks.push(new Uint8Array(tail));
  onProgress(1);
  return new Blob(mp3Chunks as BlobPart[], { type: "audio/mpeg" });
}
