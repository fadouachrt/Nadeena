import { useId, useState } from "react";
import type { FormEvent } from "react";
import { Button, Field, Input } from "../../../shared/ui";
import { getFieldIds } from "../../../shared/ui/fieldIds";
import { AuthBanner } from "../components/AuthBanner";

/** Values of the login form. The controller owns the real values later. */
export interface LoginFormValues {
  email: string;
  password: string;
  rememberMe: boolean;
}

/** Names of the login fields, used for validation errors and the change handler. */
export type LoginField = keyof LoginFormValues;

/**
 * Props of the login page.
 *
 * The view only displays values and calls handlers. Validation, the API call
 * and the redirect live in the controller.
 */
export interface LoginViewProps {
  /** Current values of every field. */
  values: LoginFormValues;
  /** Validation messages per field. */
  errors?: Partial<Record<LoginField, string>>;
  /** Error from the server that applies to the whole form. */
  formError?: string;
  /** True while the sign-in request is running. */
  isSubmitting?: boolean;
  /** Called when the user edits a field. */
  onFieldChange: <K extends LoginField>(field: K, value: LoginFormValues[K]) => void;
  /** Called when the form is submitted. */
  onSubmit: () => void;
  /** Called by the "Create an account" link. */
  onCreateAccount?: () => void;
  /** Called by the "Forgot password?" link. */
  onForgotPassword?: () => void;
}

/** Eye icon for the password visibility button. */
function EyeIcon({ hidden }: { hidden: boolean }) {
  return (
    <svg
      className="h-5 w-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {hidden ? (
        <>
          <path d="M3 3l18 18" />
          <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
          <path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c5 0 9 4.5 9 7a11.8 11.8 0 0 1-2.2 3.2" />
          <path d="M6.2 6.2A12.4 12.4 0 0 0 3 12c0 2.5 4 7 9 7a10.7 10.7 0 0 0 4.1-.8" />
        </>
      ) : (
        <>
          <path d="M3 12s3.5-7 9-7 9 7 9 7-3.5 7-9 7-9-7-9-7Z" />
          <circle cx="12" cy="12" r="2.5" />
        </>
      )}
    </svg>
  );
}

/**
 * Login screen (P1-03).
 *
 * It reuses the same `AuthBanner` as the registration page and the shared UI
 * kit for the fields. It is visual only: the controller handles the sign-in.
 */
export function LoginView({
  values,
  errors = {},
  formError = "",
  isSubmitting = false,
  onFieldChange,
  onSubmit,
  onCreateAccount,
  onForgotPassword,
}: LoginViewProps) {
  const passwordId = useId();
  const { hintId: passwordHintId, errorId: passwordErrorId } = getFieldIds(passwordId);
  const [showPassword, setShowPassword] = useState(false);

  /** Stop the browser from reloading the page, then let the controller work. */
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <div className="grid min-h-screen bg-ui-bg text-ui-text lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      <AuthBanner />

      {/* ---------- Form ---------- */}
      <section className="flex min-h-screen flex-col justify-center px-5 py-12 sm:px-10 lg:px-14 xl:px-20">
        <div className="mx-auto w-full max-w-xl">
          {/* Small brand for phones and tablets, where the banner is hidden. */}
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="grid h-10 w-10 place-items-center rounded-ui-md bg-ui-primary text-lg font-bold text-ui-primary-contrast">
              N
            </span>
            <span className="text-lg font-semibold tracking-tight">Nadeena</span>
          </div>

          <header>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-ui-primary">
              Welcome back
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Sign in</h2>
            <p className="mt-3 text-sm leading-relaxed text-ui-text-muted">
              Sign in to your club workspace and pick up where you left off.
            </p>
          </header>

          <form
            noValidate
            onSubmit={handleSubmit}
            className="mt-10 space-y-6 rounded-ui-lg border border-ui-border bg-ui-surface p-6 shadow-ui-sm sm:p-8 lg:p-10"
          >
            <Input
              label="Email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@university.edu"
              hint="Use the email linked to your club account."
              value={values.email}
              error={errors.email}
              onChange={(event) => onFieldChange("email", event.target.value)}
            />

            <Field
              id={passwordId}
              label="Password"
              required
              hint="Enter the password you use for Nadeena."
              error={errors.password}
            >
              <div className="relative">
                <input
                  id={passwordId}
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="ui-input pr-12"
                  value={values.password}
                  aria-invalid={Boolean(errors.password) || undefined}
                  aria-describedby={errors.password ? passwordErrorId : passwordHintId}
                  onChange={(event) => onFieldChange("password", event.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-ui-sm text-ui-text-muted hover:bg-ui-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
                >
                  <EyeIcon hidden={showPassword} />
                </button>
              </div>
            </Field>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-sm text-ui-text-muted">
                <input
                  type="checkbox"
                  className="h-4 w-4 flex-none accent-ui-primary"
                  checked={values.rememberMe}
                  onChange={(event) => onFieldChange("rememberMe", event.target.checked)}
                />
                Remember me
              </label>

              <button
                type="button"
                onClick={() => onForgotPassword?.()}
                className="text-sm font-semibold text-ui-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
              >
                Forgot password?
              </button>
            </div>

            {formError && (
              <p
                role="alert"
                className="rounded-ui-md bg-ui-tone-danger-bg px-4 py-3 text-sm leading-relaxed text-ui-tone-danger-fg"
              >
                {formError}
              </p>
            )}

            <Button type="submit" size="lg" loading={isSubmitting} className="w-full">
              Sign in
            </Button>

            <p className="rounded-ui-md bg-ui-surface-2 px-4 py-3 text-xs leading-relaxed text-ui-text-muted">
              Your club role determines what you can access. Roles are assigned when the account is
              created or invited, never selected at sign-in.
            </p>
          </form>

          <p className="mt-8 text-center text-sm text-ui-text-muted">
            New to Nadeena?{" "}
            <button
              type="button"
              onClick={() => onCreateAccount?.()}
              className="font-semibold text-ui-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
            >
              Create an account
            </button>
          </p>

          <p className="mt-4 text-center text-xs text-ui-text-muted">
            Need help? Contact support.
          </p>
        </div>
      </section>
    </div>
  );
}

export default LoginView;
