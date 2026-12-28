import { useSyncExternalStore } from "react";
import { applyLanguage, DEFAULT_LANGUAGE, getDirection, getLanguage, subscribeLanguage, translate } from "./language";
import type { Language } from "./language";

/**
 * Read and change the current language.
 *
 *   const { language, setLanguage, direction, t } = useLanguage();
 *
 * `t(key, translations)` looks up a dot-notation key in the translations
 * object for the current language. Features pass their own translation object:
 *
 *   const label = t("shell.skipLink", shellTranslations[language]);
 */
export function useLanguage(): {
  language: Language;
  setLanguage: (language: Language) => void;
  direction: "ltr" | "rtl";
  t: (key: string, translations: Record<string, unknown>) => string;
} {
  const language = useSyncExternalStore(subscribeLanguage, getLanguage, () => DEFAULT_LANGUAGE);
  const direction = getDirection();

  return {
    language,
    setLanguage: applyLanguage,
    direction,
    t: (key, translations) => translate(key, translations),
  };
}
