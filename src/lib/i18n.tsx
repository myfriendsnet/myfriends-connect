import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type * as React from "react";

import { dictionaries, en } from "./locales";

export type LangCode = string;

export const LANGUAGES: { code: LangCode; name: string; native: string; flag: string }[] = [
  { code: "en", name: "English", native: "English", flag: "🇬🇧" },
  { code: "zh", name: "Chinese", native: "中文", flag: "🇨🇳" },
  { code: "hi", name: "Hindi", native: "हिन्दी", flag: "🇮🇳" },
  { code: "es", name: "Spanish", native: "Español", flag: "🇪🇸" },
  { code: "fr", name: "French", native: "Français", flag: "🇫🇷" },
  { code: "ar", name: "Arabic", native: "العربية", flag: "🇸🇦" },
  { code: "bn", name: "Bengali", native: "বাংলা", flag: "🇧🇩" },
  { code: "ru", name: "Russian", native: "Русский", flag: "🇷🇺" },
  { code: "pt", name: "Portuguese", native: "Português", flag: "🇵🇹" },
  { code: "ur", name: "Urdu", native: "اردو", flag: "🇵🇰" },
  { code: "id", name: "Indonesian", native: "Bahasa Indonesia", flag: "🇮🇩" },
  { code: "de", name: "German", native: "Deutsch", flag: "🇩🇪" },
  { code: "ja", name: "Japanese", native: "日本語", flag: "🇯🇵" },
  { code: "sw", name: "Swahili", native: "Kiswahili", flag: "🇰🇪" },
  { code: "mr", name: "Marathi", native: "मराठी", flag: "🇮🇳" },
  { code: "te", name: "Telugu", native: "తెలుగు", flag: "🇮🇳" },
  { code: "tr", name: "Turkish", native: "Türkçe", flag: "🇹🇷" },
  { code: "ta", name: "Tamil", native: "தமிழ்", flag: "🇱🇰" },
  { code: "vi", name: "Vietnamese", native: "Tiếng Việt", flag: "🇻🇳" },
  { code: "ko", name: "Korean", native: "한국어", flag: "🇰🇷" },
  { code: "it", name: "Italian", native: "Italiano", flag: "🇮🇹" },
  { code: "fa", name: "Persian", native: "فارسی", flag: "🇮🇷" },
  { code: "pl", name: "Polish", native: "Polski", flag: "🇵🇱" },
  { code: "uk", name: "Ukrainian", native: "Українська", flag: "🇺🇦" },
  { code: "nl", name: "Dutch", native: "Nederlands", flag: "🇳🇱" },
  { code: "th", name: "Thai", native: "ไทย", flag: "🇹🇭" },
  { code: "he", name: "Hebrew", native: "עברית", flag: "🇮🇱" },
  { code: "el", name: "Greek", native: "Ελληνικά", flag: "🇬🇷" },
  { code: "sv", name: "Swedish", native: "Svenska", flag: "🇸🇪" },
  { code: "ms", name: "Malay", native: "Bahasa Melayu", flag: "🇲🇾" },
];

export const RTL_LANGS = new Set(["ar", "ur", "fa", "he"]);

export const ORIGINAL_MANIFESTO =
  "MY-FRIENDS.NET. Сеть без границ. Без серверов, без контроля, без рекламы.";

// Renders the brand as one unbreakable word: an invisible word joiner after
// the hyphen stops browsers from wrapping "MY-FRIENDS.NET" onto two lines.
export const brandNoBreak = (s: string) =>
  s.replace(/MY-FRIENDS\.NET/g, "MY-\u2060FRIENDS.NET");

type I18nValue = {
  lang: LangCode;
  setLang: (code: LangCode) => void;
  t: (key: string) => string;
  rtl: boolean;
};

const g = globalThis as unknown as { __mfI18nCtx?: React.Context<I18nValue | null> };
const I18nContext = (g.__mfI18nCtx ??= createContext<I18nValue | null>(null));

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<LangCode>("en");

  useEffect(() => {
    const saved = window.localStorage.getItem("mf-lang");
    if (saved && dictionaries[saved]) setLangState(saved);
  }, []);

  const setLang = (code: LangCode) => {
    setLangState(code);
    try {
      window.localStorage.setItem("mf-lang", code);
    } catch {
      /* ignore */
    }
  };

  const rtl = RTL_LANGS.has(lang);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = rtl ? "rtl" : "ltr";
  }, [lang, rtl]);

  const value = useMemo<I18nValue>(() => {
    const dict = { ...en, ...(dictionaries[lang] ?? {}) };
    return {
      lang,
      setLang,
      t: (key: string) => brandNoBreak(dict[key] ?? en[key] ?? key),
      rtl: RTL_LANGS.has(lang),
    };
  }, [lang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
