import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { findRoute } from "../routes/findRoute";
import type { FeatureRoute } from "../routes/types";
import type { Role } from "../session";
import { RouterContext } from "./routerContext";
import type { NavigateOptions, RouterState } from "./routerContext";

export interface RouterProviderProps {
  routes: readonly FeatureRoute[];
  /** Role of the signed-in user; undefined when nobody is signed in. */
  role?: Role;
  children: ReactNode;
}

/**
 * A very small router built on the browser History API (no library needed).
 * It exposes the current address and `navigate`. If the team later adopts
 * react-router, only the files of `app/router` have to be replaced.
 */
export function RouterProvider({ routes, role, children }: RouterProviderProps) {
  const [pathname, setPathname] = useState(() => window.location.pathname);

  // Back / forward buttons of the browser.
  useEffect(() => {
    const handlePopState = () => setPathname(window.location.pathname);
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const navigate = useCallback((to: string, options: NavigateOptions = {}) => {
    const url = new URL(to, window.location.origin);
    if (url.origin !== window.location.origin) {
      window.location.assign(to); // external address: leave the app
      return;
    }
    const target = url.pathname + url.search + url.hash;
    if (options.replace) {
      window.history.replaceState(null, "", target);
    } else {
      window.history.pushState(null, "", target);
      window.scrollTo(0, 0);
    }
    setPathname(url.pathname);
  }, []);

  const match = useMemo(() => findRoute(routes, pathname, role), [routes, pathname, role]);
  const value = useMemo<RouterState>(() => ({ pathname, match, navigate }), [pathname, match, navigate]);

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}
