import { matchPath, patternSpecificity } from "../router/matchPath";
import type { Params } from "../router/matchPath";
import type { Role } from "../session";
import type { FeatureRoute } from "./types";

export interface RouteMatch {
  route: FeatureRoute;
  params: Params;
}

/**
 * Finds the route for an address. When several patterns match, the most
 * specific one wins ("/:club_id/settings" beats "/:club_id/:page"); when two
 * routes have the same pattern, the one visible to `role` wins.
 *
 * This only chooses a page. Blocking access (403/404 for another club or
 * department) is the route guard of a later task (P3-04).
 */
export function findRoute(routes: readonly FeatureRoute[], pathname: string, role?: Role): RouteMatch | null {
  let best: (RouteMatch & { score: number }) | null = null;

  for (const route of routes) {
    const params = matchPath(route.path, pathname);
    if (!params) continue;
    const allowed = !route.roles || (role !== undefined && route.roles.includes(role));
    const score = patternSpecificity(route.path) * 2 + (allowed ? 1 : 0);
    if (!best || score > best.score) best = { route, params, score };
  }

  return best ? { route: best.route, params: best.params } : null;
}
