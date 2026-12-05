import { lazy } from "react";
import { defineRoutes } from "../../app/routes/types";

/**
 * Events feature routes (P2-03, P2-04, P2-05).
 * ASSUMPTION: ":clubId" is how this router writes a URL parameter.
 * Check src/app/router/matchPath.ts and fix the paths if it uses another syntax.
 */
export default defineRoutes([
  {
    id: "events",
    path: "/:clubId/events",
    title: "Events",
    component: lazy(() => import("./EventsListPage")),
  },
  {
    id: "events-suggest",
    path: "/:clubId/events/suggest",
    title: "Suggest an event",
    component: lazy(() => import("./SuggestEventPage")),
  },
  {
    id: "events-review",
    path: "/:clubId/events/review",
    title: "Suggested events",
    component: lazy(() => import("./ReviewEventsPage")),
  },
]);