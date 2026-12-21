import { lazy } from "react";
import { defineRoutes } from "../../app/routes/types";

/**
 * Departments feature routes (admin only).
 *
 * UI-only for now: the page renders dummy data and controller handlers only log.
 */
export default defineRoutes([
  {
    id: "departments",
    path: "/:club_id/departments",
    title: "Departments",
    roles: ["admin"],
    nav: { label: "Departments", order: 25 },
    component: lazy(() => import("./pages/DepartmentsPage")),
  },
]);
