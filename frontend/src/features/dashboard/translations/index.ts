/** Dashboard translations. Feature-owned (P3-06). */

import { dashboardEn } from "./en";
import { dashboardFr } from "./fr";
import { dashboardAr } from "./ar";

export { dashboardEn, dashboardFr, dashboardAr };

export type DashboardTranslations = {
  [K in keyof typeof dashboardEn]: string;
};

export const dashboardTranslations: Record<string, DashboardTranslations> = {
  en: dashboardEn,
  fr: dashboardFr,
  ar: dashboardAr,
};

export function getDashboardTranslations(language: string): DashboardTranslations {
  return dashboardTranslations[language as keyof typeof dashboardTranslations] ?? dashboardEn;
}
