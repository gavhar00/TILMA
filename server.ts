import "dotenv/config";
import express from "express";
import fs from "fs";
import http from "http";
import path from "path";
import { createServer as createViteServer } from "vite";
import { WebSocket, WebSocketServer } from "ws";
import { hasGeminiApiKey } from "./server/ai/client.ts";
import {
  createLiveTranslateSession,
  defaultTranscriber,
  defaultTranslator,
  defaultTTS,
  type VoiceName,
} from "./server/ai/providers.ts";

const PORT = Number(process.env.PORT || 3000);
const VALID_VOICES = new Set<VoiceName>(["Kore", "Zephyr", "Puck", "Charon", "Fenrir"]);

function formatApiError(err: unknown): { status: number; message: string; code?: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const lower = rawMessage.toLowerCase();

  if (lower.includes("api_key_invalid") || lower.includes("permission_denied") || lower.includes("403")) {
    return {
      status: 403,
      code: "API_KEY_INVALID",
      message: "Gemini API kaliti kiritilmagan yoki noto'g'ri. Sozlamalar > Secrets bo'limini tekshiring.",
    };
  }
  if (lower.includes("resource_exhausted") || lower.includes("429") || lower.includes("quota")) {
    return {
      status: 429,
      code: "RATE_LIMIT",
      message: "So'rovlar limiti to'ldi. Biroz kutib, qayta urinib ko'ring.",
    };
  }
  if (lower.includes("503") || lower.includes("unavailable") || lower.includes("high demand")) {
    return {
      status: 503,
      code: "SERVICE_UNAVAILABLE",
      message: "Tarjima xizmati vaqtincha band. Bir necha soniyadan so'ng qayta urinib ko'ring.",
    };
  }
  if (lower.includes("not_found") || lower.includes("404")) {
    return {
      status: 404,
      code: "MODEL_NOT_FOUND",
      message: "So'ralgan nutq modeli topilmadi.",
    };
  }
  return {
    status: 500,
    code: "INTERNAL_ERROR",
    message: rawMessage || "Tarjima jarayonida kutilmagan xatolik yuz berdi.",
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "15mb" }));

  // Health & Modular Provider Registry endpoint
  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      configured: hasGeminiApiKey(),
      providers: {
        live: "gemini-3.5-live-translate-preview",
        transcribe: defaultTranscriber.id,
        translate: defaultTranslator.id,
        tts: defaultTTS.id,
      },
    });
  });

  // Contextual English -> Uzbek text translation
  app.post("/api/translate", async (req, res) => {
    try {
      if (!hasGeminiApiKey()) {
        res.status(503).json({
          code: "MISSING_API_KEY",
          message: "GEMINI_API_KEY is not configured in environment secrets.",
        });
        return;
      }

      const { text, domainContext, previousContext } = req.body ?? {};
      if (typeof text !== "string" || !text.trim()) {
        res.status(400).json({ message: "Input text is required." });
        return;
      }

      const result = await defaultTranslator.translateText({
        text: text.trim(),
        domainContext: typeof domainContext === "string" ? domainContext : undefined,
        previousContext: typeof previousContext === "string" ? previousContext : undefined,
      });

      res.json(result);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ code: formatted.code, message: formatted.message });
    }
  });

  // Uzbek Text-to-Speech (unary WAV via Gemini 3.8 TTS v1beta)
  app.post("/api/tts", async (req, res) => {
    try {
      if (!hasGeminiApiKey()) {
        res.status(503).json({
          code: "MISSING_API_KEY",
          message: "GEMINI_API_KEY is not configured in environment secrets.",
        });
        return;
      }

      const { text, voiceName, style, expressive } = req.body ?? {};
      if (typeof text !== "string" || !text.trim()) {
        res.status(400).json({ message: "Text to synthesize is required." });
        return;
      }

      const safeVoice: VoiceName = VALID_VOICES.has(voiceName) ? voiceName : "Kore";
      const result = await defaultTTS.synthesize({
        text: text.trim(),
        voiceName: safeVoice,
        style: typeof style === "string" ? style : undefined,
        expressive: Boolean(expressive),
      });

      res.json(result);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ code: formatted.code, message: formatted.message });
    }
  });

  // Modular Pipeline: English Audio -> Transcribe -> Contextual Uzbek Translation -> Uzbek TTS
  app.post("/api/modular-interpret", async (req, res) => {
    try {
      if (!hasGeminiApiKey()) {
        res.status(503).json({
          code: "MISSING_API_KEY",
          message: "GEMINI_API_KEY is not configured in environment secrets.",
        });
        return;
      }

      const {
        audioBase64,
        mimeType = "audio/webm",
        voiceName,
        style,
        domainContext,
        previousContext,
      } = req.body ?? {};

      if (typeof audioBase64 !== "string" || !audioBase64) {
        res.status(400).json({ message: "Audio data is required." });
        return;
      }

      const englishText = await defaultTranscriber.transcribe(audioBase64, mimeType);
      if (!englishText) {
        res.json({
          englishText: "",
          uzbekText: "",
          preservedTerms: [],
          audioBase64: null,
          mimeType: "audio/wav",
        });
        return;
      }

      const translated = await defaultTranslator.translateText({
        text: englishText,
        domainContext: typeof domainContext === "string" ? domainContext : undefined,
        previousContext: typeof previousContext === "string" ? previousContext : undefined,
      });

      let ttsAudio: string | null = null;
      if (translated.uzbekText) {
        const safeVoice: VoiceName = VALID_VOICES.has(voiceName) ? voiceName : "Kore";
        const tts = await defaultTTS.synthesize({
          text: translated.uzbekText,
          voiceName: safeVoice,
          style: typeof style === "string" ? style : undefined,
          expressive: false,
        });
        ttsAudio = tts.audioBase64;
      }

      res.json({
        englishText,
        uzbekText: translated.uzbekText,
        preservedTerms: translated.preservedTerms,
        audioBase64: ttsAudio,
        mimeType: "audio/wav",
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ code: formatted.code, message: formatted.message });
    }
  });

  const server = http.createServer(app);

  // WebSocket bridge for real-time speech-to-speech translation (16kHz PCM in -> 24kHz PCM out)
  const wss = new WebSocketServer({ server, path: "/api/live-translate" });

  wss.on("connection", async (clientWs, req) => {
    const url = new URL(req.url || "/api/live-translate", `http://${req.headers.host || "localhost"}`);
    const targetLang = url.searchParams.get("targetLang") || "uz";

    const sendJson = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    if (!hasGeminiApiKey()) {
      sendJson({
        type: "error",
        code: "MISSING_API_KEY",
        message: "GEMINI_API_KEY is not configured. Add it in Settings > Secrets.",
      });
      clientWs.close();
      return;
    }

    let liveSession: Awaited<ReturnType<typeof createLiveTranslateSession>> | null = null;
    let isClosing = false;

    try {
      liveSession = await createLiveTranslateSession(targetLang, {
        onOpen: () => {
          sendJson({ type: "ready", model: "gemini-3.5-live-translate-preview", targetLang });
        },
        onInputTranscript: (text) => {
          sendJson({ type: "inputTranscript", text });
        },
        onOutputTranscript: (text) => {
          sendJson({ type: "outputTranscript", text });
        },
        onAudioChunk: (audio) => {
          sendJson({ type: "audio", audio });
        },
        onTurnComplete: () => {
          sendJson({ type: "turnComplete" });
        },
        onInterrupted: () => {
          sendJson({ type: "interrupted" });
        },
        onError: (err) => {
          const formatted = formatApiError(err);
          sendJson({ type: "error", code: formatted.code, message: formatted.message });
        },
        onClose: (reason) => {
          if (!isClosing) {
            sendJson({ type: "closed", reason: reason || "Session closed" });
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.close();
            }
          }
        },
      });
    } catch (err) {
      const formatted = formatApiError(err);
      sendJson({ type: "error", code: formatted.code, message: formatted.message });
      clientWs.close();
      return;
    }

    clientWs.on("message", (raw) => {
      if (!liveSession) return;
      try {
        const msg = JSON.parse(raw.toString()) as { type?: string; audio?: string };
        if (msg.audio && typeof msg.audio === "string") {
          liveSession.sendRealtimeInput({
            audio: {
              data: msg.audio,
              mimeType: "audio/pcm;rate=16000",
            },
          });
        }
      } catch {
        // Ignore malformed client frames
      }
    });

    clientWs.on("close", () => {
      isClosing = true;
      try {
        liveSession?.close();
      } catch {
        // Ignore close errors
      }
    });
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== "true",
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexHtml = path.join(distDir, "index.html");
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send("Build artifacts not found.");
      }
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Tilma server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
