import { lazy } from "react";
import { defineRoutes } from "../../app/routes/types";

/**
 * Departments feature routes (admin only).
 *
 * UI-only for now: pages render dummy data and controller handlers only log.
 * The club-scoped route keeps the sidebar destination; the short `/departments`
 * routes make the detail links easy to open and share.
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
  {
    id: "departments-index",
    path: "/departments",
    title: "Departments",
    roles: ["admin"],
    component: lazy(() => import("./pages/DepartmentsPage")),
  },
  {
    id: "department-detail",
    path: "/departments/:department_id",
    title: "Department",
    roles: ["admin"],
    component: lazy(() => import("./pages/DepartmentDetailPage")),
  },
]);
