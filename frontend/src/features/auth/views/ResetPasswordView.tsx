import { useId, useState } from "react";
import type { FormEvent } from "react";
import { Button, Field } from "../../../shared/ui";
import { getFieldIds } from "../../../shared/ui/fieldIds";
import { AuthBanner } from "../components/AuthBanner";

/** Values of the new-password form. */
export interface ResetPasswordFormValues {
  password: string;
  confirmPassword: string;
}

/** Names of the fields, used for validation errors and the change handler. */
export type ResetPasswordField = keyof ResetPasswordFormValues;

/** "form" asks for the new password; the other states are end states. */
export type ResetPasswordStatus = "form" | "success" | "invalid";

/**
 * Props of the reset-password page.
 *
 * The view only displays values and calls handlers. Token parsing, validation
 * and the API call live in the controller.
 */
export interface ResetPasswordViewProps {
  /** Current field values. */
  values: ResetPasswordFormValues;
  /** Validation messages per field. */
  errors?: Partial<Record<ResetPasswordField, string>>;
  /** Error from the server that applies to the whole form. */
  formError?: string;
  /** True while the new password is being saved. */
  isSubmitting?: boolean;
  /** Which part of the page is shown. */
  status: ResetPasswordStatus;
  /** Called when the user edits a field. */
  onFieldChange: <K extends ResetPasswordField>(
    field: K,
    value: ResetPasswordFormValues[K],
  ) => void;
  /** Called when the form is submitted. */
  onSubmit: () => void;
  /** Called when the recovery link is invalid and the user wants a new one. */
  onRequestNewLink?: () => void;
  /** Called by the "Back to sign in" links. */
  onBackToSignIn?: () => void;
}

/** The same checklist the registration form shows. */
const PASSWORD_RULES = ["8+ characters", "Uppercase letter", "Number", "Symbol"];

/** Eye icon for the password visibility buttons. */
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

interface PasswordFieldProps {
  label: string;
  hint: string;
  autoComplete: string;
  placeholder: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}

/** Password input with label, hint/error and a show/hide button. */
function PasswordField({
  label,
  hint,
  autoComplete,
  placeholder,
  value,
  error,
  onChange,
}: PasswordFieldProps) {
  const id = useId();
  const { hintId, errorId } = getFieldIds(id);
  const [visible, setVisible] = useState(false);

  return (
    <Field id={id} label={label} required hint={hint} error={error}>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          required
          autoComplete={autoComplete}
          placeholder={placeholder}
          className="ui-input pr-12"
          value={value}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? errorId : hintId}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? "Hide password" : "Show password"}
          className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-ui-sm text-ui-text-muted hover:bg-ui-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
        >
          <EyeIcon hidden={visible} />
        </button>
      </div>
    </Field>
  );
}

/**
 * Reset-password screen.
 *
 * The user reaches it from the emailed Supabase recovery link. It asks for a
 * new password, then shows a success or invalid-link state.
 */
export function ResetPasswordView({
  values,
  errors = {},
  formError = "",
  isSubmitting = false,
  status,
  onFieldChange,
  onSubmit,
  onRequestNewLink,
  onBackToSignIn,
}: ResetPasswordViewProps) {
  /** Stop the browser from reloading the page, then let the controller work. */
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <div className="grid min-h-screen bg-ui-bg text-ui-text lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      <AuthBanner />

      {/* ---------- Form / end states ---------- */}
      <section className="flex min-h-screen flex-col justify-center px-5 py-12 sm:px-10 lg:px-14 xl:px-20">
        <div className="mx-auto w-full max-w-xl">
          {/* Small brand for phones and tablets, where the banner is hidden. */}
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="grid h-10 w-10 place-items-center rounded-ui-md bg-ui-primary text-lg font-bold text-ui-primary-contrast">
              N
            </span>
            <span className="text-lg font-semibold tracking-tight">Nadeena</span>
          </div>

          {status === "form" && (
            <>
              <header>
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-ui-primary">
                  Password recovery
                </p>
                <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
                  Choose a new password
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-ui-text-muted">
                  Enter a new password for your club account. You will sign in with it next.
                </p>
              </header>

              <form
                noValidate
                onSubmit={handleSubmit}
                className="mt-10 space-y-6 rounded-ui-lg border border-ui-border bg-ui-surface p-6 shadow-ui-sm sm:p-8 lg:p-10"
              >
                <PasswordField
                  label="New password"
                  hint="Use at least 8 characters with an uppercase letter, a number and a symbol."
                  autoComplete="new-password"
                  placeholder="Enter a new password"
                  value={values.password}
                  error={errors.password}
                  onChange={(value) => onFieldChange("password", value)}
                />

                <PasswordField
                  label="Confirm new password"
                  hint="Type the same password again."
                  autoComplete="new-password"
                  placeholder="Confirm the new password"
                  value={values.confirmPassword}
                  error={errors.confirmPassword}
                  onChange={(value) => onFieldChange("confirmPassword", value)}
                />

                <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ui-text-muted">
                  {PASSWORD_RULES.map((rule) => (
                    <li key={rule}>{rule}</li>
                  ))}
                </ul>

                {formError && (
                  <p
                    role="alert"
                    className="rounded-ui-md bg-ui-tone-danger-bg px-4 py-3 text-sm leading-relaxed text-ui-tone-danger-fg"
                  >
                    {formError}
                  </p>
                )}

                <Button type="submit" size="lg" loading={isSubmitting} className="w-full">
                  Update password
                </Button>
              </form>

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

          {status === "success" && (
            <>
              <header>
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-ui-primary">
                  Password recovery
                </p>
                <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
                  Password updated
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
                    <path d="m5 13 4 4L19 7" />
                  </svg>
                </div>
                <p className="mt-5 text-sm leading-relaxed text-ui-text-muted">
                  Your password has been changed. Sign in with the new password to continue.
                </p>
                <div className="mt-6">
                  <Button type="button" onClick={() => onBackToSignIn?.()}>
                    Back to sign in
                  </Button>
                </div>
              </div>
            </>
          )}

          {status === "invalid" && (
            <>
              <header>
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-ui-primary">
                  Password recovery
                </p>
                <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
                  This link can’t be used
                </h2>
              </header>

              <div className="mt-10 rounded-ui-lg border border-ui-border bg-ui-surface p-6 shadow-ui-sm sm:p-8 lg:p-10">
                <div className="grid h-12 w-12 place-items-center rounded-full bg-ui-tone-danger-bg text-ui-tone-danger-fg">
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
                    <path d="M12 8v5" />
                    <path d="M12 16.5h.01" />
                    <circle cx="12" cy="12" r="9" />
                  </svg>
                </div>
                <p className="mt-5 text-sm leading-relaxed text-ui-text-muted">
                  The reset link is invalid or has expired. Request a new link and try again.
                </p>
                <div className="mt-6">
                  <Button type="button" onClick={() => onRequestNewLink?.()}>
                    Request a new link
                  </Button>
                </div>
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

export default ResetPasswordView;
