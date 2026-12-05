import { lazy } from "react";
import { defineRoutes } from "../../app/routes/types";

/**
 * Events feature routes (P2-03, P2-04, P2-05, P2-07).
 * ASSUMPTION: ":clubId" and ":eventId" are how this router writes URL parameters.
 * Check src/app/router/matchPath.ts and fix the paths if it uses another syntax.
 * The fixed paths (suggest, review) are listed before the ":eventId" one on purpose.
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
  {
    id: "event-workspace",
    path: "/:clubId/events/:eventId",
    title: "Event workspace",
    component: lazy(() => import("./EventWorkspacePage")),
  },
]);