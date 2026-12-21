import { lazy } from "react";
import { defineRoutes } from "../../app/routes/types";

/**
 * Events feature routes (P2-03, P2-04, P2-05, P2-07).
 * Uses `:club_id` and `:event_id` matching src/app/router/matchPath.ts.
 * Fixed paths (suggest, review) are listed before `:event_id`.
 */
export default defineRoutes([
  {
    id: "events",
    path: "/:club_id/events",
    title: "Events",
    nav: { label: "Events", order: 30 },
    component: lazy(() => import("./EventsListPage")),
  },
  {
    id: "events-suggest",
    path: "/:club_id/events/suggest",
    title: "Suggest an event",
    roles: ["department_leader"],
    nav: { label: "Suggest event", order: 31 },
    component: lazy(() => import("./SuggestEventPage")),
  },
  {
    id: "events-review",
    path: "/:club_id/events/review",
    title: "Suggested events",
    roles: ["admin"],
    nav: { label: "Review events", order: 32 },
    component: lazy(() => import("./ReviewEventsPage")),
  },
  {
    id: "event-workspace",
    path: "/:club_id/events/:event_id",
    title: "Event workspace",
    component: lazy(() => import("./EventWorkspacePage")),
  },
]);