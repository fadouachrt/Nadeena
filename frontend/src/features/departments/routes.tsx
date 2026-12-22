import { lazy } from "react";
import { defineRoutes } from "../../app/routes/types";

/**
 * Departments feature routes.
 *
 * Admins get a sidebar "Departments" entry to the full list and manage
 * departments. Department Leaders get the same entry pointing directly to their
 * own department detail page (view-only); opening `/<club_id>/departments`
 * also redirects them there.
 * The short `/departments` routes remain as aliases; the detail page falls back
 * to the signed-in account's club when no `:club_id` is in the URL.
 */
const ROLES = ["admin", "department_leader"] as const;

export default defineRoutes([
  {
    id: "departments",
    path: "/:club_id/departments",
    title: "Departments",
    roles: ROLES,
    nav: { label: "Departments", order: 25, roles: ["admin"] },
    component: lazy(() => import("./pages/DepartmentsPage")),
  },
  {
    id: "department-detail",
    path: "/:club_id/departments/:department_id",
    title: "Department",
    roles: ROLES,
    // buildNav fills :department_id from the leader's account.
    nav: { label: "Departments", order: 25, roles: ["department_leader"] },
    component: lazy(() => import("./pages/DepartmentDetailPage")),
  },
  {
    id: "departments-index",
    path: "/departments",
    title: "Departments",
    roles: ROLES,
    component: lazy(() => import("./pages/DepartmentsPage")),
  },
  {
    id: "department-detail-short",
    path: "/departments/:department_id",
    title: "Department",
    roles: ROLES,
    component: lazy(() => import("./pages/DepartmentDetailPage")),
  },
]);
