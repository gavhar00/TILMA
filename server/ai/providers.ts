import {
  LiveServerMessage,
  Modality,
  ThinkingLevel,
  Type,
} from "@google/genai";
import { ai, liveAi, ttsAi } from "./client.ts";

export type VoiceName = "Kore" | "Zephyr" | "Puck" | "Charon" | "Fenrir";

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes("503") ||
        msg.includes("UNAVAILABLE") ||
        msg.includes("429") ||
        msg.includes("RESOURCE_EXHAUSTED");
      if (!isTransient || attempt === maxAttempts - 1) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 450 * (attempt + 1)));
    }
  }
  throw lastError;
}

export interface TranslationOptions {
  text: string;
  domainContext?: string;
  accentHint?: string;
  previousContext?: string;
}

export interface TranslationResult {
  uzbekText: string;
  preservedTerms: string[];
}

export interface TTSOptions {
  text: string;
  voiceName?: VoiceName;
  style?: string;
  expressive?: boolean;
}

export interface TTSResult {
  audioBase64: string;
  mimeType: string;
  model: string;
}

export interface SpeechTranslatorProvider {
  readonly id: string;
  readonly name: string;
  translateText(options: TranslationOptions): Promise<TranslationResult>;
}

export interface SpeechSynthesizerProvider {
  readonly id: string;
  readonly name: string;
  synthesize(options: TTSOptions): Promise<TTSResult>;
}

export interface AudioTranscriberProvider {
  readonly id: string;
  readonly name: string;
  transcribe(audioBase64: string, mimeType: string): Promise<string>;
}

export class GeminiTextTranslatorProvider implements SpeechTranslatorProvider {
  readonly id = "gemini-4-hydrogen-translator";
  readonly name = "Gemini Contextual Uzbek Translator";

  async translateText(options: TranslationOptions): Promise<TranslationResult> {
    const { text, domainContext = "General conference", previousContext } = options;
    const contextBlock = previousContext
      ? `Previous spoken context (for coherence only, do not re-translate): "${previousContext}"\n\n`
      : "";

    const systemInstruction = [
      "You are a simultaneous conference interpreter translating spoken English into natural, modern Uzbek (Latin script).",
      `Domain focus: ${domainContext}.`,
      "Rules:",
      "1. Translate meaning and context rather than word-for-word literal phrasing.",
      "2. Preserve proper names, brand names, and internationally standard technical terms cleanly (e.g., AI, API, Kubernetes, neural network -> neyron tarmoq or appropriate Uzbek technical phrasing).",
      "3. Output concise, natural spoken Uzbek suitable for immediate audio listening through headphones.",
      "4. Never include notes, explanations, or English repetitions in uzbekText.",
    ].join("\n");

    const runWithModel = (model: string) =>
      ai.models.generateContent({
        model,
        contents: `${contextBlock}Translate this English speech into natural, fluent Uzbek:\n"${text}"`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              uzbekText: {
                type: Type.STRING,
                description: "Natural Uzbek translation in Latin script.",
              },
              preservedTerms: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Proper nouns or technical terms preserved.",
              },
            },
            required: ["uzbekText", "preservedTerms"],
          },
        },
      });

    let response;
    try {
      response = await withRetry(() => runWithModel("gemini-4-hydrogen"), 2);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("503") || msg.includes("UNAVAILABLE")) {
        response = await withRetry(() => runWithModel("gemini-3.1-flash-lite"), 2);
      } else {
        throw err;
      }
    }

    const parsed = JSON.parse((response.text ?? "{}").trim()) as Partial<TranslationResult>;
    return {
      uzbekText: parsed.uzbekText?.trim() || "",
      preservedTerms: Array.isArray(parsed.preservedTerms) ? parsed.preservedTerms : [],
    };
  }
}

export class GeminiTTSProvider implements SpeechSynthesizerProvider {
  readonly id = "gemini-3.8-tts";
  readonly name = "Gemini 3.8 Neural Voice";

  async synthesize(options: TTSOptions): Promise<TTSResult> {
    const {
      text,
      voiceName = "Kore",
      style = "Clear, warm, natural simultaneous interpreter speaking fluent Uzbek",
      expressive = false,
    } = options;

    const model = expressive ? "gemini-3.8-flash-tts" : "gemini-3.8-flash-lite-tts";

    const response = await withRetry(() =>
      ttsAi.models.generateContent({
        model,
        contents: [
          {
            role: "user",
            parts: [
              {
                text,
                speechMetadata: {
                  style,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      })
    );

    const base64Audio =
      response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

    if (!base64Audio) {
      throw new Error("TTS model returned no audio data.");
    }

    return {
      audioBase64: base64Audio,
      mimeType: "audio/wav",
      model,
    };
  }
}

export class GeminiAudioTranscriberProvider implements AudioTranscriberProvider {
  readonly id = "gemini-3.5-transcribe";
  readonly name = "Gemini Speech-to-Text";

  async transcribe(audioBase64: string, mimeType: string): Promise<string> {
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: "gemini-3.5-transcribe",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: audioBase64,
              },
            },
            {
              text: "Transcribe the spoken English accurately. Return only the transcribed English text without timestamps or speaker labels.",
            },
          ],
        },
      })
    );

    return (response.text ?? "").trim();
  }
}

export interface LiveSessionHandlers {
  onInputTranscript: (text: string) => void;
  onOutputTranscript: (text: string) => void;
  onAudioChunk: (base64Pcm24k: string) => void;
  onTurnComplete: () => void;
  onInterrupted: () => void;
  onOpen: () => void;
  onError: (err: Error) => void;
  onClose: (reason?: string) => void;
}

export async function createLiveTranslateSession(
  targetLanguageCode: string,
  handlers: LiveSessionHandlers
) {
  // gemini-3.5-live-translate-preview operates as a dedicated interpreter pipeline:
  // do NOT pass systemInstruction, tools, or text/video inputs.
  const session = await liveAi.live.connect({
    model: "gemini-3.5-live-translate-preview",
    config: {
      responseModalities: [Modality.AUDIO],
      inputAudioTranscription: {},
      outputAudioTranscription: {},
      translationConfig: {
        targetLanguageCode: targetLanguageCode || "uz",
        echoTargetLanguage: false,
      },
    },
    callbacks: {
      onopen: () => {
        handlers.onOpen();
      },
      onmessage: (message: LiveServerMessage) => {
        const content = message.serverContent;
        if (!content) return;

        if (content.inputTranscription?.text) {
          handlers.onInputTranscript(content.inputTranscription.text);
        }
        if (content.outputTranscription?.text) {
          handlers.onOutputTranscript(content.outputTranscription.text);
        }
        for (const part of content.modelTurn?.parts ?? []) {
          if (part.inlineData?.data) {
            handlers.onAudioChunk(part.inlineData.data);
          }
        }
        if (content.interrupted) {
          handlers.onInterrupted();
        }
        if (content.turnComplete) {
          handlers.onTurnComplete();
        }
      },
      onerror: (event: unknown) => {
        const message =
          event instanceof Error
            ? event.message
            : typeof event === "object" && event !== null && "message" in event
            ? String((event as { message: unknown }).message)
            : "Live translation session encountered an error.";
        handlers.onError(new Error(message));
      },
      onclose: (event: unknown) => {
        const reason =
          typeof event === "object" && event !== null && "reason" in event
            ? String((event as { reason: unknown }).reason)
            : undefined;
        handlers.onClose(reason);
      },
    },
  });

  return session;
}

export const defaultTranslator: SpeechTranslatorProvider = new GeminiTextTranslatorProvider();
export const defaultTTS: SpeechSynthesizerProvider = new GeminiTTSProvider();
export const defaultTranscriber: AudioTranscriberProvider = new GeminiAudioTranscriberProvider();
