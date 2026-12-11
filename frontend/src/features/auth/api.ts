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
export async function registerAccount(
  payload: RegisterPayload,
): Promise<RegisterResponse> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/auth/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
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
  return body as RegisterResponse;
}
