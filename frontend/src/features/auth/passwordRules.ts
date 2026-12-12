/**
 * Password rules shared by the registration and reset-password screens.
 *
 * The backend enforces the same checklist, but the client checks it first so an
 * invalid form never sends a request.
 */

/** Shortest password Supabase accepts on this project. */
export const PASSWORD_MIN_LENGTH = 8;

/** Longest password Supabase accepts (bcrypt limit). */
export const PASSWORD_MAX_LENGTH = 72;

/**
 * Return the first password problem, or `null` when the password is valid.
 *
 * Example:
 * ```
 *   validatePassword("StrongPass1!"); // null
 *   validatePassword("weakpass");     // "Password must contain an uppercase letter."
 * ```
 */
export function validatePassword(password: string): string | null {
  if (!password) return "Create a password.";
  if (password.length < PASSWORD_MIN_LENGTH) {
    return "Password must be at least 8 characters.";
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return "Password must be 72 characters or fewer.";
  }
  if (!/[A-Z]/.test(password)) {
    return "Password must contain an uppercase letter.";
  }
  if (!/\d/.test(password)) {
    return "Password must contain a number.";
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return "Password must contain a symbol.";
  }
  return null;
}
