import type { AuthSession, ClubPosition, Role } from "../../app/session";

const API_URL: string = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000";

/** Body sent to POST /auth/register. */
export interface RegisterPayload {
  club_name: string;
  club_description: string | null;
  position: "president" | "vice_president" | "general_secretary";
  full_name: string;
  email: string;
  password: string;
}

/** Result of POST /auth/register. */
export interface RegisterResponse {
  user_id: string;
  club_id: string;
  account_id: string;
  roster_member_id: string;
  role: "admin";
  position: RegisterPayload["position"];
  email: string;
  full_name: string;
}

/** Body sent to POST /auth/login. */
export interface LoginPayload {
  email: string;
  password: string;
}

/** Result of POST /auth/login. */
export interface LoginResponse {
  user_id: string;
  account_id: string;
  club_id: string;
  role: Role;
  position: ClubPosition;
  department_id: string | null;
  full_name: string;
  email: string;
  session: AuthSession;
}

/** Body sent to POST /auth/forgot-password. */
export interface ForgotPasswordPayload {
  email: string;
}

/** Result of POST /auth/forgot-password. */
export interface ForgotPasswordResponse {
  message: string;
}

/** Body sent to POST /auth/reset-password. */
export interface ResetPasswordPayload {
  access_token: string;
  password: string;
}

/** Result of POST /auth/reset-password. */
export interface ResetPasswordResponse {
  message: string;
}

/** Result of GET /auth/invites/preview/{token}. */
export interface InvitePreviewResponse {
  club_name: string;
  target_role: Role;
  target_position: ClubPosition;
  department_name: string | null;
  expires_at: string;
  status: "active" | "used" | "expired";
}

/** Body sent to POST /auth/invites/redeem. */
export interface RedeemInvitePayload {
  invite_token: string;
  full_name: string;
  email: string;
  password: string;
}

/** Result of POST /auth/invites/redeem (no session tokens, like register). */
export interface RedeemInviteResponse {
  user_id: string;
  club_id: string;
  account_id: string;
  roster_member_id: string;
  role: Role;
  position: ClubPosition;
  email: string;
  full_name: string;
}

/** Error returned by the auth API, with the HTTP status kept for form mapping. */
export class AuthApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "AuthApiError";
    this.status = status;
  }
}

/** FastAPI sends { detail: "text" } or { detail: [ { msg: "..." } ] }. */
function readError(body: unknown): string {
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item: unknown) => {
        const message = (item as { msg?: unknown } | null)?.msg;
        return typeof message === "string" ? message : "Invalid value";
      })
      .join(". ");
  }
  return "Something went wrong. Try again.";
}

/** Send a request and decode the JSON body, keeping the HTTP status on failure. */
async function requestJson<T>(path: string, init: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new AuthApiError(
      0,
      "Cannot reach the server. Check your connection.",
    );
  }

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new AuthApiError(response.status, readError(body));
  }
  return body as T;
}

/** Send a JSON body and keep the HTTP status on failure. */
function postJson<T>(path: string, payload: unknown): Promise<T> {
  return requestJson<T>(path, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/** Fetch a JSON resource and keep the HTTP status on failure. */
function getJson<T>(path: string): Promise<T> {
  return requestJson<T>(path, { method: "GET" });
}

/**
 * Create a club and its first Admin account.
 *
 * Example:
 * ```
 *   await registerAccount({
 *     club_name: "Atlas University Club",
 *     club_description: null,
 *     position: "president",
 *     full_name: "Ines Berrada",
 *     email: "ines@university.edu",
 *     password: "StrongPass1!",
 *   });
 * ```
 */
export function registerAccount(
  payload: RegisterPayload,
): Promise<RegisterResponse> {
  return postJson<RegisterResponse>("/auth/register", payload);
}

/**
 * Sign in an existing manager and return the club account plus session tokens.
 *
 * Example:
 * ```
 *   const result = await loginAccount({
 *     email: "ines@university.edu",
 *     password: "StrongPass1!",
 *   });
 * ```
 */
export function loginAccount(payload: LoginPayload): Promise<LoginResponse> {
  return postJson<LoginResponse>("/auth/login", payload);
}

/**
 * Ask the backend to email a password recovery link for an address.
 *
 * The response is generic, so the UI must not reveal whether the email exists.
 *
 * Example:
 * ```
 *   await forgotPassword({ email: "ines@university.edu" });
 * ```
 */
export function forgotPassword(
  payload: ForgotPasswordPayload,
): Promise<ForgotPasswordResponse> {
  return postJson<ForgotPasswordResponse>("/auth/forgot-password", payload);
}

/**
 * Set a new password using the access token from the Supabase recovery link.
 *
 * Example:
 * ```
 *   await resetPassword({
 *     access_token: "eyJhbGciOi...",
 *     password: "NewStrongPass1!",
 *   });
 * ```
 */
export function resetPassword(
  payload: ResetPasswordPayload,
): Promise<ResetPasswordResponse> {
  return postJson<ResetPasswordResponse>("/auth/reset-password", payload);
}

/**
 * Preview an invite for the join landing page (never consumes it).
 *
 * Expired and used invites still return 200 with their derived status;
 * an unknown token throws AuthApiError with status 404.
 *
 * Example:
 * ```
 *   const preview = await previewInvite("paste-the-token-from-the-link");
 * ```
 */
export function previewInvite(inviteToken: string): Promise<InvitePreviewResponse> {
  return getJson<InvitePreviewResponse>(
    `/auth/invites/preview/${encodeURIComponent(inviteToken)}`,
  );
}

/**
 * Redeem an invite: create the account if needed and join the club.
 *
 * Example:
 * ```
 *   await redeemInvite({
 *     invite_token: "paste-the-token-from-the-link",
 *     full_name: "Omar Haddad",
 *     email: "omar@university.edu",
 *     password: "StrongPass1!",
 *   });
 * ```
 */
export function redeemInvite(
  payload: RedeemInvitePayload,
): Promise<RedeemInviteResponse> {
  return postJson<RedeemInviteResponse>("/auth/invites/redeem", payload);
}
