import { base64ToFloat32Pcm } from "./pcmUtils";
import type { AudioDeviceItem } from "../types/translator";

const BLUETOOTH_HEURISTIC =
  /bluetooth|airpods|buds|headphone|headset|earphone|earbuds|beats|sony|bose|jbl|sennheiser|wireless|hands-free|wh-|wf-|freebuds/i;

export function isBluetoothDeviceLabel(label: string): boolean {
  return BLUETOOTH_HEURISTIC.test(label);
}

export async function listAudioDevices(): Promise<{
  inputs: AudioDeviceItem[];
  outputs: AudioDeviceItem[];
  sinkSelectionSupported: boolean;
}> {
  if (!navigator.mediaDevices?.enumerateDevices) {
    return { inputs: [], outputs: [], sinkSelectionSupported: false };
  }
  const devices = await navigator.mediaDevices.enumerateDevices();
  const inputs: AudioDeviceItem[] = [];
  const outputs: AudioDeviceItem[] = [];

  for (const d of devices) {
    if (d.kind === "audioinput") {
      const label = d.label || `Microphone ${inputs.length + 1}`;
      inputs.push({
        deviceId: d.deviceId,
        label,
        kind: "audioinput",
        isBluetoothLikely: isBluetoothDeviceLabel(label),
      });
    } else if (d.kind === "audiooutput") {
      const label = d.label || `Output Device ${outputs.length + 1}`;
      outputs.push({
        deviceId: d.deviceId,
        label,
        kind: "audiooutput",
        isBluetoothLikely: isBluetoothDeviceLabel(label),
      });
    }
  }

  const sinkSelectionSupported =
    typeof HTMLMediaElement !== "undefined" &&
    "setSinkId" in HTMLMediaElement.prototype;

  return { inputs, outputs, sinkSelectionSupported };
}

interface SinkCapableAudioContext extends AudioContext {
  setSinkId?: (sinkId: string) => Promise<void>;
}

export class AudioOutputManager {
  private ctx: SinkCapableAudioContext | null = null;
  private gainNode: GainNode | null = null;
  private nextStartTime = 0;
  private activeSources = new Set<AudioBufferSourceNode>();
  private currentWavAudio: HTMLAudioElement | null = null;
  private currentWavUrl: string | null = null;
  private sinkId = "default";
  private volume = 1;
  private playbackRate = 1;
  private paused = false;
  private onPlaybackActiveChange?: (active: boolean) => void;

  constructor(onPlaybackActiveChange?: (active: boolean) => void) {
    this.onPlaybackActiveChange = onPlaybackActiveChange;
  }

  private ensureContext(): SinkCapableAudioContext {
    if (!this.ctx || this.ctx.state === "closed") {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      this.ctx = new AudioCtx({ sampleRate: 24000 }) as SinkCapableAudioContext;
      this.gainNode = this.ctx.createGain();
      this.gainNode.gain.value = this.paused ? 0 : this.volume;
      this.gainNode.connect(this.ctx.destination);
      this.nextStartTime = this.ctx.currentTime;
      if (this.sinkId && this.sinkId !== "default" && this.ctx.setSinkId) {
        this.ctx.setSinkId(this.sinkId).catch(() => {});
      }
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  async setOutputDevice(deviceId: string) {
    this.sinkId = deviceId || "default";
    if (this.ctx?.setSinkId && this.sinkId) {
      try {
        await this.ctx.setSinkId(this.sinkId === "default" ? "" : this.sinkId);
      } catch {
        // Browser may restrict non-default sink without prior gesture
      }
    }
    if (
      this.currentWavAudio &&
      typeof this.currentWavAudio.setSinkId === "function" &&
      this.sinkId
    ) {
      try {
        await this.currentWavAudio.setSinkId(
          this.sinkId === "default" ? "" : this.sinkId
        );
      } catch {
        // Ignore if unsupported
      }
    }
  }

  setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.gainNode && this.ctx) {
      this.gainNode.gain.setTargetAtTime(
        this.paused ? 0 : this.volume,
        this.ctx.currentTime,
        0.02
      );
    }
    if (this.currentWavAudio) {
      this.currentWavAudio.volume = this.paused ? 0 : this.volume;
    }
  }

  setPlaybackRate(rate: number) {
    this.playbackRate = Math.max(0.75, Math.min(1.5, rate));
    for (const src of this.activeSources) {
      try {
        src.playbackRate.value = this.playbackRate;
      } catch {
        // Ignore stopped sources
      }
    }
    if (this.currentWavAudio) {
      this.currentWavAudio.playbackRate = this.playbackRate;
    }
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    if (this.gainNode && this.ctx) {
      this.gainNode.gain.setTargetAtTime(
        paused ? 0 : this.volume,
        this.ctx.currentTime,
        0.02
      );
    }
    if (this.currentWavAudio) {
      if (paused) {
        this.currentWavAudio.pause();
      } else {
        this.currentWavAudio.play().catch(() => {});
      }
    }
    if (paused) {
      this.onPlaybackActiveChange?.(false);
    }
  }

  // Gapless 24kHz PCM playback for Gemini Live Speech-to-Speech output
  enqueuePcm24kChunk(base64Pcm: string) {
    if (this.paused) return;
    const samples = base64ToFloat32Pcm(base64Pcm);
    if (samples.length === 0) return;

    const ctx = this.ensureContext();
    if (!this.gainNode) return;

    const buffer = ctx.createBuffer(1, samples.length, 24000);
    buffer.getChannelData(0).set(samples);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = this.playbackRate;
    source.connect(this.gainNode);

    const now = ctx.currentTime;
    const startAt = Math.max(now + 0.015, this.nextStartTime);
    const effectiveDuration = buffer.duration / this.playbackRate;
    this.nextStartTime = startAt + effectiveDuration;

    this.activeSources.add(source);
    this.onPlaybackActiveChange?.(true);

    source.onended = () => {
      this.activeSources.delete(source);
      if (this.activeSources.size === 0) {
        this.onPlaybackActiveChange?.(false);
      }
    };

    source.start(startAt);
  }

  clearPcmQueue() {
    for (const src of this.activeSources) {
      try {
        src.stop();
      } catch {
        // Ignore already ended
      }
    }
    this.activeSources.clear();
    if (this.ctx) {
      this.nextStartTime = this.ctx.currentTime;
    }
    this.onPlaybackActiveChange?.(false);
  }

  // Direct unary WAV playback (for Gemini 3.8 TTS responses — already includes RIFF header)
  async playWavBase64(base64Wav: string): Promise<void> {
    this.stopWav();

    const binary = atob(base64Wav);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: "audio/wav" });
    const url = URL.createObjectURL(blob);
    this.currentWavUrl = url;

    const audio = new Audio(url);
    audio.volume = this.paused ? 0 : this.volume;
    audio.playbackRate = this.playbackRate;
    this.currentWavAudio = audio;

    if (
      this.sinkId &&
      this.sinkId !== "default" &&
      typeof audio.setSinkId === "function"
    ) {
      try {
        await audio.setSinkId(this.sinkId);
      } catch {
        // Fallback to default output route
      }
    }

    this.onPlaybackActiveChange?.(true);
    return new Promise((resolve, reject) => {
      audio.onended = () => {
        this.onPlaybackActiveChange?.(false);
        this.stopWav();
        resolve();
      };
      audio.onerror = () => {
        this.onPlaybackActiveChange?.(false);
        this.stopWav();
        reject(new Error("Failed to play synthesized Uzbek audio."));
      };
      audio.play().catch((err) => {
        this.onPlaybackActiveChange?.(false);
        reject(err);
      });
    });
  }

  stopWav() {
    if (this.currentWavAudio) {
      this.currentWavAudio.pause();
      this.currentWavAudio.src = "";
      this.currentWavAudio = null;
    }
    if (this.currentWavUrl) {
      URL.revokeObjectURL(this.currentWavUrl);
      this.currentWavUrl = null;
    }
  }

  playTestChime() {
    const ctx = this.ensureContext();
    if (!this.gainNode) return;
    const now = ctx.currentTime;
    const freqs = [523.25, 659.25, 783.99];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const t0 = now + idx * 0.11;
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.exponentialRampToValueAtTime(0.18, t0 + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);
      osc.connect(env);
      env.connect(this.gainNode!);
      osc.start(t0);
      osc.stop(t0 + 0.3);
    });
  }

  dispose() {
    this.clearPcmQueue();
    this.stopWav();
    if (this.ctx && this.ctx.state !== "closed") {
      this.ctx.close().catch(() => {});
    }
    this.ctx = null;
  }
}
