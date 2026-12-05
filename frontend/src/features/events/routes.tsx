import { lazy } from "react";
import { defineRoutes } from "../../app/routes/types";

/**
 * Events feature routes (P2-05).
 * ASSUMPTION: ":clubId" is how this router writes a URL parameter.
 * Check src/app/router/matchPath.ts and fix the path if it uses another syntax.
 */
export default defineRoutes([
  {
    id: "events",
    path: "/:clubId/events",
    title: "Events",
    component: lazy(() => import("./EventsListPage")),
  },
]);