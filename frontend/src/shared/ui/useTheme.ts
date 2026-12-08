import { useSyncExternalStore } from "react";
import { applyTheme, getTheme, subscribeTheme } from "./theme";
import type { Theme } from "./theme";

/**
 * Read and change the current theme.
 *
 *   const { theme, toggleTheme } = useTheme();
 */
export function useTheme(): {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
} {
  const theme = useSyncExternalStore(subscribeTheme, getTheme, () => "light" as Theme);
  return {
    theme,
    setTheme: applyTheme,
    toggleTheme: () => applyTheme(theme === "dark" ? "light" : "dark"),
  };
}
