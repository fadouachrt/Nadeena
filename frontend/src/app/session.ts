/**
 * Session and account information shared by the app shell and features.
 *
 * `ShellAccount` is the small subset needed by the shell. `SessionUser` is the
 * full account returned by `POST /auth/login` and is stored with the Supabase
 * tokens so a reload can restore the signed-in user. `ShellProfile` holds the
 * display names the shell shows (user name, club name).
 *
 * `ShellProfile` is a small subset of `AccountContext` from the P1-01
 * account-context work (src/auth/accountContext.ts).
 */

/** Mirrors the `account_role` enum of the database. */
export type Role = "admin" | "department_leader";

/** Every position stored in `accounts.position` for a logged-in manager. */
export type ClubPosition =
  | "president"
  | "vice_president"
  | "general_secretary"
  | "department_leader"
  | "co_manager";

export interface ShellAccount {
  role: Role;
  /** Club of the account. */
  club_id: string;
  /** Department of a Department Leader; null for an Admin. */
  department_id: string | null;
}

/** Account details returned by the backend after a successful login. */
export interface SessionUser extends ShellAccount {
  user_id: string;
  account_id: string;
  position: ClubPosition;
  full_name: string;
  email: string;
}

/** Supabase tokens the browser keeps to stay signed in. */
export interface AuthSession {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  expires_at: number | null;
}

/** What is written to local or session storage. */
export interface StoredAuth {
  user: SessionUser;
  session: AuthSession;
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
  /**
   * Name of the club (clubs.name). Optional: the login response does not carry
   * it yet, so the club card stays hidden until the backend provides it.
   */
  club_name?: string;
}

const AUTH_STORAGE_KEY = "nadeena.auth";

/** True when the access token has already expired. */
function isSessionExpired(session: AuthSession): boolean {
  if (!session.expires_at) return false;
  return Date.now() / 1000 >= session.expires_at;
}

/** Read and validate one storage area. */
function readFromStorage(storage: Storage): StoredAuth | null {
  try {
    const raw = storage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<StoredAuth> | null;
    const session = parsed?.session;
    if (!parsed?.user || !session?.access_token) {
      storage.removeItem(AUTH_STORAGE_KEY);
      return null;
    }

    if (isSessionExpired(session)) {
      clearStoredAuth();
      return null;
    }

    return { user: parsed.user, session };
  } catch {
    try {
      storage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // Ignore storage access errors while reading the session.
    }
    return null;
  }
}

/** Load the session from the tab store first, then the persistent store. */
export function loadStoredAuth(): StoredAuth | null {
  return readFromStorage(window.sessionStorage) ?? readFromStorage(window.localStorage);
}

/** Save the session in local storage for "remember me", otherwise per tab. */
export function saveStoredAuth(auth: StoredAuth, remember: boolean): void {
  clearStoredAuth();

  const storage = remember ? window.localStorage : window.sessionStorage;
  try {
    storage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth));
  } catch {
    // Storage can be unavailable (private mode/quota); the in-memory session still works.
  }
}

/** Remove the session from both stores. */
export function clearStoredAuth(): void {
  try {
    window.localStorage.removeItem(AUTH_STORAGE_KEY);
    window.sessionStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // Ignore storage access errors while signing out.
  }
}

/** The page a signed-in account lands on: its dashboard, or the first usable page. */
export function getHomePath(account: ShellAccount): string {
  const clubId = encodeURIComponent(account.club_id);

  if (account.role === "admin") return `/${clubId}/dashboard`;
  if (account.department_id) {
    return `/${clubId}/${encodeURIComponent(account.department_id)}/dashboard`;
  }
  return `/${clubId}/members`;
}

/**
 * Fake account for development, same defaults as the P1-01 StubContextProvider.
 * Events pages still use it until their own login wiring is done.
 */
export function getDevAccount(): ShellAccount {
  const asAdmin = import.meta.env.DEV && new URLSearchParams(window.location.search).get("as") === "admin";
  return asAdmin
    ? { role: "admin", club_id: "club-1", department_id: null }
    : { role: "department_leader", club_id: "club-1", department_id: "dept-1" };
}

/** Fake names for development, for example in tests or storybooks without a session. */
export function getDevProfile(account: ShellAccount): ShellProfile {
  return {
    user_name: account.role === "admin" ? "Dev Admin" : "Dev Leader",
    club_name: "Nadeena Demo Club",
  };
}
