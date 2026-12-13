import type { ChangeEvent } from "react";
import { Select } from "../../shared/ui";
import { useLanguage } from "./useLanguage";
import { SUPPORTED_LANGUAGES } from "./language";
import { shellTranslations } from "./translations";
import { t } from "./language";

/**
 * Language switcher: a dropdown to choose between English, French and Arabic.
 *
 * Designed for the `topbarEnd` slot of `AppShell`. Switching the language
 * updates all translated text and flips the page direction (LTR <-> RTL).
 */
export function LanguageSwitcher() {
  const { language, setLanguage, direction, t } = useLanguage();

  const options = SUPPORTED_LANGUAGES.map((info) => ({
    value: info.code,
    label: info.nativeName,
  }));

  function handleChange(event: ChangeEvent<HTMLSelectElement>) {
    setLanguage(event.target.value as typeof language);
  }

  return (
    <Select
      label={t("shell.language", shellTranslations[language as keyof typeof shellTranslations])}
      options={options}
      value={language}
      onChange={handleChange}
      aria-label={t("shell.language", shellTranslations[language as keyof typeof shellTranslations])}
    />
  );
}
