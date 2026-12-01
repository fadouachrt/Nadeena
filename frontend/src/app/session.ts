/**
 * What the app shell needs to know about the logged-in user.
 *
 * It is a subset of `AccountContext` from the P1-01 account-context work
 * (src/auth/accountContext.ts), so an `AccountContext` can be passed as is.
 * Until real login exists (P1-02/P1-03), App.tsx passes a development stub.
 */

/** Mirrors the `account_role` enum of the database. */
export type Role = "admin" | "department_leader";

export interface ShellAccount {
  role: Role;
  /** Club of the account. */
  club_id: string;
  /** Department of a Department Leader; null for an Admin. */
  department_id: string | null;
}

/** Default English labels of the roles (pages can translate them later). */
export const ROLE_LABELS: Record<Role, string> = {
  admin: "Admin",
  department_leader: "Department leader",
};

/**
 * Fake account for development, same defaults as the P1-01 StubContextProvider.
 * In development, add `?as=admin` to the address to see the Admin shell.
 */
export function getDevAccount(): ShellAccount {
  const asAdmin = import.meta.env.DEV && new URLSearchParams(window.location.search).get("as") === "admin";
  return asAdmin
    ? { role: "admin", club_id: "club-1", department_id: null }
    : { role: "department_leader", club_id: "club-1", department_id: "dept-1" };
}
