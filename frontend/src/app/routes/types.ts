import type { ComponentType } from "react";
import type { NavIconName } from "../layout/icons";
import type { Role } from "../session";

/** Entry of the sidebar menu. */
export interface NavConfig {
  /** Text of the menu entry. */
  label: string;
  /** Position in the menu (smaller = higher). Default: 100. */
  order?: number;
  /** Roles that see this menu entry. Defaults to the route's `roles`. */
  roles?: readonly Role[];
  /** Icon shown before the label (see `NavIconName` in layout/icons.tsx). */
  icon?: NavIconName;
  /** Show this entry as a tab in the bottom bar of small screens (the first 3 are used). */
  mobileTab?: boolean;
  /** Shorter text for the bottom tab, for example "Home" for "Dashboard". Default: `label`. */
  shortLabel?: string;
}

/**
 * One page of the application. Each feature describes its pages in
 * `src/features/<feature>/routes.tsx` (see docs/app-shell.md); the shell
 * collects them automatically, so no central route list has to be edited.
 */
export interface FeatureRoute {
  /** Unique id, for example "members" or "event-workspace". */
  id: string;
  /**
   * Address pattern. `:name` is a parameter. The account parameters are
   * `:club_id` and `:department_id`, which the menu fills automatically.
   * Examples: "/:club_id/members", "/:club_id/events/:event_id".
   */
  path: string;
  /** The page component. A `lazy(() => import(...))` component is fine. */
  component: ComponentType;
  /** Roles that may render the page (the route guard) and the default roles for the menu entry. Default: every role. */
  roles?: readonly Role[];
  /** Add it to the sidebar menu. Leave it out for pages reached by a link or button. */
  nav?: NavConfig;
  /** Title shown in the top bar. Default: the menu label. */
  title?: string;
  /** Temporary page owned by the shell; replaced by a real route with the same id or path. */
  placeholder?: boolean;
  /** Layout of the page: "shell" (sidebar + top bar) or "bare" (full screen, no shell). Default: "shell". */
  layout?: "bare" | "shell";
}

/** Helper for `routes.tsx` files: gives you type checking and auto-completion. */
export function defineRoutes(routes: readonly FeatureRoute[]): readonly FeatureRoute[] {
  return routes;
}
