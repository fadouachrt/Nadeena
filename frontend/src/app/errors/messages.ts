import type { Language } from "../../app/i18n/language";
import { errorsEn, errorsFr, errorsAr } from "../../app/i18n/translations";

/**
 * Default (English) texts of the error pages. Pages accept overrides through props,
 * and the language feature (P3-05) will replace these with translated texts.
 */
export const ERROR_MESSAGES = errorsEn;

/** All error translations, keyed by language code. */
export const ERROR_TRANSLATIONS: Record<string, Record<string, unknown>> = {
  en: errorsEn,
  fr: errorsFr,
  ar: errorsAr,
};

/**
 * Returns the error messages for a given language. Falls back to English.
 */
export function getErrorMessages(language: Language): Record<string, unknown> {
  return ERROR_TRANSLATIONS[language] ?? ERROR_TRANSLATIONS.en;
}
