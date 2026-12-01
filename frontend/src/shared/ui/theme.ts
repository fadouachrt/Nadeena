/**
 * Light / dark theme helpers.
 *
 * The theme is the `data-theme` attribute on <html>; the CSS tokens in
 * styles/tokens.css react to it. The choice is remembered in localStorage
 * so it survives a page reload.
 *
 * Note: the database also has users.theme. Saving the theme on the account is
 * the job of the Settings feature, which can call `applyTheme(user.theme)`.
 */

export type Theme = "light" | "dark";

const STORAGE_KEY = "nadeena.theme";
const CHANGE_EVENT = "nadeena:theme-change";

function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark";
}

/** Theme saved by the user, or null if none was saved yet. */
export function getStoredTheme(): Theme | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return isTheme(value) ? value : null;
  } catch {
    return null; // storage can be blocked (private mode, ...)
  }
}

/** Theme preferred by the operating system. */
export function getSystemTheme(): Theme {
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** Theme currently applied to the page. */
export function getTheme(): Theme {
  const value = document.documentElement.dataset.theme;
  return isTheme(value) ? value : "light";
}

/** Apply a theme to the page and remember it. */
export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  try {
    window.localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // ignore: the theme still applies for this visit
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Call once before the first render: applies the saved or system theme. */
export function initTheme(): Theme {
  const theme = getStoredTheme() ?? getSystemTheme();
  document.documentElement.dataset.theme = theme;
  return theme;
}

/** Lets React components re-render when the theme changes (see useTheme). */
export function subscribeTheme(callback: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, callback);
  return () => window.removeEventListener(CHANGE_EVENT, callback);
}
