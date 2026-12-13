/**
 * Language and text-direction handling for Nadeena.
 *
 * Follows the same pattern as `shared/ui/theme.ts` (light/dark theme):
 * - The language is stored in `localStorage` so it survives a page reload.
 * - The `dir` attribute on `<html>` controls text direction (LTR / RTL).
 * - A change event (`nadeena:language-change`) lets React components re-render.
 *
 * No external i18n library is used: translations are plain objects, one per
 * feature, owned by the feature that displays them. See `translations/`.
 */

export type Language = "en" | "fr" | "ar";

export interface LanguageInfo {
  code: Language;
  name: string;
  /** Native name of the language, for the language switcher. */
  nativeName: string;
  /** Text direction of the language. */
  dir: "ltr" | "rtl";
}

export const SUPPORTED_LANGUAGES: readonly LanguageInfo[] = [
  { code: "en", name: "English", nativeName: "English", dir: "ltr" },
  { code: "fr", name: "French", nativeName: "Français", dir: "ltr" },
  { code: "ar", name: "Arabic", nativeName: "العربية", dir: "rtl" },
] as const;

export const DEFAULT_LANGUAGE: Language = "en";

const STORAGE_KEY = "nadeena.language";
const CHANGE_EVENT = "nadeena:language-change";

function isLanguage(value: unknown): value is Language {
  return value === "en" || value === "fr" || value === "ar";
}

/** Language saved by the user, or null if none was saved yet. */
export function getStoredLanguage(): Language | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return isLanguage(value) ? value : null;
  } catch {
    return null; // storage can be blocked (private mode, ...)
  }
}

/** Language currently applied to the page. */
export function getLanguage(): Language {
  const value = document.documentElement.dataset.language;
  return isLanguage(value) ? value : DEFAULT_LANGUAGE;
}

/** Text direction of the currently applied language. */
export function getDirection(): "ltr" | "rtl" {
  return SUPPORTED_LANGUAGES.find((info) => info.code === getLanguage())?.dir ?? "ltr";
}

/** Apply a language to the page and remember it. */
export function applyLanguage(language: Language): void {
  document.documentElement.dataset.language = language;
  document.documentElement.dir = SUPPORTED_LANGUAGES.find((info) => info.code === language)?.dir ?? "ltr";
  try {
    window.localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // ignore: the language still applies for this visit
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Call once before the first render: applies the saved or default language and direction. */
export function initLanguage(): Language {
  const language = getStoredLanguage() ?? DEFAULT_LANGUAGE;
  applyLanguage(language);
  return language;
}

/** Lets React components re-render when the language changes (see useLanguage). */
export function subscribeLanguage(callback: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, callback);
  return () => window.removeEventListener(CHANGE_EVENT, callback);
}

/** Returns the `LanguageInfo` for a language code. */
export function getLanguageInfo(code: Language): LanguageInfo {
  return SUPPORTED_LANGUAGES.find((info) => info.code === code) ?? SUPPORTED_LANGUAGES[0];
}

/** Returns the `LanguageInfo` for the currently applied language. */
export function getCurrentLanguageInfo(): LanguageInfo {
  return getLanguageInfo(getLanguage());
}

/**
 * Translates a dot-notation key into a string from a translation object.
 *
 *   t("shell.skipLink", translations)  →  "Skip to main content"
 *   t("errors.forbidden.title", translations)  →  "Access denied"
 *
 * Missing keys fall back to the key itself so the UI never shows an empty string.
 */
export { translate as t };
export function translate(key: string, translations: Record<string, unknown>): string {
  const parts = key.split(".");
  let current: unknown = translations;
  for (const part of parts) {
    if (current === null || current === undefined || typeof current !== "object") {
      return key;
    }
    current = (current as Record<string, unknown>)[part];
  }
  return typeof current === "string" ? current : key;
}
