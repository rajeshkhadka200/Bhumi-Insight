import { useCallback, useEffect, useMemo, useState } from "react";
import { setFormatLanguage } from "@/utils/format";
import { LanguageContext, LANGUAGES, readLanguage, saveLanguage, translate } from "./language";

/** Holds the chosen language (English or Nepali) for the dashboard and the map, and remembers it in this browser. */
export default function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    const initial = readLanguage();
    setFormatLanguage(initial);
    return initial;
  });

  const setLang = useCallback((next) => {
    if (!LANGUAGES.includes(next)) return;
    setFormatLanguage(next); // before the re-render, so numbers and dates follow the new language
    saveLanguage(next);
    setLangState(next);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang === "ne" ? "ne" : "en";
  }, [lang]);

  const value = useMemo(() => ({ lang, setLang, t: (key, vars) => translate(lang, key, vars) }), [lang, setLang]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}
