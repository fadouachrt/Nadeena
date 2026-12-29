/**
 * Public API of the i18n module.
 *
 *   import { useLanguage, LanguageSwitcher } from "../app/i18n";
 *   const { language, setLanguage, direction, t } = useLanguage();
 *   const label = t("shell.skipLink", shellTranslations[language]);
 */

export type { Language, LanguageInfo } from "./language";
export {
  SUPPORTED_LANGUAGES,
  DEFAULT_LANGUAGE,
  getStoredLanguage,
  getLanguage,
  getDirection,
  applyLanguage,
  initLanguage,
  subscribeLanguage,
  getLanguageInfo,
  getCurrentLanguageInfo,
  translate as t,
} from "./language";
export { useLanguage } from "./useLanguage";
export { LanguageSwitcher } from "./LanguageSwitcher";

import { shellEn } from "./translations/shell.en";
import { shellFr } from "./translations/shell.fr";
import { shellAr } from "./translations/shell.ar";
import { errorsEn } from "./translations/errors.en";
import { errorsFr } from "./translations/errors.fr";
import { errorsAr } from "./translations/errors.ar";

export const shellTranslations: Record<string, Record<string, unknown>> = {
  en: shellEn,
  fr: shellFr,
  ar: shellAr,
};

export const errorsTranslations: Record<string, Record<string, unknown>> = {
  en: errorsEn,
  fr: errorsFr,
  ar: errorsAr,
};
