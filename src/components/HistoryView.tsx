import { useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Search,
  Star,
  Trash2,
  Volume2,
} from "lucide-react";
import type { TranscriptEntry } from "../types/translator";

interface HistoryViewProps {
  entries: TranscriptEntry[];
  saveHistoryLocally: boolean;
  onToggleSaveLocally: (val: boolean) => void;
  onSpeakUzbek: (text: string, entryId?: string) => void;
  playingEntryId: string | null;
  onToggleFavorite: (id: string) => void;
  onClearHistory: () => void;
  onStartNewSession: () => void;
}

export function HistoryView({
  entries,
  saveHistoryLocally,
  onToggleSaveLocally,
  onSpeakUzbek,
  playingEntryId,
  onToggleFavorite,
  onClearHistory,
  onStartNewSession,
}: HistoryViewProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "starred">("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((item) => {
      if (filter === "starred" && !item.isFavorite) return false;
      if (!q) return true;
      return (
        item.english.toLowerCase().includes(q) ||
        item.uzbek.toLowerCase().includes(q)
      );
    });
  }, [entries, filter, query]);

  const handleExport = () => {
    if (entries.length === 0) return;
    const lines = entries
      .slice()
      .reverse()
      .map((e) => {
        const time = new Date(e.timestamp).toLocaleString();
        return `[${time}]\nEN: ${e.english}\nUZ: ${e.uzbek}\n`;
      })
      .join("\n");
    const blob = new Blob([lines], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tilma-uzbek-tarix-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopy = async (entry: TranscriptEntry) => {
    try {
      await navigator.clipboard.writeText(`${entry.english}\n${entry.uzbek}`);
      setCopiedId(entry.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // E'tiborsiz qoldirish
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Sarlavha va boshqaruv */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111720]">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
              Tarjimalar tarixi
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Tarjima qilingan matnlarni ko&apos;ring, o&apos;zbekcha ovozini qayta tinglang yoki matn sifatida yuklab oling. Ovozli yozuvlar saqlanmaydi.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExport}
              disabled={entries.length === 0}
              className="flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 px-3.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              <span>Yuklab olish (.txt)</span>
            </button>
            <button
              type="button"
              onClick={onClearHistory}
              disabled={entries.length === 0}
              className="flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 px-3.5 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-rose-400 dark:hover:bg-rose-950/40 whitespace-nowrap"
            >
              <Trash2 className="h-4 w-4" />
              <span>Tozalash</span>
            </button>
          </div>
        </div>

        {/* Qidiruv, filtr va saqlash sozlamasi */}
        <div className="mt-6 flex flex-col gap-4 border-t border-slate-100 pt-5 md:flex-row md:items-center md:justify-between dark:border-slate-800/80">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Inglizcha yoki o'zbekcha matndan qidirish..."
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400"
            />
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setFilter("all")}
                className={`min-h-[34px] rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                  filter === "all"
                    ? "bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                Barchasi ({entries.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter("starred")}
                className={`min-h-[34px] rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                  filter === "starred"
                    ? "bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                Saralanganlar
              </button>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={saveHistoryLocally}
                onChange={(e) => onToggleSaveLocally(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-teal-600 dark:border-slate-600 dark:accent-teal-400"
              />
              <span>Matnlarni qurilmada saqlash</span>
            </label>
          </div>
        </div>
      </div>

      {/* Tarix ro'yxati */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111720]">
        {filtered.length === 0 ? (
          <div className="py-14 text-center">
            <p className="text-base font-medium text-slate-800 dark:text-slate-200">
              {entries.length === 0
                ? "Tarjimalar tarixi hozircha bo'sh"
                : "Mos keladigan tarjimalar topilmadi"}
            </p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {entries.length === 0
                ? "Ikki tilli matnlar ro'yxatini shakllantirish uchun jonli tinglashni boshlang."
                : "Qidiruv so'zini tozalab ko'ring yoki «Barchasi» bo'limiga qayting."}
            </p>
            {entries.length === 0 && (
              <button
                type="button"
                onClick={onStartNewSession}
                className="mt-5 min-h-[44px] rounded-xl bg-teal-600 px-5 text-sm font-medium text-white transition-colors hover:bg-teal-700 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
              >
                Jonli tarjimonga o&apos;tish
              </button>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {filtered.map((entry) => {
              const isPlaying = playingEntryId === entry.id;
              return (
                <li key={entry.id} className="py-5 first:pt-2 last:pb-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <div className="flex items-center gap-2">
                      <span className="font-mono tabular-nums">
                        {new Date(entry.timestamp).toLocaleString([], {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        })}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {entry.engine === "live" ? "Jonli ovoz oqimi" : "Modulli tizim"}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onSpeakUzbek(entry.uzbek, entry.id)}
                        className={`flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                          isPlaying
                            ? "bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300"
                            : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                        }`}
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>{isPlaying ? "Ijro etilmoqda" : "Qayta tinglash"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(entry)}
                        aria-label="Matnni nusxalash"
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                      >
                        {copiedId === entry.id ? (
                          <Check className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(entry.id)}
                        aria-label="Saralanganlarga qo'shish"
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                      >
                        <Star
                          className={`h-4 w-4 ${
                            entry.isFavorite ? "fill-amber-500 text-amber-500" : ""
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {entry.english}
                  </p>
                  <p className="mt-1.5 text-base font-medium leading-relaxed text-slate-900 dark:text-slate-100">
                    {entry.uzbek}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
