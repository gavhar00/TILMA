import { GoogleGenAI } from "@google/genai";

const USER_AGENT_HEADERS = {
  "User-Agent": "aistudio-build",
};

export function hasGeminiApiKey(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
}

export const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: USER_AGENT_HEADERS,
  },
});

// Live API (BidiGenerateContent) and Gemini 3.8 TTS require v1beta (SDK 3.0+ defaults to v1).
export const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: USER_AGENT_HEADERS,
  },
});

// speechMetadata and speechConfig require v1beta (SDK 3.0+ defaults to v1).
export const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: USER_AGENT_HEADERS,
  },
});
