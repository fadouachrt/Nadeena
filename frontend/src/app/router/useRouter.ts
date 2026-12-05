import { useContext } from "react";
import { RouterContext } from "./routerContext";
import type { RouterState } from "./routerContext";
import type { Params } from "./matchPath";

/** Current router state: `{ pathname, match, navigate }`. */
export function useRouter(): RouterState {
  const router = useContext(RouterContext);
  if (!router) throw new Error("Router hooks must be used inside the app shell (<RouterProvider>).");
  return router;
}

/** `navigate("/club-1/members")` changes the page without reloading. */
export function useNavigate(): RouterState["navigate"] {
  return useRouter().navigate;
}

/** Parameters of the current address, for example `{ club_id, event_id }`. */
export function useParams(): Params {
  return useRouter().match?.params ?? {};
}
