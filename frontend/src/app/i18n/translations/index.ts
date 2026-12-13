/** Translation files for each feature. Features own their own translation files. */

import { shellEn } from "./shell.en";
import { shellFr } from "./shell.fr";
import { shellAr } from "./shell.ar";

import { errorsEn } from "./errors.en";
import { errorsFr } from "./errors.fr";
import { errorsAr } from "./errors.ar";

export { shellEn, shellFr, shellAr, errorsEn, errorsFr, errorsAr };

/** All shell translations, keyed by language code. */
export const shellTranslations: Record<string, Record<string, unknown>> = {
  en: shellEn,
  fr: shellFr,
  ar: shellAr,
};

/** All error translations, keyed by language code. */
export const errorsTranslations: Record<string, Record<string, unknown>> = {
  en: errorsEn,
  fr: errorsFr,
  ar: errorsAr,
};
