export type InterpreterEngine = "live" | "modular";

export type VoiceName = "Kore" | "Zephyr" | "Puck" | "Charon" | "Fenrir";

export type VoiceStylePreset =
  | "interpreter"
  | "lecture"
  | "news"
  | "conversational";

export type SourceAccent = "general" | "us" | "uk" | "technical";

export type ActiveView = "live" | "history" | "audio" | "languages";

export interface TranscriptEntry {
  id: string;
  timestamp: number;
  english: string;
  uzbek: string;
  engine: InterpreterEngine;
  preservedTerms?: string[];
  isFavorite?: boolean;
}

export interface AudioDeviceItem {
  deviceId: string;
  label: string;
  kind: "audioinput" | "audiooutput";
  isBluetoothLikely: boolean;
}

export interface AudioSettings {
  inputDeviceId: string;
  outputDeviceId: string;
  noiseSuppression: boolean;
  echoCancellation: boolean;
  noiseGateThreshold: number;
  pauseSensitivityMs: number;
  passthroughEnabled: boolean;
  passthroughVolume: number;
  playbackSpeed: number;
  playbackVolume: number;
  voiceName: VoiceName;
  voiceStyle: VoiceStylePreset;
  expressiveTts: boolean;
}

export interface LanguageSettings {
  sourceAccent: SourceAccent;
  targetLanguage: "uz";
  domainContext: string;
  saveHistoryLocally: boolean;
}

export const VOICE_OPTIONS: Array<{
  name: VoiceName;
  label: string;
  character: string;
}> = [
  { name: "Kore", label: "Kore", character: "Muvozanatli va aniq sinxron tarjimon ovozi" },
  { name: "Zephyr", label: "Zephyr", character: "Iliq va tabiiy suhbat ohangi" },
  { name: "Puck", label: "Puck", character: "Yorqin va jonli taqdimot uslubi" },
  { name: "Charon", label: "Charon", character: "Vazmin va chuqur ma'ruza ovozi" },
  { name: "Fenrir", label: "Fenrir", character: "Aniq va ishonchli diktor ovozi" },
];

export const VOICE_STYLE_PROMPTS: Record<
  VoiceStylePreset,
  { label: string; prompt: string }
> = {
  interpreter: {
    label: "Sinxron tarjimon",
    prompt: "Clear, steady, natural simultaneous conference interpreter speaking fluent Uzbek",
  },
  lecture: {
    label: "Akademik ma'ruza",
    prompt: "Calm, articulate university lecturer speaking thoughtful, clear Uzbek",
  },
  news: {
    label: "Aniq diktor uslubi",
    prompt: "Crisp, well-paced broadcast presenter delivering accurate Uzbek",
  },
  conversational: {
    label: "Tabiiy kundalik nutq",
    prompt: "Warm, relaxed, natural everyday Uzbek conversation",
  },
};

export const DOMAIN_CONTEXTS = [
  "Umumiy konferensiya va taqdimot",
  "Texnologiya va dasturiy injiniring",
  "Biznes, iqtisodiyot va moliya",
  "Ilmiy va akademik ma'ruza",
  "Tibbiyot va sog'liqni saqlash",
  "Huquq va davlat boshqaruvi",
];
