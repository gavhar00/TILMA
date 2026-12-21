import { useEffect, useState } from "react";
import {
  Clock,
  Globe,
  Headphones,
  Mic,
  Moon,
  Sun,
} from "lucide-react";
import { AudioSettingsView } from "./components/AudioSettingsView";
import { HistoryView } from "./components/HistoryView";
import { LanguageEngineView } from "./components/LanguageEngineView";
import { LiveWorkspace } from "./components/LiveWorkspace";
import { useInterpreter } from "./hooks/useInterpreter";
import type { ActiveView } from "./types/translator";

const THEME_KEY = "tilma_theme";

const NAV_ITEMS: Array<{
  id: ActiveView;
  label: string;
  icon: typeof Mic;
}> = [
  { id: "live", label: "Jonli", icon: Mic },
  { id: "history", label: "Tarix", icon: Clock },
  { id: "audio", label: "Audio", icon: Headphones },
  { id: "languages", label: "Tillar", icon: Globe },
];

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>("live");
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === "light") return false;
    } catch {
      // Default to dark
    }
    return true;
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add("dark");
      localStorage.setItem(THEME_KEY, "dark");
    } else {
      root.classList.remove("dark");
      localStorage.setItem(THEME_KEY, "light");
    }
  }, [isDark]);

  const interpreter = useInterpreter();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors duration-150 dark:bg-[#0B0F14] dark:text-slate-100">
      {/* Top Bar Contract: Zone 1 (Brand wordmark) — Zone 2 (4 nav links) — Zone 3 (1 action) */}
      <header className="sticky top-0 z-30 h-14 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-slate-800/90 dark:bg-[#0B0F14]/90">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveView("live")}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-white"
          >
            Tilma
          </button>

          {/* Zone 2: Concise Single-Line Desktop Navigation */}
          <nav
            aria-label="Asosiy navigatsiya"
            className="hidden items-center gap-6 md:flex"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  className={`min-h-[40px] border-b-2 px-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? "border-teal-600 text-slate-950 dark:border-teal-400 dark:text-white"
                      : "border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Header Action (Theme Switch) */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setIsDark((d) => !d)}
              aria-label={isDark ? "Yorug' mavzuga o'tish" : "Tungi mavzuga o'tish"}
              className="flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-800 dark:bg-[#111720] dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {isDark ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-400" />
                  <span>Yorug&apos;</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-slate-700" />
                  <span>Tungi</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 pt-6 pb-24 sm:px-6 md:pb-12">
        {activeView === "live" && (
          <LiveWorkspace
            engine={interpreter.engine}
            status={interpreter.status}
            speakerState={interpreter.speakerState}
            errorMessage={interpreter.errorMessage}
            onClearError={interpreter.clearError}
            isOnline={interpreter.isOnline}
            audioDevices={interpreter.audioDevices}
            audioSettings={interpreter.audioSettings}
            onUpdateAudioSettings={interpreter.setAudioSettings}
            languageSettings={interpreter.languageSettings}
            isOutputPaused={interpreter.isOutputPaused}
            onToggleOutputPause={interpreter.toggleOutputPause}
            isOutputPlaying={interpreter.isOutputPlaying}
            playingEntryId={interpreter.playingEntryId}
            liveInputDraft={interpreter.liveInputDraft}
            liveOutputDraft={interpreter.liveOutputDraft}
            entries={interpreter.entries}
            micLevel={interpreter.micLevel}
            waveformBars={interpreter.waveformBars}
            onStartListening={interpreter.startListening}
            onStopListening={interpreter.stopListening}
            onSpeakUzbek={interpreter.speakUzbekText}
            onTranslateAndSpeak={interpreter.translateAndSpeakText}
            onTestHeadphones={interpreter.testHeadphones}
            onToggleFavorite={interpreter.toggleFavorite}
            onNavigateAudio={() => setActiveView("audio")}
          />
        )}

        {activeView === "history" && (
          <HistoryView
            entries={interpreter.entries}
            saveHistoryLocally={interpreter.languageSettings.saveHistoryLocally}
            onToggleSaveLocally={(val) =>
              interpreter.setLanguageSettings((prev) => ({
                ...prev,
                saveHistoryLocally: val,
              }))
            }
            onSpeakUzbek={interpreter.speakUzbekText}
            playingEntryId={interpreter.playingEntryId}
            onToggleFavorite={interpreter.toggleFavorite}
            onClearHistory={interpreter.clearHistory}
            onStartNewSession={() => setActiveView("live")}
          />
        )}

        {activeView === "audio" && (
          <AudioSettingsView
            audioDevices={interpreter.audioDevices}
            audioSettings={interpreter.audioSettings}
            onUpdateAudioSettings={interpreter.setAudioSettings}
            onRefreshDevices={interpreter.refreshDevices}
            onTestHeadphones={interpreter.testHeadphones}
            onPreviewVoice={(text) => interpreter.speakUzbekText(text)}
          />
        )}

        {activeView === "languages" && (
          <LanguageEngineView
            engine={interpreter.engine}
            onSwitchEngine={interpreter.switchEngine}
            languageSettings={interpreter.languageSettings}
            onUpdateLanguageSettings={interpreter.setLanguageSettings}
            micPermission={interpreter.micPermission}
            isOnline={interpreter.isOnline}
            serverConfigured={interpreter.serverConfigured}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar (Thumb-Zone Ergonomics, compact height) */}
      <nav
        aria-label="Mobil navigatsiya"
        className="fixed right-0 bottom-0 left-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe md:hidden dark:border-slate-800 dark:bg-[#0B0F14]/95"
      >
        <div className="grid h-14 grid-cols-4 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors ${
                  active
                    ? "text-teal-600 dark:text-teal-400"
                    : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[11px] font-medium tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
