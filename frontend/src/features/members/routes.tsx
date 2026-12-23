import { lazy } from "react";
import { defineRoutes } from "../../app/routes/types";

/**
 * Members feature routes.
 *
 * Both roles can open the page and see the sidebar entry: admins manage the
 * directory, and department leaders use the same screen. The route id and
 * path match the shell placeholder, so it replaces it automatically.
 */
const ROLES = ["admin", "department_leader"] as const;

export default defineRoutes([
  {
    id: "members",
    path: "/:club_id/members",
    title: "Members",
    roles: ROLES,
    nav: { label: "Members", order: 20, roles: ROLES },
    component: lazy(() => import("./pages/MembersPage")),
  },
]);
