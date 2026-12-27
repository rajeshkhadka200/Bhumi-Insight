import { createContext, useContext } from "react";
import { MESSAGES } from "./messages";

export const LANGUAGES = ["en", "ne"];
const STORAGE_KEY = "bhumi.lang.v1";

export const LanguageContext = createContext(null);

export function readLanguage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return LANGUAGES.includes(saved) ? saved : "en";
  } catch {
    return "en";
  }
}

export function saveLanguage(lang) {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // Private mode or storage full: the choice lasts for this visit only.
  }
}

/**
 * Looks a key up in the chosen language, falling back to English.
 * A message is a string with {name} placeholders, or a function of the variables (for plurals).
 */
export function translate(lang, key, vars = {}) {
  const message = MESSAGES[lang]?.[key] ?? MESSAGES.en[key];
  if (message === undefined) return key;
  if (typeof message === "function") return message(vars);
  return message.replace(/\{(\w+)\}/g, (_, name) => (vars[name] ?? `{${name}}`));
}

/** { lang, setLang, t } — t(key, vars) returns text in the chosen language. */
export function useT() {
  return useContext(LanguageContext);
}
