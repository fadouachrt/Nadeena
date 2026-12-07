import { useId } from "react";
import type { FormEvent } from "react";
import { Button, Field, Input, Select } from "../../../shared/ui";
import { getFieldIds } from "../../../shared/ui/fieldIds";
import { AuthBanner } from "../components/AuthBanner";

/** Position of the first Admin account, from the `club_position` database enum. */
export type AdminPosition = "president" | "vice_president" | "general_secretary";

/** Everything the registration form shows. The controller owns the real values later. */
export interface RegisterFormValues {
  clubName: string;
  clubDescription: string;
  position: AdminPosition;
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  acceptedTerms: boolean;
}

/** Names of the fields, used for validation errors and the change handler. */
export type RegisterField = keyof RegisterFormValues;

/**
 * Props of the registration page.
 *
 * The view is "dumb": it only displays values and calls the handlers.
 * Business logic (validation, API call, redirect) lives in the controller.
 */
export interface RegisterViewProps {
  /** Current values of every field. */
  values: RegisterFormValues;
  /** Validation messages per field. Empty when everything is valid. */
  errors?: Partial<Record<RegisterField, string>>;
  /** True while the account is being created. Disables the submit button. */
  isSubmitting?: boolean;
  /** Called when the user edits a field. */
  onFieldChange: <K extends RegisterField>(field: K, value: RegisterFormValues[K]) => void;
  /** Called when the form is submitted (after the browser's own checks). */
  onSubmit: () => void;
  /** Called by the "Sign in" link. The login page will be wired later. */
  onSignIn?: () => void;
}

/** Choices of the Admin position select. President is the default. */
const POSITION_OPTIONS = [
  { value: "president", label: "President" },
  { value: "vice_president", label: "Vice President" },
  { value: "general_secretary", label: "General Secretary" },
];

/** Small checklist shown under the password fields. */
const PASSWORD_RULES = ["8+ characters", "Uppercase letter", "Number", "Symbol"];

/**
 * Registration screen (P1-03).
 *
 * Visual only: it uses the shared UI kit for the fields and Tailwind for the
 * layout. The left banner is a separate component; the form is one column on
 * mobile and a two-column grid on larger screens.
 */
export function RegisterView({
  values,
  errors = {},
  isSubmitting = false,
  onFieldChange,
  onSubmit,
  onSignIn,
}: RegisterViewProps) {
  // Ids for the description textarea (the shared Input/Select generate their own).
  const descriptionId = useId();
  const { hintId: descriptionHintId, errorId: descriptionErrorId } = getFieldIds(descriptionId);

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
        <div className="mx-auto w-full max-w-2xl">
          {/* Small brand for phones and tablets, where the banner is hidden. */}
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="grid h-10 w-10 place-items-center rounded-ui-md bg-ui-primary text-lg font-bold text-ui-primary-contrast">
              N
            </span>
            <span className="text-lg font-semibold tracking-tight">Nadeena</span>
          </div>

          <header>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-ui-primary">
              Get started
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Create your club account
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ui-text-muted">
              Set up your club and the first Admin account. You can invite Department Leaders after
              signing in.
            </p>
          </header>

          <form
            noValidate
            onSubmit={handleSubmit}
            className="mt-10 space-y-8 rounded-ui-lg border border-ui-border bg-ui-surface p-6 shadow-ui-sm sm:p-8 lg:p-10"
          >
            <fieldset className="m-0 space-y-5 border-0 p-0">
              <legend className="mb-1 text-base font-semibold">Club details</legend>

              <div className="grid gap-5 sm:grid-cols-2">
                <Input
                  label="Club name"
                  required
                  autoComplete="organization"
                  placeholder="e.g. Atlas University Club"
                  hint="This name appears across the app."
                  value={values.clubName}
                  error={errors.clubName}
                  onChange={(event) => onFieldChange("clubName", event.target.value)}
                />

                <Select
                  label="Your position"
                  required
                  options={POSITION_OPTIONS}
                  hint="The first account is always the club Admin."
                  value={values.position}
                  error={errors.position}
                  onChange={(event) =>
                    onFieldChange("position", event.target.value as AdminPosition)
                  }
                />

                <Field
                  id={descriptionId}
                  label="Club description"
                  hint="Optional. A short sentence about your club."
                  error={errors.clubDescription}
                  className="sm:col-span-2"
                >
                  <textarea
                    id={descriptionId}
                    rows={3}
                    placeholder="What does your club do?"
                    className="ui-input min-h-24 resize-y"
                    value={values.clubDescription}
                    aria-invalid={Boolean(errors.clubDescription) || undefined}
                    aria-describedby={
                      errors.clubDescription ? descriptionErrorId : descriptionHintId
                    }
                    onChange={(event) => onFieldChange("clubDescription", event.target.value)}
                  />
                </Field>
              </div>
            </fieldset>

            <div className="h-px bg-ui-border" aria-hidden="true" />

            <fieldset className="m-0 space-y-5 border-0 p-0">
              <legend className="mb-1 text-base font-semibold">Admin account</legend>

              <div className="grid gap-5 sm:grid-cols-2">
                <Input
                  label="Full name"
                  required
                  autoComplete="name"
                  placeholder="e.g. Ines Berrada"
                  value={values.fullName}
                  error={errors.fullName}
                  onChange={(event) => onFieldChange("fullName", event.target.value)}
                />

                <Input
                  label="Email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@university.edu"
                  hint="We use this email to sign in."
                  value={values.email}
                  error={errors.email}
                  onChange={(event) => onFieldChange("email", event.target.value)}
                />

                <Input
                  label="Password"
                  type="password"
                  required
                  autoComplete="new-password"
                  placeholder="Create a strong password"
                  value={values.password}
                  error={errors.password}
                  onChange={(event) => onFieldChange("password", event.target.value)}
                />

                <Input
                  label="Confirm password"
                  type="password"
                  required
                  autoComplete="new-password"
                  placeholder="Type your password again"
                  value={values.confirmPassword}
                  error={errors.confirmPassword}
                  onChange={(event) => onFieldChange("confirmPassword", event.target.value)}
                />
              </div>

              <div className="rounded-ui-md bg-ui-surface-2 px-4 py-3">
                <p className="text-xs font-semibold text-ui-text">Password must include</p>
                <ul className="mt-2 grid grid-cols-1 gap-1 text-xs text-ui-text-muted sm:grid-cols-2">
                  {PASSWORD_RULES.map((rule) => (
                    <li key={rule} className="flex items-center gap-2">
                      <svg
                        className="h-3.5 w-3.5 flex-none text-ui-tone-success-fg"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                        aria-hidden="true"
                      >
                        <path
                          fillRule="evenodd"
                          d="M16.7 5.3a1 1 0 0 1 0 1.4l-7 7a1 1 0 0 1-1.4 0l-3-3a1 1 0 1 1 1.4-1.4L9 11.6l6.3-6.3a1 1 0 0 1 1.4 0Z"
                          clipRule="evenodd"
                        />
                      </svg>
                      {rule}
                    </li>
                  ))}
                </ul>
              </div>
            </fieldset>

            <div>
              <label className="flex items-start gap-3 text-sm text-ui-text-muted">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 flex-none accent-ui-primary"
                  checked={values.acceptedTerms}
                  onChange={(event) => onFieldChange("acceptedTerms", event.target.checked)}
                />
                <span>
                  I agree to the{" "}
                  <span className="font-medium text-ui-primary">Terms of Service</span> and{" "}
                  <span className="font-medium text-ui-primary">Privacy Policy</span>.
                </span>
              </label>
              {errors.acceptedTerms && (
                <p className="mt-1 text-sm font-medium text-ui-danger">
                  {errors.acceptedTerms}
                </p>
              )}
            </div>

            <Button type="submit" size="lg" loading={isSubmitting} className="w-full">
              Create account
            </Button>

            <p className="text-xs leading-relaxed text-ui-text-muted">
              This account is created as the club Admin. After signing in, you can invite Department
              Leaders and start managing your club.
            </p>
          </form>

          <p className="mt-8 text-center text-sm text-ui-text-muted">
            Already have an account?{" "}
            <button
              type="button"
              onClick={() => onSignIn?.()}
              className="font-semibold text-ui-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
            >
              Sign in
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

export default RegisterView;
