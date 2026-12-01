import { defineRoutes } from "../routes/types";
import { createPlaceholderPage } from "./PlaceholderPage";

/**
 * Temporary pages for the sections named in the functional specification
 * (Dashboard, Members, Events, club Settings), so the role-aware menu can be
 * seen before those features exist. A real route with the same `id` or `path`
 * replaces its placeholder automatically.
 */
export const placeholderRoutes = defineRoutes([
  {
    id: "dashboard-admin",
    path: "/:club_id/dashboard",
    roles: ["admin"],
    nav: { label: "Dashboard", order: 10 },
    component: createPlaceholderPage("Dashboard", "the Admin dashboard"),
    placeholder: true,
  },
  {
    id: "dashboard-leader",
    path: "/:club_id/:department_id/dashboard",
    roles: ["department_leader"],
    nav: { label: "Dashboard", order: 10 },
    component: createPlaceholderPage("Dashboard", "the Department Leader dashboard"),
    placeholder: true,
  },
  {
    id: "members",
    path: "/:club_id/members",
    nav: { label: "Members", order: 20 },
    component: createPlaceholderPage("Members", "the members directory"),
    placeholder: true,
  },
  {
    id: "events",
    path: "/:club_id/events",
    nav: { label: "Events", order: 30 },
    component: createPlaceholderPage("Events", "the events list"),
    placeholder: true,
  },
  {
    id: "club-settings",
    path: "/:club_id/settings",
    roles: ["admin"],
    nav: { label: "Settings", order: 90 },
    component: createPlaceholderPage("Settings", "the club settings"),
    placeholder: true,
  },
]);
