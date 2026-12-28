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

/** Short description of what each role can do, shown under the role badge in the sidebar (from the design). */
export const ROLE_ACCESS_NOTES: Record<Role, string> = {
  admin: "Full club administration",
  department_leader: "Your department & assigned work",
};

/** Names shown in the shell (sidebar club card, user block, avatar). */
export interface ShellProfile {
  /** Name of the logged-in user. */
  user_name: string;
  /** Name of the club (clubs.name). */
  club_name: string;
}

/**
 * Fake account for development, same defaults as the P1-01 StubContextProvider.
 * In development, add `?as=admin` to the address to see the Admin shell, or `?as=anonymous`
 * to see what happens when nobody is signed in (returns null).
 */
export function getDevAccount(): ShellAccount | null {
  const as = import.meta.env.DEV ? new URLSearchParams(window.location.search).get("as") : null;
  if (as === "anonymous") return null;
  return as === "admin"
    ? { role: "admin", club_id: "club-1", department_id: null }
    : { role: "department_leader", club_id: "club-1", department_id: "dept-1" };
}

/** Fake names for development, until real login provides them. */
export function getDevProfile(account: ShellAccount): ShellProfile {
  return {
    user_name: account.role === "admin" ? "Dev Admin" : "Dev Leader",
    club_name: "Nadeena Demo Club",
  };
}
