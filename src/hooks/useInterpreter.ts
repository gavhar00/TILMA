import { useCallback, useEffect, useRef, useState } from "react";
import {
  AudioOutputManager,
  listAudioDevices,
} from "../audio/AudioOutputManager";
import {
  blobToBase64,
  computeRms,
  downsampleTo16kHz,
  encodeWavBlobFromInt16,
  int16ToBase64,
} from "../audio/pcmUtils";
import {
  VOICE_STYLE_PROMPTS,
  type AudioDeviceItem,
  type AudioSettings,
  type InterpreterEngine,
  type LanguageSettings,
  type TranscriptEntry,
} from "../types/translator";

export type SessionStatus =
  | "idle"
  | "connecting"
  | "listening"
  | "processing"
  | "error";

export type SpeakerState = "silent" | "speaking" | "pause_detected";

const HISTORY_STORAGE_KEY = "tilma_transcript_history_v1";

export function useInterpreter() {
  const [engine, setEngine] = useState<InterpreterEngine>("live");
  const [status, setStatus] = useState<SessionStatus>("idle");
  const [speakerState, setSpeakerState] = useState<SpeakerState>("silent");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [serverConfigured, setServerConfigured] = useState<boolean | null>(null);
  const [micPermission, setMicPermission] = useState<
    "unknown" | "granted" | "denied"
  >("unknown");

  const [audioDevices, setAudioDevices] = useState<{
    inputs: AudioDeviceItem[];
    outputs: AudioDeviceItem[];
    sinkSelectionSupported: boolean;
  }>({ inputs: [], outputs: [], sinkSelectionSupported: false });

  const [audioSettings, setAudioSettings] = useState<AudioSettings>({
    inputDeviceId: "default",
    outputDeviceId: "default",
    noiseSuppression: true,
    echoCancellation: true,
    noiseGateThreshold: 0.008,
    pauseSensitivityMs: 950,
    passthroughEnabled: false,
    passthroughVolume: 0.2,
    playbackSpeed: 1.0,
    playbackVolume: 0.95,
    voiceName: "Kore",
    voiceStyle: "interpreter",
    expressiveTts: false,
  });

  const [languageSettings, setLanguageSettings] = useState<LanguageSettings>({
    sourceAccent: "general",
    targetLanguage: "uz",
    domainContext: "Umumiy konferensiya va taqdimot",
    saveHistoryLocally: false,
  });

  const [isOutputPaused, setIsOutputPaused] = useState(false);
  const [isOutputPlaying, setIsOutputPlaying] = useState(false);
  const [liveInputDraft, setLiveInputDraft] = useState("");
  const [liveOutputDraft, setLiveOutputDraft] = useState("");
  const [entries, setEntries] = useState<TranscriptEntry[]>([]);
  const [micLevel, setMicLevel] = useState(0);
  const [waveformBars, setWaveformBars] = useState<number[]>(() =>
    new Array(24).fill(0.08)
  );
  const [playingEntryId, setPlayingEntryId] = useState<string | null>(null);

  // Refs to prevent stale closures inside audio callbacks
  const audioSettingsRef = useRef(audioSettings);
  audioSettingsRef.current = audioSettings;
  const languageSettingsRef = useRef(languageSettings);
  languageSettingsRef.current = languageSettings;
  const engineRef = useRef(engine);
  engineRef.current = engine;
  const liveInputDraftRef = useRef("");
  const liveOutputDraftRef = useRef("");
  const entriesRef = useRef(entries);
  entriesRef.current = entries;

  const outputManagerRef = useRef<AudioOutputManager | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const passthroughGainRef = useRef<GainNode | null>(null);
  const rafIdRef = useRef<number | null>(null);

  // Modular VAD buffers
  const vadBufferRef = useRef<Int16Array[]>([]);
  const vadSpeechActiveRef = useRef(false);
  const vadLastSpeechAtRef = useRef(0);
  const vadSpeechStartAtRef = useRef(0);
  const modularQueueRef = useRef<Promise<void>>(Promise.resolve());

  // Initialize AudioOutputManager once
  useEffect(() => {
    const manager = new AudioOutputManager((active) => {
      setIsOutputPlaying(active);
      if (!active) {
        setPlayingEntryId(null);
      }
    });
    outputManagerRef.current = manager;
    return () => {
      manager.dispose();
    };
  }, []);

  // Health check
  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((data) => {
        setServerConfigured(Boolean(data.configured));
      })
      .catch(() => {
        setServerConfigured(null);
      });
  }, []);

  // Online / Offline listeners
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => {
      setIsOnline(false);
      setErrorMessage(
        "Internet aloqasi uzildi. Real vaqtli tarjima uchun faol internet ulanishi zarur."
      );
    };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const refreshDevices = useCallback(async () => {
    try {
      const list = await listAudioDevices();
      setAudioDevices(list);
      // Auto-select likely Bluetooth headphone output if user hasn't picked one yet
      setAudioSettings((prev) => {
        if (prev.outputDeviceId !== "default") return prev;
        const btOutput = list.outputs.find((d) => d.isBluetoothLikely);
        if (btOutput) {
          outputManagerRef.current?.setOutputDevice(btOutput.deviceId);
          return { ...prev, outputDeviceId: btOutput.deviceId };
        }
        return prev;
      });
    } catch {
      // Ignore enumeration errors before permission grant
    }
  }, []);

  useEffect(() => {
    refreshDevices();
    if (!navigator.mediaDevices) return;
    navigator.mediaDevices.addEventListener("devicechange", refreshDevices);
    return () => {
      navigator.mediaDevices.removeEventListener("devicechange", refreshDevices);
    };
  }, [refreshDevices]);

  // Opt-in local history sync
  useEffect(() => {
    try {
      const saved = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as TranscriptEntry[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setEntries(parsed);
          setLanguageSettings((prev) => ({ ...prev, saveHistoryLocally: true }));
        }
      }
    } catch {
      // Ignore storage read error
    }
  }, []);

  useEffect(() => {
    try {
      if (languageSettings.saveHistoryLocally) {
        localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(entries.slice(0, 200)));
      } else {
        localStorage.removeItem(HISTORY_STORAGE_KEY);
      }
    } catch {
      // Ignore storage write error
    }
  }, [entries, languageSettings.saveHistoryLocally]);

  // Sync audio output settings dynamically
  useEffect(() => {
    const mgr = outputManagerRef.current;
    if (!mgr) return;
    mgr.setVolume(audioSettings.playbackVolume);
    mgr.setPlaybackRate(audioSettings.playbackSpeed);
    mgr.setOutputDevice(audioSettings.outputDeviceId);
  }, [
    audioSettings.playbackVolume,
    audioSettings.playbackSpeed,
    audioSettings.outputDeviceId,
  ]);

  useEffect(() => {
    if (passthroughGainRef.current && inputCtxRef.current) {
      const target = audioSettings.passthroughEnabled
        ? audioSettings.passthroughVolume
        : 0;
      passthroughGainRef.current.gain.setTargetAtTime(
        target,
        inputCtxRef.current.currentTime,
        0.02
      );
    }
  }, [audioSettings.passthroughEnabled, audioSettings.passthroughVolume]);

  const commitTurn = useCallback(
    (english: string, uzbek: string, usedEngine: InterpreterEngine, preservedTerms?: string[]) => {
      const cleanEn = english.trim();
      const cleanUz = uzbek.trim();
      if (!cleanEn && !cleanUz) return;
      const entry: TranscriptEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: Date.now(),
        english: cleanEn || "(Inglizcha nutq parchasi)",
        uzbek: cleanUz || "(Tarjima tayyorlanmoqda...)",
        engine: usedEngine,
        preservedTerms,
      };
      setEntries((prev) => [entry, ...prev]);
    },
    []
  );

  const stopListening = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }

    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // Ignore
      }
      wsRef.current = null;
    }

    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {
        // Ignore
      }
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }

    if (passthroughGainRef.current) {
      try {
        passthroughGainRef.current.disconnect();
      } catch {
        // Ignore
      }
      passthroughGainRef.current = null;
    }

    if (analyserRef.current) {
      try {
        analyserRef.current.disconnect();
      } catch {
        // Ignore
      }
      analyserRef.current = null;
    }

    if (inputCtxRef.current) {
      if (inputCtxRef.current.state !== "closed") {
        inputCtxRef.current.close().catch(() => {});
      }
      inputCtxRef.current = null;
    }

    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }

    // Commit any remaining live draft
    if (liveInputDraftRef.current.trim() || liveOutputDraftRef.current.trim()) {
      commitTurn(
        liveInputDraftRef.current,
        liveOutputDraftRef.current,
        engineRef.current
      );
    }
    liveInputDraftRef.current = "";
    liveOutputDraftRef.current = "";
    setLiveInputDraft("");
    setLiveOutputDraft("");

    vadBufferRef.current = [];
    vadSpeechActiveRef.current = false;
    setMicLevel(0);
    setWaveformBars(new Array(24).fill(0.08));
    setSpeakerState("silent");
    setStatus("idle");
  }, [commitTurn]);

  const processModularSegment = useCallback(
    async (chunks: Int16Array[]) => {
      if (chunks.length === 0) return;
      const wavBlob = encodeWavBlobFromInt16(chunks, 16000);
      const audioBase64 = await blobToBase64(wavBlob);
      const settings = audioSettingsRef.current;
      const lang = languageSettingsRef.current;
      const previousContext = entriesRef.current[0]?.english;

      setStatus("processing");
      try {
        const res = await fetch("/api/modular-interpret", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            audioBase64,
            mimeType: "audio/wav",
            voiceName: settings.voiceName,
            style: VOICE_STYLE_PROMPTS[settings.voiceStyle].prompt,
            domainContext: lang.domainContext,
            previousContext,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.message || "Modulli tarjima bajarilmadi.");
        }
        if (data.englishText || data.uzbekText) {
          commitTurn(
            data.englishText || "",
            data.uzbekText || "",
            "modular",
            data.preservedTerms
          );
        }
        if (data.audioBase64 && outputManagerRef.current) {
          await outputManagerRef.current.playWavBase64(data.audioBase64);
        }
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Tarjima so'rovi muvaffaqiyatsiz yakunlandi."
        );
      } finally {
        if (micStreamRef.current) {
          setStatus("listening");
        }
      }
    },
    [commitTurn]
  );

  const startListening = useCallback(async () => {
    setErrorMessage(null);

    if (!navigator.onLine) {
      setErrorMessage(
        "Internetga ulanmagan ko'rinasiz. AI tarjimani boshlash uchun internet aloqasini tekshiring."
      );
      setStatus("error");
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMessage(
        "Ushbu brauzerda mikrofon yozuvi qo'llab-quvvatlanmaydi (HTTPS talab qilinadi)."
      );
      setStatus("error");
      return;
    }

    stopListening();
    setStatus("connecting");
    outputManagerRef.current?.clearPcmQueue();

    let stream: MediaStream;
    try {
      const s = audioSettingsRef.current;
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId:
            s.inputDeviceId && s.inputDeviceId !== "default"
              ? { exact: s.inputDeviceId }
              : undefined,
          channelCount: 1,
          echoCancellation: s.echoCancellation,
          noiseSuppression: s.noiseSuppression,
          autoGainControl: true,
        },
      });
      setMicPermission("granted");
      refreshDevices();
    } catch (err) {
      const msg =
        err instanceof DOMException && err.name === "NotAllowedError"
          ? "Mikrofonga ruxsat berilmadi. Brauzer sozlamalaridan mikrofonga ruxsat bering."
          : err instanceof DOMException && err.name === "NotFoundError"
          ? "Ushbu qurilmada mikrofon topilmadi."
          : "Mikrofonga ulanib bo'lmadi.";
      setMicPermission("denied");
      setErrorMessage(msg);
      setStatus("error");
      return;
    }

    micStreamRef.current = stream;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const inputCtx = new AudioCtx();
    inputCtxRef.current = inputCtx;
    if (inputCtx.state === "suspended") {
      await inputCtx.resume();
    }

    const source = inputCtx.createMediaStreamSource(stream);
    const analyser = inputCtx.createAnalyser();
    analyser.fftSize = 64;
    analyser.smoothingTimeConstant = 0.72;
    analyserRef.current = analyser;

    const processor = inputCtx.createScriptProcessor(4096, 1, 1);
    processorRef.current = processor;

    // Silent sink so raw speaker audio NEVER leaks to headphones unless passthrough is enabled
    const silentSink = inputCtx.createGain();
    silentSink.gain.value = 0;

    const passthroughGain = inputCtx.createGain();
    passthroughGain.gain.value = audioSettingsRef.current.passthroughEnabled
      ? audioSettingsRef.current.passthroughVolume
      : 0;
    passthroughGainRef.current = passthroughGain;

    source.connect(analyser);
    source.connect(processor);
    processor.connect(silentSink);
    silentSink.connect(inputCtx.destination);
    source.connect(passthroughGain);
    passthroughGain.connect(inputCtx.destination);

    // Real-time audio visualizer animation loop
    const freqData = new Uint8Array(analyser.frequencyBinCount);
    const renderBars = () => {
      if (!analyserRef.current) return;
      analyserRef.current.getByteFrequencyData(freqData);
      const bars: number[] = [];
      const count = 24;
      for (let i = 0; i < count; i++) {
        const val = freqData[i % freqData.length] / 255;
        bars.push(Math.max(0.08, Math.min(1, val * 1.25)));
      }
      setWaveformBars(bars);
      rafIdRef.current = requestAnimationFrame(renderBars);
    };
    rafIdRef.current = requestAnimationFrame(renderBars);

    if (engineRef.current === "live") {
      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${proto}//${window.location.host}/api/live-translate?targetLang=uz`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        // Wait for server "ready" event before marking listening
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as {
            type: string;
            text?: string;
            audio?: string;
            message?: string;
          };

          if (msg.type === "ready") {
            setStatus("listening");
            return;
          }
          if (msg.type === "inputTranscript" && msg.text) {
            liveInputDraftRef.current = `${liveInputDraftRef.current} ${msg.text}`.trim();
            setLiveInputDraft(liveInputDraftRef.current);
          } else if (msg.type === "outputTranscript" && msg.text) {
            liveOutputDraftRef.current = `${liveOutputDraftRef.current} ${msg.text}`.trim();
            setLiveOutputDraft(liveOutputDraftRef.current);
          } else if (msg.type === "audio" && msg.audio) {
            outputManagerRef.current?.enqueuePcm24kChunk(msg.audio);
          } else if (msg.type === "interrupted") {
            outputManagerRef.current?.clearPcmQueue();
          } else if (msg.type === "turnComplete") {
            if (liveInputDraftRef.current || liveOutputDraftRef.current) {
              commitTurn(
                liveInputDraftRef.current,
                liveOutputDraftRef.current,
                "live"
              );
              liveInputDraftRef.current = "";
              liveOutputDraftRef.current = "";
              setLiveInputDraft("");
              setLiveOutputDraft("");
            }
          } else if (msg.type === "error") {
            const errMsg = msg.message || "Jonli tarjima xizmatida xatolik yuz berdi.";
            stopListening();
            setErrorMessage(errMsg);
            setStatus("error");
          } else if (msg.type === "closed") {
            const closeReason = (msg as { reason?: string }).reason;
            stopListening();
            if (closeReason && closeReason !== "Session closed") {
              setErrorMessage(closeReason);
              setStatus("error");
            }
          }
        } catch {
          // Ignore invalid JSON
        }
      };

      ws.onerror = () => {
        stopListening();
        setErrorMessage(
          "Jonli tarjima serveriga ulanib bo'lmadi. Internet aloqangizni tekshiring."
        );
        setStatus("error");
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          wsRef.current = null;
          stopListening();
        }
      };

      processor.onaudioprocess = (e) => {
        const inputData = e.inputBuffer.getChannelData(0);
        const rms = computeRms(inputData);
        setMicLevel(Math.min(1, rms * 8));

        const gate = audioSettingsRef.current.noiseGateThreshold;
        const isSpeaking = rms >= gate;
        setSpeakerState(isSpeaking ? "speaking" : "silent");

        if (ws.readyState !== WebSocket.OPEN) return;

        // Apply soft noise gate: send clean silence when below gate threshold
        // so Gemini Live cleanly detects pauses & sentence boundaries
        let pcm16: Int16Array;
        if (!isSpeaking) {
          const targetLen = Math.max(
            1,
            Math.round((inputData.length * 16000) / inputCtx.sampleRate)
          );
          pcm16 = new Int16Array(targetLen);
        } else {
          pcm16 = downsampleTo16kHz(inputData, inputCtx.sampleRate);
        }

        ws.send(JSON.stringify({ audio: int16ToBase64(pcm16) }));
      };
    } else {
      // Modular Pipeline mode: VAD segmentation -> /api/modular-interpret
      setStatus("listening");
      vadBufferRef.current = [];
      vadSpeechActiveRef.current = false;
      vadLastSpeechAtRef.current = performance.now();

      processor.onaudioprocess = (e) => {
        const inputData = e.inputBuffer.getChannelData(0);
        const rms = computeRms(inputData);
        setMicLevel(Math.min(1, rms * 8));

        const now = performance.now();
        const settings = audioSettingsRef.current;
        const isSpeaking = rms >= settings.noiseGateThreshold;
        const pcm16 = downsampleTo16kHz(inputData, inputCtx.sampleRate);

        if (isSpeaking) {
          if (!vadSpeechActiveRef.current) {
            vadSpeechActiveRef.current = true;
            vadSpeechStartAtRef.current = now;
          }
          vadLastSpeechAtRef.current = now;
          vadBufferRef.current.push(pcm16);
          setSpeakerState("speaking");

          // Force segment flush after 10 seconds of continuous talking
          if (now - vadSpeechStartAtRef.current > 10000) {
            const segment = vadBufferRef.current;
            vadBufferRef.current = [];
            vadSpeechStartAtRef.current = now;
            modularQueueRef.current = modularQueueRef.current.then(() =>
              processModularSegment(segment)
            );
          }
        } else if (vadSpeechActiveRef.current) {
          vadBufferRef.current.push(pcm16);
          const silenceDuration = now - vadLastSpeechAtRef.current;
          if (silenceDuration >= settings.pauseSensitivityMs) {
            setSpeakerState("pause_detected");
            const segment = vadBufferRef.current;
            vadBufferRef.current = [];
            vadSpeechActiveRef.current = false;
            if (now - vadSpeechStartAtRef.current > 350) {
              modularQueueRef.current = modularQueueRef.current.then(() =>
                processModularSegment(segment)
              );
            }
          }
        } else {
          setSpeakerState("silent");
        }
      };
    }
  }, [commitTurn, processModularSegment, refreshDevices, stopListening]);

  const toggleOutputPause = useCallback(() => {
    setIsOutputPaused((prev) => {
      const next = !prev;
      outputManagerRef.current?.setPaused(next);
      return next;
    });
  }, []);

  const speakUzbekText = useCallback(
    async (text: string, entryId?: string) => {
      if (!text.trim()) return;
      setErrorMessage(null);
      if (entryId) setPlayingEntryId(entryId);
      const s = audioSettingsRef.current;
      try {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text,
            voiceName: s.voiceName,
            style: VOICE_STYLE_PROMPTS[s.voiceStyle].prompt,
            expressive: s.expressiveTts,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.message || "O'zbekcha nutq yaratishda xatolik yuz berdi.");
        }
        await outputManagerRef.current?.playWavBase64(data.audioBase64);
      } catch (err) {
        setPlayingEntryId(null);
        setErrorMessage(
          err instanceof Error ? err.message : "O'zbekcha audioni ijro etib bo'lmadi."
        );
      }
    },
    []
  );

  const translateAndSpeakText = useCallback(
    async (englishText: string) => {
      if (!englishText.trim()) return;
      setErrorMessage(null);
      const lang = languageSettingsRef.current;
      const previousContext = entriesRef.current[0]?.english;

      try {
        const tRes = await fetch("/api/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: englishText.trim(),
            domainContext: lang.domainContext,
            previousContext,
          }),
        });
        const tData = await tRes.json();
        if (!tRes.ok) {
          throw new Error(tData.message || "Tarjima qilishda xatolik.");
        }

        const entryId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const newEntry: TranscriptEntry = {
          id: entryId,
          timestamp: Date.now(),
          english: englishText.trim(),
          uzbek: tData.uzbekText,
          engine: "modular",
          preservedTerms: tData.preservedTerms,
        };
        setEntries((prev) => [newEntry, ...prev]);

        if (tData.uzbekText) {
          await speakUzbekText(tData.uzbekText, entryId);
        }
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Matnni tarjima qilib bo'lmadi."
        );
      }
    },
    [speakUzbekText]
  );

  const testHeadphones = useCallback(async () => {
    setErrorMessage(null);
    outputManagerRef.current?.playTestChime();
    await speakUzbekText(
      "Salom! Quloqchinlar muvaffaqiyatli ulandi. Endi inglizcha nutqni o'zbek tilida tinglashingiz mumkin."
    );
  }, [speakUzbekText]);

  const toggleFavorite = useCallback((id: string) => {
    setEntries((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, isFavorite: !item.isFavorite } : item
      )
    );
  }, []);

  const clearHistory = useCallback(() => {
    setEntries([]);
    try {
      localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const switchEngine = useCallback(
    (nextEngine: InterpreterEngine) => {
      const wasActive = status === "listening" || status === "connecting";
      if (wasActive) {
        stopListening();
      }
      setEngine(nextEngine);
    },
    [status, stopListening]
  );

  return {
    engine,
    switchEngine,
    status,
    speakerState,
    errorMessage,
    clearError: () => setErrorMessage(null),
    isOnline,
    serverConfigured,
    micPermission,
    audioDevices,
    refreshDevices,
    audioSettings,
    setAudioSettings,
    languageSettings,
    setLanguageSettings,
    isOutputPaused,
    toggleOutputPause,
    isOutputPlaying,
    playingEntryId,
    liveInputDraft,
    liveOutputDraft,
    entries,
    micLevel,
    waveformBars,
    startListening,
    stopListening,
    speakUzbekText,
    translateAndSpeakText,
    testHeadphones,
    toggleFavorite,
    clearHistory,
  };
}
