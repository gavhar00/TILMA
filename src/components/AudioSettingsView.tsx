import React, { useState } from "react";
import {
  Bluetooth,
  Headphones,
  Loader2,
  Mic,
  RefreshCw,
  Sliders,
  Volume2,
} from "lucide-react";
import {
  VOICE_OPTIONS,
  VOICE_STYLE_PROMPTS,
  type AudioDeviceItem,
  type AudioSettings,
  type VoiceName,
  type VoiceStylePreset,
} from "../types/translator";

interface AudioSettingsViewProps {
  audioDevices: {
    inputs: AudioDeviceItem[];
    outputs: AudioDeviceItem[];
    sinkSelectionSupported: boolean;
  };
  audioSettings: AudioSettings;
  onUpdateAudioSettings: React.Dispatch<React.SetStateAction<AudioSettings>>;
  onRefreshDevices: () => void;
  onTestHeadphones: () => Promise<void>;
  onPreviewVoice: (text: string) => Promise<void>;
}

export function AudioSettingsView({
  audioDevices,
  audioSettings,
  onUpdateAudioSettings,
  onRefreshDevices,
  onTestHeadphones,
  onPreviewVoice,
}: AudioSettingsViewProps) {
  const [previewingVoice, setPreviewingVoice] = useState<VoiceName | null>(null);
  const [testingOutput, setTestingOutput] = useState(false);

  const handleTest = async () => {
    setTestingOutput(true);
    try {
      await onTestHeadphones();
    } finally {
      setTestingOutput(false);
    }
  };

  const handleVoicePreview = async (voice: VoiceName) => {
    onUpdateAudioSettings((prev) => ({ ...prev, voiceName: voice }));
    setPreviewingVoice(voice);
    try {
      await onPreviewVoice(
        "Assalomu alaykum! Men sizning sun'iy intellekt tarjimoningizman."
      );
    } finally {
      setPreviewingVoice(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Bluetooth va audio chiqishi */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111720]">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800/80">
            <div className="flex items-center gap-2.5">
              <Bluetooth className="h-5 w-5 text-teal-600 dark:text-teal-400" />
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Bluetooth va audio chiqishi
              </h2>
            </div>
            <button
              type="button"
              onClick={onRefreshDevices}
              className="flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Yangilash</span>
            </button>
          </div>

          <div className="mt-5 space-y-5">
            <div>
              <label
                htmlFor="output-device-select"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Ijro etish qurilmasi (Quloqchin)
              </label>
              <select
                id="output-device-select"
                value={audioSettings.outputDeviceId}
                onChange={(e) =>
                  onUpdateAudioSettings((prev) => ({
                    ...prev,
                    outputDeviceId: e.target.value,
                  }))
                }
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="default">Tizim standarti (Ulangan Bluetooth / Quloqchin)</option>
                {audioDevices.outputs.map((device) => (
                  <option key={device.deviceId} value={device.deviceId}>
                    {device.isBluetoothLikely ? "Bluetooth · " : ""}
                    {device.label}
                  </option>
                ))}
              </select>
              <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {audioDevices.sinkSelectionSupported
                  ? "Ulangan Bluetooth quloqchinlaringizni tanlang yoki qurilma tizimi orqali yo'naltirish uchun «Tizim standarti»da qoldiring."
                  : "Ushbu brauzerda Bluetooth quloqchin yo'nalishi telefon yoki kompyuterning asosiy audio sozlamalari orqali boshqariladi."}
              </p>
            </div>

            <button
              type="button"
              onClick={handleTest}
              disabled={testingOutput}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 text-sm font-medium text-white transition-colors hover:bg-teal-700 disabled:opacity-60 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
            >
              {testingOutput ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Headphones className="h-4 w-4" />
              )}
              <span>Bluetooth quloqchinni tekshirish</span>
            </button>

            {/* Asl ovozni ajratish */}
            <div className="border-t border-slate-100 pt-5 dark:border-slate-800/80">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    Xonadagi asl ovozni aralashtirish
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    Quloqchinlarda faqat o&apos;zbekcha tarjima eshitilishi uchun odatda o&apos;chirilgan bo&apos;ladi.
                  </p>
                </div>
                <input
                  type="checkbox"
                  aria-label="Xonadagi asl ovozni aralashtirishni yoqish"
                  checked={audioSettings.passthroughEnabled}
                  onChange={(e) =>
                    onUpdateAudioSettings((prev) => ({
                      ...prev,
                      passthroughEnabled: e.target.checked,
                    }))
                  }
                  className="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-teal-600 dark:accent-teal-400"
                />
              </div>

              {audioSettings.passthroughEnabled && (
                <div className="mt-3 flex items-center gap-3">
                  <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    Xona ovozi
                  </span>
                  <input
                    type="range"
                    min={0.05}
                    max={0.8}
                    step={0.05}
                    value={audioSettings.passthroughVolume}
                    onChange={(e) =>
                      onUpdateAudioSettings((prev) => ({
                        ...prev,
                        passthroughVolume: Number(e.target.value),
                      }))
                    }
                    className="h-2 w-full cursor-pointer accent-teal-600 dark:accent-teal-400"
                  />
                  <span className="w-10 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                    {Math.round(audioSettings.passthroughVolume * 100)}%
                  </span>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Mikrofon va shovqin filtrlash */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111720]">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4 dark:border-slate-800/80">
            <Mic className="h-5 w-5 text-teal-600 dark:text-teal-400" />
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Mikrofon va shovqin filtri
            </h2>
          </div>

          <div className="mt-5 space-y-5">
            <div>
              <label
                htmlFor="input-device-select"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Nutqni yozib oluvchi mikrofon
              </label>
              <select
                id="input-device-select"
                value={audioSettings.inputDeviceId}
                onChange={(e) =>
                  onUpdateAudioSettings((prev) => ({
                    ...prev,
                    inputDeviceId: e.target.value,
                  }))
                }
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="default">Telefon / Tizim asosiy mikrofoni</option>
                {audioDevices.inputs.map((device) => (
                  <option key={device.deviceId} value={device.deviceId}>
                    {device.label}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Maslahat: Ma&apos;ruza zalida sahnadagi so&apos;zlovchini aniqroq eshitish uchun telefonning asosiy mikrofonidan foydalanish ma&apos;qul.
              </p>
            </div>

            <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800/80">
              <label className="flex cursor-pointer items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    Fon shovqinini pasaytirish
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Konditsioner, zal shovqini va aks-sadoni kamaytiradi
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={audioSettings.noiseSuppression}
                  onChange={(e) =>
                    onUpdateAudioSettings((prev) => ({
                      ...prev,
                      noiseSuppression: e.target.checked,
                    }))
                  }
                  className="h-5 w-5 shrink-0 accent-teal-600 dark:accent-teal-400"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    Akustik aks-sadoni bekor qilish
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Ochiq xonalarda tarjima ovozining mikrofonga qaytishini oldini oladi
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={audioSettings.echoCancellation}
                  onChange={(e) =>
                    onUpdateAudioSettings((prev) => ({
                      ...prev,
                      echoCancellation: e.target.checked,
                    }))
                  }
                  className="h-5 w-5 shrink-0 accent-teal-600 dark:accent-teal-400"
                />
              </label>
            </div>

            <div className="space-y-4 border-t border-slate-100 pt-4 dark:border-slate-800/80">
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    Shovqin darajasi chegarasi
                  </span>
                  <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {Math.round(audioSettings.noiseGateThreshold * 1000)} mV
                  </span>
                </div>
                <input
                  type="range"
                  min={0.002}
                  max={0.04}
                  step={0.002}
                  value={audioSettings.noiseGateThreshold}
                  onChange={(e) =>
                    onUpdateAudioSettings((prev) => ({
                      ...prev,
                      noiseGateThreshold: Number(e.target.value),
                    }))
                  }
                  className="mt-2 h-2 w-full cursor-pointer accent-teal-600 dark:accent-teal-400"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    Jumla pauzasi sezgirligi (Modulli rejim)
                  </span>
                  <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {audioSettings.pauseSensitivityMs} ms
                  </span>
                </div>
                <input
                  type="range"
                  min={500}
                  max={1600}
                  step={50}
                  value={audioSettings.pauseSensitivityMs}
                  onChange={(e) =>
                    onUpdateAudioSettings((prev) => ({
                      ...prev,
                      pauseSensitivityMs: Number(e.target.value),
                    }))
                  }
                  className="mt-2 h-2 w-full cursor-pointer accent-teal-600 dark:accent-teal-400"
                />
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* O'zbekcha ovoz tanlash va nutq tezligi */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111720]">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <Sliders className="h-5 w-5 text-teal-600 dark:text-teal-400" />
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                O&apos;zbekcha ovoz va nutq tezligi
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Qayta tinglash va modulli tarjima uchun tabiiy ovoz ohangini tanlang.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
              Tezlik:
            </span>
            <input
              type="range"
              min={0.8}
              max={1.4}
              step={0.05}
              value={audioSettings.playbackSpeed}
              onChange={(e) =>
                onUpdateAudioSettings((prev) => ({
                  ...prev,
                  playbackSpeed: Number(e.target.value),
                }))
              }
              className="h-2 w-28 cursor-pointer accent-teal-600 dark:accent-teal-400"
            />
            <span className="w-12 font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {audioSettings.playbackSpeed.toFixed(2)}×
            </span>
          </div>
        </div>

        {/* Ovoz kartalari */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {VOICE_OPTIONS.map((voice) => {
            const selected = audioSettings.voiceName === voice.name;
            const isPreviewing = previewingVoice === voice.name;
            return (
              <div
                key={voice.name}
                className={`flex flex-col justify-between rounded-2xl border p-4 transition-colors ${
                  selected
                    ? "border-teal-500 bg-teal-50/60 dark:border-teal-400 dark:bg-teal-950/30"
                    : "border-slate-200 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-900/40"
                }`}
              >
                <div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateAudioSettings((prev) => ({
                        ...prev,
                        voiceName: voice.name,
                      }))
                    }
                    className="w-full text-left"
                  >
                    <p className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {voice.label}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      {voice.character}
                    </p>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleVoicePreview(voice.name)}
                  disabled={isPreviewing}
                  className="mt-4 flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  {isPreviewing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                  <span>{isPreviewing ? "Ijro..." : "Tinglash"}</span>
                </button>
              </div>
            );
          })}
        </div>

        {/* Ovoz uslubi va ifodalilik */}
        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 md:grid-cols-2 dark:border-slate-800/80">
          <div>
            <label
              htmlFor="voice-style-select"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Ovoz berish uslubi
            </label>
            <select
              id="voice-style-select"
              value={audioSettings.voiceStyle}
              onChange={(e) =>
                onUpdateAudioSettings((prev) => ({
                  ...prev,
                  voiceStyle: e.target.value as VoiceStylePreset,
                }))
              }
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {Object.entries(VOICE_STYLE_PROMPTS).map(([key, cfg]) => (
                <option key={key} value={key}>
                  {cfg.label}
                </option>
              ))}
            </select>
          </div>

          <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/50">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Ifodali neyron ovoz
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tezkor ovoz o&apos;rniga boyroq intonatsiyali modeldan foydalanadi
              </p>
            </div>
            <input
              type="checkbox"
              checked={audioSettings.expressiveTts}
              onChange={(e) =>
                onUpdateAudioSettings((prev) => ({
                  ...prev,
                  expressiveTts: e.target.checked,
                }))
              }
              className="h-5 w-5 shrink-0 accent-teal-600 dark:accent-teal-400"
            />
          </label>
        </div>
      </section>
    </div>
  );
}
