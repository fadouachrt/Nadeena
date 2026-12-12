import type { FormEvent } from "react";
import { Button, Input } from "../../../shared/ui";
import { AuthBanner } from "../components/AuthBanner";

/** Values of the password recovery form. */
export interface PasswordRecoveryFormValues {
  email: string;
}

/** Names of the fields, used for validation errors and the change handler. */
export type PasswordRecoveryField = keyof PasswordRecoveryFormValues;

/** "form" asks for the email; "sent" shows the confirmation. */
export type PasswordRecoveryStatus = "form" | "sent";

/**
 * Props of the password recovery page.
 *
 * The view only displays values and calls handlers. The reset request and the
 * countdown state live in the controller.
 */
export interface PasswordRecoveryViewProps {
  /** Current field values. */
  values: PasswordRecoveryFormValues;
  /** Validation messages per field. */
  errors?: Partial<Record<PasswordRecoveryField, string>>;
  /** Error from the server that applies to the whole form. */
  formError?: string;
  /** True while the reset request is running. */
  isSubmitting?: boolean;
  /** Which part of the page is shown. */
  status: PasswordRecoveryStatus;
  /** Seconds left before the link can be resent. */
  secondsLeft?: number;
  /** Called when the user edits a field. */
  onFieldChange: (field: PasswordRecoveryField, value: string) => void;
  /** Called when the form is submitted. */
  onSubmit: () => void;
  /** Called when the user asks for a new link. */
  onResend?: () => void;
  /** Called by the "Back to sign in" link. */
  onBackToSignIn?: () => void;
}

/** Turns 48 into "00:48". */
function formatCountdown(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/**
 * Password recovery screen (P1-03).
 *
 * It reuses the same `AuthBanner` as the login and registration pages. The
 * form asks for the email; after submitting, the confirmation panel explains
 * what happens next and offers a resend once the countdown is over.
 */
export function PasswordRecoveryView({
  values,
  errors = {},
  formError = "",
  isSubmitting = false,
  status,
  secondsLeft = 0,
  onFieldChange,
  onSubmit,
  onResend,
  onBackToSignIn,
}: PasswordRecoveryViewProps) {
  /** Stop the browser from reloading the page, then let the controller work. */
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <div className="grid min-h-screen bg-ui-bg text-ui-text lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      <AuthBanner />

      {/* ---------- Form / confirmation ---------- */}
      <section className="flex min-h-screen flex-col justify-center px-5 py-12 sm:px-10 lg:px-14 xl:px-20">
        <div className="mx-auto w-full max-w-xl">
          {/* Small brand for phones and tablets, where the banner is hidden. */}
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="grid h-10 w-10 place-items-center rounded-ui-md bg-ui-primary text-lg font-bold text-ui-primary-contrast">
              N
            </span>
            <span className="text-lg font-semibold tracking-tight">Nadeena</span>
          </div>

          {status === "form" ? (
            <>
              <header>
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-ui-primary">
                  Password recovery
                </p>
                <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
                  Forgot your password?
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-ui-text-muted">
                  It happens. Enter the email linked to your club account and we’ll help you get
                  back in.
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

                {formError && (
                  <p
                    role="alert"
                    className="rounded-ui-md bg-ui-tone-danger-bg px-4 py-3 text-sm leading-relaxed text-ui-tone-danger-fg"
                  >
                    {formError}
                  </p>
                )}

                <Button type="submit" size="lg" loading={isSubmitting} className="w-full">
                  Send reset link
                </Button>
              </form>

              <p className="mt-8 text-center text-sm text-ui-text-muted">
                Remembered it?{" "}
                <button
                  type="button"
                  onClick={() => onBackToSignIn?.()}
                  className="font-semibold text-ui-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
                >
                  Back to sign in
                </button>
              </p>
            </>
          ) : (
            <>
              <header>
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-ui-primary">
                  Password recovery
                </p>
                <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
                  Check your inbox
                </h2>
              </header>

              <div className="mt-10 rounded-ui-lg border border-ui-border bg-ui-surface p-6 shadow-ui-sm sm:p-8 lg:p-10">
                <div className="grid h-12 w-12 place-items-center rounded-full bg-ui-tone-success-bg text-ui-tone-success-fg">
                  <svg
                    className="h-6 w-6"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M4 5h16v14H4z" />
                    <path d="m4 7 8 6 8-6" />
                  </svg>
                </div>

                <p className="mt-5 text-sm leading-relaxed text-ui-text-muted">
                  If an account exists for{" "}
                  <span className="font-medium text-ui-text">{values.email}</span>, a
                  password reset link has been sent.
                </p>
                <p className="mt-3 text-sm leading-relaxed text-ui-text-muted">
                  The link expires in 30 minutes. Check your spam folder if you don’t see it.
                </p>

                {formError && (
                  <p
                    role="alert"
                    className="mt-4 rounded-ui-md bg-ui-tone-danger-bg px-4 py-3 text-sm leading-relaxed text-ui-tone-danger-fg"
                  >
                    {formError}
                  </p>
                )}

                <div className="mt-6">
                  {secondsLeft > 0 ? (
                    <p className="text-sm font-medium text-ui-text-muted">
                      Resend in {formatCountdown(secondsLeft)}
                    </p>
                  ) : (
                    <Button
                      type="button"
                      variant="secondary"
                      loading={isSubmitting}
                      onClick={() => onResend?.()}
                    >
                      Resend link
                    </Button>
                  )}
                </div>

                <p className="mt-6 rounded-ui-md bg-ui-surface-2 px-4 py-3 text-xs leading-relaxed text-ui-text-muted">
                  For your security, we don’t disclose whether an email address is registered.
                </p>
              </div>

              <p className="mt-8 text-center text-sm text-ui-text-muted">
                <button
                  type="button"
                  onClick={() => onBackToSignIn?.()}
                  className="font-semibold text-ui-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
                >
                  Back to sign in
                </button>
              </p>
            </>
          )}

          <p className="mt-4 text-center text-xs text-ui-text-muted">
            Need help? Contact support.
          </p>
        </div>
      </section>
    </div>
  );
}

export default PasswordRecoveryView;
