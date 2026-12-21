import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { AuthSession, SessionUser, StoredAuth } from "../../app/session";
import {
  clearStoredAuth,
  loadStoredAuth,
  saveStoredAuth,
} from "../../app/session";
import type { LoginResponse } from "./api";

/** Everything pages need to read or change the signed-in session. */
export interface AuthContextValue {
  /** The signed-in user, or null on public pages. */
  user: SessionUser | null;
  /** The Supabase session tokens, or null when signed out. */
  session: AuthSession | null;
  /** True when a user is stored in this provider. */
  isAuthenticated: boolean;
  /** Store the result of POST /auth/login. */
  signIn: (response: LoginResponse, remember: boolean) => void;
  /** Clear the session and return the app to the signed-out state. */
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export interface AuthProviderProps {
  children: ReactNode;
}

/**
 * Keeps the login session above the app shell.
 *
 * It restores a saved session on first render, stores new sessions for the
 * current tab or persistently ("remember me"), and clears them on sign out.
 */
export function AuthProvider({ children }: AuthProviderProps) {
  const [auth, setAuth] = useState<StoredAuth | null>(() => loadStoredAuth());

  const signIn = useCallback((response: LoginResponse, remember: boolean) => {
    const { session, ...user } = response;
    const next: StoredAuth = { user, session };
    saveStoredAuth(next, remember);
    setAuth(next);
  }, []);

  const signOut = useCallback(() => {
    clearStoredAuth();
    setAuth(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: auth?.user ?? null,
      session: auth?.session ?? null,
      isAuthenticated: auth !== null,
      signIn,
      signOut,
    }),
    [auth, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** Read the session from any component below `<AuthProvider>`. */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth() must be used inside <AuthProvider>.");
  }
  return context;
}
