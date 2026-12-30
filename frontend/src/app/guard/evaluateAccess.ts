/**
 * Route access rules, as a pure function (no React, no browser, no imports at run time),
 * so that it can be unit-tested on its own.
 *
 * IMPORTANT: this is a convenience for the user interface (show the right page, hide
 * what is not for the user). It is NOT security. Every request must be authorized again by
 * the backend, which is the only place that can really enforce club and department isolation.
 */
import type { RouteMatch } from "../routes/findRoute";
import type { ShellAccount } from "../session";

/** Address of Person 1's sign-in screen (matches the auth feature routes at /login). */
export const DEFAULT_LOGIN_PATH = "/login";

/** Paths that are publicly accessible without signing in (Person 1's auth screens, including the password-reset link from an email and the invite join page). */
export const DEFAULT_PUBLIC_ROUTES: readonly string[] = ["/login", "/register", "/forgot-password", "/reset-password", "/join"];

/** Why access was refused. Used for tests and debugging; it is never shown to the user. */
export type ForbiddenReason = "club" | "department" | "role";

export type AccessDecision =
  | { status: "allowed" }
  | {
      status: "unauthenticated";
      /** Where the user should sign in. */
      redirectTo: string;
      /** False when the user is already in the sign-in area (avoids a redirect loop). */
      shouldRedirect: boolean;
    }
  | { status: "forbidden"; reason: ForbiddenReason }
  | { status: "not_found" };

export interface EvaluateAccessInput {
  /** The logged-in account, or null when nobody is signed in. */
  account: ShellAccount | null;
  /** The route that matches the address (from `findRoute`), or null when no page matches. */
  match: RouteMatch | null;
  /** Current address path. */
  pathname: string;
  /** Sign-in address. Default: "/login". */
  loginPath?: string;
  /** Path patterns accessible without signing in (Person 1's auth screens). Default: ["/login", "/register", "/forgot-password", "/reset-password", "/join"]. */
  publicRoutes?: readonly string[];
}

/** The sign-in area: Person 1's auth screens and anything under /auth. */
function isInAuthArea(pathname: string, loginPath: string, publicRoutes: readonly string[]): boolean {
  if (publicRoutes.includes(pathname)) return true;
  return pathname === loginPath || pathname === "/auth" || pathname.startsWith("/auth/");
}

/**
 * Decides what to do with an address, in this order:
 *  1. nobody signed in on a public route (login/register/...) → "allowed"
 *  2. nobody signed in                                         → "unauthenticated" (go to the sign-in page), even for unknown addresses
 *  3. no page for the address                                  → "not_found" (404)
 *  4. another club's address                                   → "forbidden" (403, reason "club")
 *  5. a Leader's other department                              → "forbidden" (403, reason "department")
 *  6. role not allowed for page                                → "forbidden" (403, reason "role")
 *  7. otherwise                                                → "allowed"
 *
 * Rule 4 and 5 use the route parameters `:club_id` and `:department_id`. An Admin may open any
 * department address of his own club (the backend checks that the department belongs to it).
 */
export function evaluateAccess({
  account,
  match,
  pathname,
  loginPath = DEFAULT_LOGIN_PATH,
  publicRoutes = DEFAULT_PUBLIC_ROUTES,
}: EvaluateAccessInput): AccessDecision {
  if (account === null) {
    if (match !== null && publicRoutes.includes(match.route.path)) {
      return { status: "allowed" };
    }
    return { status: "unauthenticated", redirectTo: loginPath, shouldRedirect: !isInAuthArea(pathname, loginPath, publicRoutes) };
  }

  if (match === null) return { status: "not_found" };

  const { route, params } = match;

  if (params.club_id !== undefined && params.club_id !== account.club_id) {
    return { status: "forbidden", reason: "club" };
  }

  if (
    params.department_id !== undefined &&
    account.role === "department_leader" &&
    params.department_id !== account.department_id
  ) {
    return { status: "forbidden", reason: "department" };
  }

  if (route.roles !== undefined && !route.roles.includes(account.role)) {
    return { status: "forbidden", reason: "role" };
  }

  return { status: "allowed" };
}
