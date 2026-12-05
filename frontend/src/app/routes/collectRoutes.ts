import { resolveRoutes } from "./resolveRoutes";
import { placeholderRoutes } from "../placeholders/placeholderRoutes";
import type { FeatureRoute } from "./types";

/**
 * Finds every `src/features/<feature>/routes.ts(x)` file at build time.
 * A feature only has to create its own `routes.tsx` file: nothing here needs editing.
 */
const featureModules = import.meta.glob<{ default?: readonly FeatureRoute[] }>(
  "../../features/*/routes.{ts,tsx}",
  { eager: true },
);

export function collectFeatureRoutes(): FeatureRoute[] {
  return Object.entries(featureModules)
    .sort(([a], [b]) => a.localeCompare(b))
    .flatMap(([file, module]) => {
      if (!Array.isArray(module.default)) {
        throw new Error(`${file} must "export default defineRoutes([...])".`);
      }
      return module.default as FeatureRoute[];
    });
}

/** The final list used by the app: placeholders replaced by the real feature routes. */
export function collectRoutes(): FeatureRoute[] {
  return resolveRoutes([...placeholderRoutes, ...collectFeatureRoutes()]);
}
