import type { FeatureRoute } from "./types";

/**
 * Combines shell placeholders and feature routes into the final list.
 *
 * - A placeholder is dropped when a real route has the same `id` or the same `path`.
 * - Two real routes with the same `id` are a mistake: it throws an error that names them.
 */
export function resolveRoutes(routes: readonly FeatureRoute[]): FeatureRoute[] {
  const real = routes.filter((route) => !route.placeholder);

  const seenIds = new Set<string>();
  for (const route of real) {
    if (seenIds.has(route.id)) {
      throw new Error(`Duplicate route id "${route.id}". Route ids must be unique across features.`);
    }
    seenIds.add(route.id);
  }

  const realPaths = new Set(real.map((route) => route.path));
  const keptPlaceholders = routes.filter(
    (route) => route.placeholder && !seenIds.has(route.id) && !realPaths.has(route.path),
  );

  return [...keptPlaceholders, ...real];
}
