import { lazy } from "react";
import { defineRoutes } from "../../app/routes/types";

/**
 * Dashboard routes (P3-06).
 *
 * Replaces the placeholder routes in app/placeholders/placeholderRoutes.ts
 * (same ids and paths): dashboard-admin and dashboard-leader.
 *
 * - Admin dashboard: /:club_id/dashboard  (roles: ["admin"])
 * - Leader dashboard: /:club_id/:department_id/dashboard  (roles: ["department_leader"])
 *
 * Route parameter names (:club_id, :department_id) match the shell convention
 * used by buildNav() and findRoute().
 *
 * Access control: P3-04 RouteGuard in AppShell protects these routes via
 * evaluateAccess(). The `roles` field on each route additionally restricts
 * which role sees the menu entry.
 */
export default defineRoutes([
  {
    id: "dashboard-admin",
    path: "/:club_id/dashboard",
    roles: ["admin"],
    nav: { label: "Dashboard", shortLabel: "Home", order: 10, icon: "dashboard", mobileTab: true },
    title: "Club dashboard",
    component: lazy(() => import("./AdminDashboard")),
  },
  {
    id: "dashboard-leader",
    path: "/:club_id/:department_id/dashboard",
    roles: ["department_leader"],
    nav: { label: "Dashboard", shortLabel: "Home", order: 10, icon: "dashboard", mobileTab: true },
    title: "Department dashboard",
    component: lazy(() => import("./LeaderDashboard")),
  },
]);
