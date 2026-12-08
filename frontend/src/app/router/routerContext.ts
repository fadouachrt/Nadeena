import { createContext } from "react";
import type { RouteMatch } from "../routes/findRoute";

export interface NavigateOptions {
  /** Replace the current history entry instead of adding a new one. */
  replace?: boolean;
}

export interface RouterState {
  /** Current address path, for example "/club-1/members". */
  pathname: string;
  /** The route that matches the address, or null. */
  match: RouteMatch | null;
  navigate: (to: string, options?: NavigateOptions) => void;
}

export const RouterContext = createContext<RouterState | null>(null);
