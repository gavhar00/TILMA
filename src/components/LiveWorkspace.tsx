import React, { useState } from "react";
import {
  AlertCircle,
  Bluetooth,
  Check,
  Copy,
  Headphones,
  Loader2,
  Mic,
  MicOff,
  Pause,
  Play,
  Send,
  Star,
  Volume2,
  VolumeX,
} from "lucide-react";
import type {
  SessionStatus,
  SpeakerState,
} from "../hooks/useInterpreter";
import type {
  AudioDeviceItem,
  AudioSettings,
  InterpreterEngine,
  LanguageSettings,
  TranscriptEntry,
} from "../types/translator";

interface LiveWorkspaceProps {
  engine: InterpreterEngine;
  status: SessionStatus;
  speakerState: SpeakerState;
  errorMessage: string | null;
  onClearError: () => void;
  isOnline: boolean;
  audioDevices: {
    inputs: AudioDeviceItem[];
    outputs: AudioDeviceItem[];
    sinkSelectionSupported: boolean;
  };
  audioSettings: AudioSettings;
  onUpdateAudioSettings: React.Dispatch<React.SetStateAction<AudioSettings>>;
  languageSettings: LanguageSettings;
  isOutputPaused: boolean;
  onToggleOutputPause: () => void;
  isOutputPlaying: boolean;
  playingEntryId: string | null;
  liveInputDraft: string;
  liveOutputDraft: string;
  entries: TranscriptEntry[];
  micLevel: number;
  waveformBars: number[];
  onStartListening: () => void;
  onStopListening: () => void;
  onSpeakUzbek: (text: string, entryId?: string) => void;
  onTranslateAndSpeak: (englishText: string) => Promise<void>;
  onTestHeadphones: () => void;
  onToggleFavorite: (id: string) => void;
  onNavigateAudio: () => void;
}

const SPEED_PRESETS = [0.85, 1.0, 1.15, 1.3];

export function LiveWorkspace({
  engine,
  status,
  speakerState,
  errorMessage,
  onClearError,
  isOnline,
  audioDevices,
  audioSettings,
  onUpdateAudioSettings,
  languageSettings,
  isOutputPaused,
  onToggleOutputPause,
  isOutputPlaying,
  playingEntryId,
  liveInputDraft,
  liveOutputDraft,
  entries,
  micLevel,
  waveformBars,
  onStartListening,
  onStopListening,
  onSpeakUzbek,
  onTranslateAndSpeak,
  onTestHeadphones,
  onToggleFavorite,
  onNavigateAudio,
}: LiveWorkspaceProps) {
  const [quickInput, setQuickInput] = useState("");
  const [isSendingQuick, setIsSendingQuick] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const isActive = status === "listening" || status === "connecting" || status === "processing";

  const selectedOutput = audioDevices.outputs.find(
    (d) => d.deviceId === audioSettings.outputDeviceId
  );
  const detectedBluetooth = audioDevices.outputs.find((d) => d.isBluetoothLikely);
  const activeOutputLabel =
    selectedOutput?.label ||
    detectedBluetooth?.label ||
    "Tizim audiosi / Bluetooth chiqishi";
  const hasBluetoothRoute = Boolean(
    selectedOutput?.isBluetoothLikely || detectedBluetooth
  );

  const handleQuickSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickInput.trim() || isSendingQuick) return;
    setIsSendingQuick(true);
    try {
      await onTranslateAndSpeak(quickInput.trim());
      setQuickInput("");
    } finally {
      setIsSendingQuick(false);
    }
  };

  const handleCopy = async (entry: TranscriptEntry) => {
    try {
      await navigator.clipboard.writeText(`${entry.english}\n${entry.uzbek}`);
      setCopiedId(entry.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Clipboard xatolarini e'tiborsiz qoldirish
    }
  };

  const formatTime = (ts: number) => {
    return new Date(ts).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };

  const statusText =
    status === "connecting"
      ? "Tarjimonga ulanmoqda..."
      : status === "processing"
      ? "Jumla tarjima qilinmoqda..."
      : status === "listening"
      ? speakerState === "speaking"
        ? "So'zlovchi gapirmoqda · Tarjima"
        : speakerState === "pause_detected"
        ? "Jumla pauzasi aniqlandi"
        : "Inglizcha nutq tinglanmoqda"
      : "Mikrofon tayyor";

  return (
    <div className="space-y-6">
      {(!isOnline || errorMessage) && (
        <div
          role="alert"
          className="flex items-start justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span>
              {errorMessage ||
                "Internet aloqasi mavjud emas. Tarjima qilish uchun Wi-Fi yoki mobil internetga ulaning."}
            </span>
          </div>
          {errorMessage && (
            <button
              type="button"
              onClick={onClearError}
              className="shrink-0 text-xs font-medium underline underline-offset-2 hover:opacity-80"
            >
              Yopish
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Chap ustun: Asosiy boshqaruv va quloqchin chiqishi */}
        <section className="space-y-6 lg:col-span-5">
          {/* Asosiy tinglash paneli */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111720]">
            {/* Til juftligi sarlavhasi */}
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800/80">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Sinxron tarjima juftligi
                </p>
                <p className="mt-0.5 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Inglizcha <span className="mx-1.5 text-teal-600 dark:text-teal-400">→</span> O&apos;zbekcha
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Faol tizim
                </p>
                <p className="mt-0.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                  {engine === "live" ? "Jonli ovoz oqimi" : "Modulli tizim"}
                </p>
              </div>
            </div>

            {/* Asosiy Tinglashni boshlash tugmasi */}
            <div className="flex flex-col items-center py-8">
              <div className="relative flex items-center justify-center">
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute h-44 w-44 rounded-full transition-opacity duration-200 ${
                    isActive
                      ? "bg-teal-500/15 opacity-100 dark:bg-teal-400/15"
                      : "opacity-0"
                  }`}
                  style={{
                    transform: `scale(${1 + micLevel * 0.28})`,
                  }}
                />
                <button
                  type="button"
                  onClick={isActive ? onStopListening : onStartListening}
                  disabled={!isOnline && !isActive}
                  className={`relative z-10 flex h-36 w-36 flex-col items-center justify-center gap-2 rounded-full px-3 text-center font-display text-sm font-semibold transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-500 active:scale-[0.97] ${
                    isActive
                      ? "bg-rose-600 text-white shadow-lg shadow-rose-600/20 hover:bg-rose-700"
                      : "bg-teal-600 text-white shadow-lg shadow-teal-600/20 hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                  }`}
                >
                  {status === "connecting" ? (
                    <Loader2 className="h-8 w-8 animate-spin" />
                  ) : isActive ? (
                    <MicOff className="h-8 w-8" />
                  ) : (
                    <Mic className="h-8 w-8" />
                  )}
                  <span className="leading-tight">
                    {status === "connecting"
                      ? "Ulanmoqda"
                      : isActive
                      ? "To'xtatish"
                      : "Tinglash"}
                  </span>
                </button>
              </div>

              {/* Mikrofon holati */}
              <div className="mt-6 flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
                {isActive ? (
                  <Mic className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                ) : (
                  <MicOff className="h-4 w-4 text-slate-400 dark:text-slate-500" />
                )}
                <span>{statusText}</span>
              </div>

              {/* Jonli ovoz to'lqini indikatori */}
              <div
                aria-label="Jonli mikrofon ovoz to'lqini"
                className="mt-5 flex h-12 w-full max-w-xs items-center justify-center gap-1"
              >
                {waveformBars.map((bar, idx) => (
                  <div
                    key={idx}
                    className={`w-1.5 rounded-full transition-transform duration-75 ${
                      isActive
                        ? isOutputPlaying
                          ? "bg-teal-500 dark:bg-teal-400"
                          : "bg-slate-700 dark:bg-slate-200"
                        : "bg-slate-200 dark:bg-slate-800"
                    }`}
                    style={{
                      height: "44px",
                      transform: `scaleY(${isActive ? bar : 0.14})`,
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Maxfiylik va kontekst ma'lumotlari */}
            <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-t border-slate-100 pt-4 text-xs text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
              <span>{languageSettings.domainContext}</span>
              <span aria-hidden="true">·</span>
              <span>
                {audioSettings.passthroughEnabled
                  ? "Xona ovozi yoqilgan"
                  : "Asl ovoz ajratilgan"}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {languageSettings.saveHistoryLocally
                  ? "Matnlar qurilmada saqlanadi"
                  : "Faqat joriy sessiya"}
              </span>
            </div>
          </div>

          {/* Bluetooth quloqchin va ijro boshqaruvi */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111720]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800/90 dark:text-slate-200">
                  {hasBluetoothRoute ? (
                    <Bluetooth className="h-5 w-5 text-teal-600 dark:text-teal-400" />
                  ) : (
                    <Headphones className="h-5 w-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Quloqchin chiqishi
                  </p>
                  <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {activeOutputLabel}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onTestHeadphones}
                  className="min-h-[40px] rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  Tekshirish
                </button>
                <button
                  type="button"
                  onClick={onNavigateAudio}
                  className="min-h-[40px] px-2 text-xs font-medium text-teal-600 hover:text-teal-700 dark:text-teal-400 dark:hover:text-teal-300 whitespace-nowrap"
                >
                  Sozlash
                </button>
              </div>
            </div>

            {/* Ijro boshqaruvi */}
            <div className="mt-5 space-y-4 border-t border-slate-100 pt-5 dark:border-slate-800/80">
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={onToggleOutputPause}
                  className={`flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-sm font-medium transition-colors whitespace-nowrap ${
                    isOutputPaused
                      ? "bg-amber-100 text-amber-900 hover:bg-amber-200 dark:bg-amber-950/60 dark:text-amber-200"
                      : "bg-slate-100 text-slate-900 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                  }`}
                >
                  {isOutputPaused ? (
                    <>
                      <Play className="h-4 w-4" />
                      <span>Davom ettirish</span>
                    </>
                  ) : (
                    <>
                      <Pause className="h-4 w-4" />
                      <span>Pauza</span>
                    </>
                  )}
                </button>

                {/* Tezlik tugmalari */}
                <div
                  role="group"
                  aria-label="O'zbekcha nutq tezligi"
                  className="flex items-center rounded-xl bg-slate-100 p-1 dark:bg-slate-800/90"
                >
                  {SPEED_PRESETS.map((spd) => {
                    const active = Math.abs(audioSettings.playbackSpeed - spd) < 0.03;
                    return (
                      <button
                        key={spd}
                        type="button"
                        onClick={() =>
                          onUpdateAudioSettings((prev) => ({
                            ...prev,
                            playbackSpeed: spd,
                          }))
                        }
                        className={`min-h-[36px] rounded-lg px-2.5 text-xs font-medium tabular-nums transition-colors whitespace-nowrap ${
                          active
                            ? "bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white"
                            : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                        }`}
                      >
                        {spd.toFixed(2).replace(/\.00$/, ".0")}×
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Ovoz balandligi */}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-label={audioSettings.playbackVolume === 0 ? "Ovozni yoqish" : "Ovozni o'chirish"}
                  onClick={() =>
                    onUpdateAudioSettings((prev) => ({
                      ...prev,
                      playbackVolume: prev.playbackVolume === 0 ? 0.95 : 0,
                    }))
                  }
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                >
                  {audioSettings.playbackVolume === 0 || isOutputPaused ? (
                    <VolumeX className="h-4 w-4" />
                  ) : (
                    <Volume2 className="h-4 w-4" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  aria-label="Quloqchin ovoz balandligi"
                  value={audioSettings.playbackVolume}
                  onChange={(e) =>
                    onUpdateAudioSettings((prev) => ({
                      ...prev,
                      playbackVolume: Number(e.target.value),
                    }))
                  }
                  className="h-2 w-full cursor-pointer accent-teal-600 dark:accent-teal-400"
                />
                <span className="w-11 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                  {Math.round(audioSettings.playbackVolume * 100)}%
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* O'ng ustun: Jonli transkripsiya va o'zbekcha tarjima */}
        <section className="space-y-6 lg:col-span-7">
          {/* Jonli oqim oynasi */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111720]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800/80">
              <h1 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Jonli tarjima
              </h1>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {isOutputPlaying
                  ? "Quloqchinga o'zbekcha ovoz uzatilmoqda"
                  : isActive
                  ? "Ovoz oqimi faol"
                  : "Kutish holati"}
              </span>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
              {/* Manba: Inglizcha */}
              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Inglizcha nutq
                </p>
                <div className="min-h-[112px] text-base leading-relaxed text-slate-800 dark:text-slate-200">
                  {liveInputDraft ? (
                    <p>{liveInputDraft}</p>
                  ) : entries[0]?.english && isActive ? (
                    <p className="text-slate-500 dark:text-slate-400">
                      {entries[0].english}
                    </p>
                  ) : (
                    <p className="text-sm text-slate-400 dark:text-slate-500">
                      {isActive
                        ? "So'zlovchining inglizcha ovozi tinglanmoqda..."
                        : "Konferensiya ma'ruzasi, dars yoki suhbatni tinglash uchun «Tinglash» tugmasini bosing."}
                    </p>
                  )}
                </div>
              </div>

              {/* Tarjima: O'zbekcha */}
              <div className="space-y-2 border-t border-slate-100 pt-4 md:border-t-0 md:border-l md:pt-0 md:pl-6 dark:border-slate-800/80">
                <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
                  O&apos;zbekcha tarjima
                </p>
                <div className="min-h-[112px] text-base font-medium leading-relaxed text-slate-950 dark:text-white">
                  {liveOutputDraft ? (
                    <p>{liveOutputDraft}</p>
                  ) : entries[0]?.uzbek && isActive ? (
                    <p className="text-slate-600 dark:text-slate-300">
                      {entries[0].uzbek}
                    </p>
                  ) : (
                    <p className="text-sm font-normal text-slate-400 dark:text-slate-500">
                      {isActive
                        ? "O'zbekcha tarjima shu yerda ko'rinadi va quloqchinga uzatiladi..."
                        : "Real vaqtli o'zbekcha nutq to'g'ridan-to'g'ri ulangan quloqchinlaringizga uzatiladi."}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Tezkor matnli tarjima va ovoz sinovi */}
            <form
              onSubmit={handleQuickSubmit}
              className="mt-6 flex flex-col gap-2 border-t border-slate-100 pt-5 sm:flex-row dark:border-slate-800/80"
            >
              <input
                type="text"
                value={quickInput}
                onChange={(e) => setQuickInput(e.target.value)}
                placeholder="O'zbekcha tarjima va ovozni tekshirish uchun inglizcha gap yozing..."
                className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400 dark:focus:bg-slate-900"
              />
              <button
                type="submit"
                disabled={!quickInput.trim() || isSendingQuick || !isOnline}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white whitespace-nowrap shrink-0"
              >
                {isSendingQuick ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>Tarjima va ovoz</span>
              </button>
            </form>
          </div>

          {/* Sessiya matnlari ro'yxati */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111720]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800/80">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Sessiya matnlari
              </h2>
              <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {entries.length} ta parcha
              </span>
            </div>

            {entries.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Ushbu sessiyada hali tarjima qilingan matnlar yo&apos;q.
                </p>
                <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                  Inglizcha va o&apos;zbekcha juft qatorlarni ko&apos;rish uchun tinglashni boshlang yoki yuqorida gap yozib sinab ko&apos;ring.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {entries.slice(0, 12).map((entry) => {
                  const isPlayingThis = playingEntryId === entry.id;
                  return (
                    <li key={entry.id} className="py-4 first:pt-3 last:pb-1">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <div className="flex items-center gap-2">
                          <span className="font-mono tabular-nums">
                            {formatTime(entry.timestamp)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {entry.engine === "live" ? "Jonli oqim" : "Kontekstual"}
                          </span>
                          {entry.preservedTerms && entry.preservedTerms.length > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate max-w-[200px]">
                                Atamalar: {entry.preservedTerms.join(", ")}
                              </span>
                            </>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onSpeakUzbek(entry.uzbek, entry.id)}
                            title="O'zbekcha ovozni tinglash"
                            aria-label="O'zbekcha ovozni tinglash"
                            className={`flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                              isPlayingThis
                                ? "bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300"
                                : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                            }`}
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                            <span>{isPlayingThis ? "Ijro etilmoqda" : "Tinglash"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopy(entry)}
                            aria-label="Tarjimani nusxalash"
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                          >
                            {copiedId === entry.id ? (
                              <Check className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleFavorite(entry.id)}
                            aria-label={entry.isFavorite ? "Saralangandan olib tashlash" : "Saralash"}
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                          >
                            <Star
                              className={`h-3.5 w-3.5 ${
                                entry.isFavorite
                                  ? "fill-amber-500 text-amber-500"
                                  : ""
                              }`}
                            />
                          </button>
                        </div>
                      </div>
                      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                        {entry.english}
                      </p>
                      <p className="mt-1 text-base font-medium text-slate-900 dark:text-slate-100">
                        {entry.uzbek}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
