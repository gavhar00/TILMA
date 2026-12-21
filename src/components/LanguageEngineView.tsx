import { Check, Cpu, Globe, ShieldCheck } from "lucide-react";
import {
  DOMAIN_CONTEXTS,
  type InterpreterEngine,
  type LanguageSettings,
  type SourceAccent,
} from "../types/translator";

interface LanguageEngineViewProps {
  engine: InterpreterEngine;
  onSwitchEngine: (engine: InterpreterEngine) => void;
  languageSettings: LanguageSettings;
  onUpdateLanguageSettings: React.Dispatch<React.SetStateAction<LanguageSettings>>;
  micPermission: "unknown" | "granted" | "denied";
  isOnline: boolean;
  serverConfigured: boolean | null;
}

const ACCENT_OPTIONS: Array<{ value: SourceAccent; label: string; hint: string }> = [
  { value: "general", label: "Xalqaro / Aralash", hint: "Turli talaffuzlarga avtomatik moslashadi" },
  { value: "us", label: "Amerika inglizchasi", hint: "AQSH va Kanada so'zlovchilari uchun" },
  { value: "uk", label: "Britaniya inglizchasi", hint: "Buyuk Britaniya va Yevropa talaffuzi uchun" },
  { value: "technical", label: "Ilmiy va texnik", hint: "Atama va qisqartmalarni aniq saqlaydi" },
];

export function LanguageEngineView({
  engine,
  onSwitchEngine,
  languageSettings,
  onUpdateLanguageSettings,
  micPermission,
  isOnline,
  serverConfigured,
}: LanguageEngineViewProps) {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Tillar va mavzu sozlamalari */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111720]">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4 dark:border-slate-800/80">
            <Globe className="h-5 w-5 text-teal-600 dark:text-teal-400" />
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Tillar va kontekst
            </h2>
          </div>

          <div className="mt-5 space-y-5">
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/50">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Manba tili
                </p>
                <p className="mt-1 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Inglizcha (English)
                </p>
              </div>
              <div className="rounded-2xl border border-teal-200 bg-teal-50/60 p-4 dark:border-teal-900/60 dark:bg-teal-950/30">
                <p className="text-xs text-teal-700 dark:text-teal-400">
                  Tarjima tili
                </p>
                <p className="mt-1 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  O&apos;zbekcha
                </p>
              </div>
            </div>

            <div>
              <label
                htmlFor="domain-context-select"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Konferensiya / Mavzu yo&apos;nalishi
              </label>
              <select
                id="domain-context-select"
                value={languageSettings.domainContext}
                onChange={(e) =>
                  onUpdateLanguageSettings((prev) => ({
                    ...prev,
                    domainContext: e.target.value,
                  }))
                }
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {DOMAIN_CONTEXTS.map((ctx) => (
                  <option key={ctx} value={ctx}>
                    {ctx}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Texnik atamalar, ismlar va sohaga oid iboralarning o&apos;zbek tilida to&apos;g&apos;ri tarjima qilinishiga yordam beradi.
              </p>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                So&apos;zlovchi talaffuzi
              </p>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {ACCENT_OPTIONS.map((opt) => {
                  const selected = languageSettings.sourceAccent === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        onUpdateLanguageSettings((prev) => ({
                          ...prev,
                          sourceAccent: opt.value,
                        }))
                      }
                      className={`rounded-xl border p-3 text-left transition-colors ${
                        selected
                          ? "border-teal-500 bg-teal-50/50 dark:border-teal-400 dark:bg-teal-950/30"
                          : "border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900/50"
                      }`}
                    >
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {opt.label}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {opt.hint}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Modulli AI tizimini tanlash */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111720]">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4 dark:border-slate-800/80">
            <Cpu className="h-5 w-5 text-teal-600 dark:text-teal-400" />
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Modulli AI tizimi
            </h2>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Ilovani qayta ishga tushirmasdan to&apos;g&apos;ridan-to&apos;g&apos;ri jonli ovoz oqimi va 3 bosqichli modulli tarjima tizimi o&apos;rtasida almashing.
          </p>

          <div className="mt-4 space-y-3">
            <button
              type="button"
              onClick={() => onSwitchEngine("live")}
              className={`w-full rounded-2xl border p-4 text-left transition-colors ${
                engine === "live"
                  ? "border-teal-500 bg-teal-50/50 dark:border-teal-400 dark:bg-teal-950/30"
                  : "border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900/50"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  01. Jonli ovozdan-ovozga tarjima oqimi
                </span>
                {engine === "live" && (
                  <Check className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                )}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                1–2 soniyalik juda past kechikish bilan real vaqtda inglizcha nutqni eshitib, bir vaqtning o&apos;zida o&apos;zbekcha ovozga aylantiradi.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onSwitchEngine("modular")}
              className={`w-full rounded-2xl border p-4 text-left transition-colors ${
                engine === "modular"
                  ? "border-teal-500 bg-teal-50/50 dark:border-teal-400 dark:bg-teal-950/30"
                  : "border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900/50"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  02. Modulli tizim: Nutq → Kontekstual tarjima → Ovoz
                </span>
                {engine === "modular" && (
                  <Check className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                )}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                So&apos;zlovchining jumla pauzalarini aniqlaydi, matnga aylantiradi, mavzuga mos o&apos;zbekcha tarjima qiladi va tanlangan ovoz bilan o&apos;qib beradi.
              </p>
            </button>
          </div>
        </section>
      </div>

      {/* Maxfiylik va ruxsatlar tekshiruvi */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111720]">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4 dark:border-slate-800/80">
          <ShieldCheck className="h-5 w-5 text-teal-600 dark:text-teal-400" />
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Maxfiylik va ruxsatlar holati
          </h2>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Mikrofon ruxsati
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
              {micPermission === "granted"
                ? "Ruxsat berilgan"
                : micPermission === "denied"
                ? "Brauzerda rad etilgan"
                : "Tinglashda so'raladi"}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Internet va AI xizmati
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
              {!isOnline
                ? "Oflayn (Aloqa yo'q)"
                : serverConfigured === false
                ? "API kalit sozlanmagan"
                : "Ulangan va tayyor"}
            </p>
          </div>
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Matnlarni saqlash
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                {languageSettings.saveHistoryLocally ? "Qurilmada saqlanadi" : "Faqat vaqtincha"}
              </p>
            </div>
            <input
              type="checkbox"
              checked={languageSettings.saveHistoryLocally}
              onChange={(e) =>
                onUpdateLanguageSettings((prev) => ({
                  ...prev,
                  saveHistoryLocally: e.target.checked,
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
