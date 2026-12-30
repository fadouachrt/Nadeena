import { lazy } from "react";
import { defineRoutes } from "../../app/routes/types";

/**
 * Authentication screens (P1-03).
 *
 * "/register" is public and uses the "bare" layout, so it fills the screen
 * without the sidebar and top bar. It has no `nav`, so it does not appear in
 * the menu. Its controller lives in `controllers/useRegisterController.ts`.
 */
export default defineRoutes([
  {
    id: "login",
    path: "/login",
    title: "Sign in",
    layout: "bare",
    component: lazy(() => import("./pages/LoginPage")),
  },
  {
    id: "register",
    path: "/register",
    title: "Create account",
    layout: "bare",
    component: lazy(() => import("./pages/RegisterPage")),
  },
  {
    id: "forgot-password",
    path: "/forgot-password",
    title: "Password recovery",
    layout: "bare",
    component: lazy(() => import("./pages/PasswordRecoveryPage")),
  },
  {
    id: "reset-password",
    path: "/reset-password",
    title: "Reset password",
    layout: "bare",
    component: lazy(() => import("./pages/ResetPasswordPage")),
  },
  {
    id: "join-club",
    path: "/join",
    title: "Join club",
    layout: "bare",
    component: lazy(() => import("./pages/JoinClubPage")),
  },
]);
