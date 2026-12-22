import { lazy } from "react";
import { defineRoutes } from "../../app/routes/types";

/**
 * Departments feature routes (admin only).
 *
 * Pages read and write departments through the club-scoped backend API.
 * The short `/departments` routes remain as aliases; the detail page falls back
 * to the signed-in account's club when no `:club_id` is in the URL.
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
    id: "department-detail",
    path: "/:club_id/departments/:department_id",
    title: "Department",
    roles: ["admin"],
    component: lazy(() => import("./pages/DepartmentDetailPage")),
  },
  {
    id: "departments-index",
    path: "/departments",
    title: "Departments",
    roles: ["admin"],
    component: lazy(() => import("./pages/DepartmentsPage")),
  },
  {
    id: "department-detail-short",
    path: "/departments/:department_id",
    title: "Department",
    roles: ["admin"],
    component: lazy(() => import("./pages/DepartmentDetailPage")),
  },
]);
