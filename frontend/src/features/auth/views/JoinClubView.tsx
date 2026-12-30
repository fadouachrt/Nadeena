import { useId, useState } from "react";
import type { FormEvent } from "react";
import type { ClubPosition, Role } from "../../../app/session";
import { Button, Field, Input } from "../../../shared/ui";
import { getFieldIds } from "../../../shared/ui/fieldIds";
import { AuthBanner } from "../components/AuthBanner";

/** Invite details shown on the join page before the form. Filled by the
 *  preview call once linking is done; stubbed in the controller for now. */
export interface JoinClubPreview {
  clubName: string;
  targetRole: Role;
  targetPosition: ClubPosition;
  departmentName: string | null;
  /** ISO timestamp; formatted for display by the view. */
  expiresAt: string;
}

/** Values of the join form. Existing auth users reuse the same fields:
 *  their password proves ownership instead of creating a new account. */
export interface JoinClubFormValues {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
}

/** Names of the fields, used for validation errors and the change handler. */
export type JoinClubField = keyof JoinClubFormValues;

/** "loading" is the preview fetch; "form" is the active invite;
 *  "expired"/"used"/"invalid" are end states of the link itself. */
export type JoinClubStatus = "loading" | "form" | "success" | "expired" | "used" | "invalid";

/**
 * Props of the join page.
 *
 * The view only displays values and calls handlers. Token parsing, preview
 * loading, validation and (later) the API calls live in the controller.
 */
export interface JoinClubViewProps {
  /** Invite preview data, or null while loading / when unavailable. */
  preview: JoinClubPreview | null;
  /** Current field values. */
  values: JoinClubFormValues;
  /** Validation messages per field. */
  errors?: Partial<Record<JoinClubField, string>>;
  /** Error from the server that applies to the whole form. */
  formError?: string;
  /** True while the join request is being sent. */
  isSubmitting?: boolean;
  /** Which part of the page is shown. */
  status: JoinClubStatus;
  /** Called when the user edits a field. */
  onFieldChange: <K extends JoinClubField>(
    field: K,
    value: JoinClubFormValues[K],
  ) => void;
  /** Called when the form is submitted. */
  onSubmit: () => void;
  /** Called by the "Back to sign in" links and the success exit. */
  onBackToSignIn?: () => void;
}

/** Human titles for the invite's position (mirrors the members directory). */
const POSITION_LABELS: Record<ClubPosition, string> = {
  president: "President",
  vice_president: "Vice President",
  general_secretary: "General Secretary",
  department_leader: "Department Leader",
  co_manager: "Co-manager",
};

/** The same checklist the registration form shows. */
const PASSWORD_RULES = ["8+ characters", "Uppercase letter", "Number", "Symbol"];

/** Format an ISO expiry for the preview summary, tolerating bad input. */
function formatExpiry(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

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

/** Circular icon panel used by the success and dead-link end states. */
function StatusPanel({
  tone,
  title,
  children,
  action,
}: {
  tone: "success" | "danger";
  title: string;
  children: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mt-10 rounded-ui-lg border border-ui-border bg-ui-surface p-6 shadow-ui-sm sm:p-8 lg:p-10">
      <div
        className={`grid h-12 w-12 place-items-center rounded-full ${
          tone === "success" ? "bg-ui-tone-success-bg text-ui-tone-success-fg" : "bg-ui-tone-danger-bg text-ui-tone-danger-fg"
        }`}
      >
        {tone === "success" ? (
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
            <path d="M3 3l18 18" />
            <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
            <path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c5 0 9 4.5 9 7a11.8 11.8 0 0 1-2.2 3.2" />
            <path d="M6.2 6.2A12.4 12.4 0 0 0 3 12c0 2.5 4 7 9 7a10.7 10.7 0 0 0 4.1-.8" />
          </svg>
        ) : (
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
        )}
      </div>
      <h2 className="mt-5 text-xl font-bold tracking-tight text-ui-text">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-ui-text-muted">{children}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

/**
 * Join-club screen, reached from an admin's invite link
 * (`/join?token=…`). It previews the club and role the invite grants, then
 * asks for name/email/password: new invitees create an account, existing
 * ones prove theirs with the same password.
 */
export function JoinClubView({
  preview,
  values,
  errors = {},
  formError = "",
  isSubmitting = false,
  status,
  onFieldChange,
  onSubmit,
  onBackToSignIn,
}: JoinClubViewProps) {
  /** Stop the browser from reloading the page, then let the controller work. */
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  const clubName = preview?.clubName;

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

          {status === "loading" && (
            <p role="status" className="text-sm text-ui-text-muted">
              Loading your invitation…
            </p>
          )}

          {status === "form" && preview && (
            <>
              <header>
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-ui-primary">
                  Club invitation
                </p>
                <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
                  Join {clubName ?? "the club"}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-ui-text-muted">
                  You have been invited to join as {POSITION_LABELS[preview.targetPosition]}.
                  Create your account — or enter your existing password if you already have one.
                </p>
              </header>

              <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-3 rounded-ui-lg border border-ui-border bg-ui-surface px-5 py-4 text-sm shadow-ui-sm">
                <div>
                  <dt className="text-ui-text-muted">Club</dt>
                  <dd className="mt-0.5 font-semibold">{preview.clubName}</dd>
                </div>
                <div>
                  <dt className="text-ui-text-muted">Role</dt>
                  <dd className="mt-0.5 font-semibold">{POSITION_LABELS[preview.targetPosition]}</dd>
                </div>
                {preview.departmentName && (
                  <div>
                    <dt className="text-ui-text-muted">Department</dt>
                    <dd className="mt-0.5 font-semibold">{preview.departmentName}</dd>
                  </div>
                )}
                <div>
                  <dt className="text-ui-text-muted">Link expires</dt>
                  <dd className="mt-0.5 font-semibold">{formatExpiry(preview.expiresAt)}</dd>
                </div>
              </dl>

              <form
                noValidate
                onSubmit={handleSubmit}
                className="mt-6 space-y-6 rounded-ui-lg border border-ui-border bg-ui-surface p-6 shadow-ui-sm sm:p-8"
              >
                <Input
                  label="Full name"
                  required
                  autoComplete="name"
                  placeholder="Enter your full name"
                  value={values.fullName}
                  error={errors.fullName}
                  onChange={(event) => onFieldChange("fullName", event.target.value)}
                />
                <Input
                  label="Email address"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="Enter your email address"
                  value={values.email}
                  error={errors.email}
                  onChange={(event) => onFieldChange("email", event.target.value)}
                />
                <PasswordField
                  label="Password"
                  hint="Use at least 8 characters with an uppercase letter, a number and a symbol."
                  autoComplete="new-password"
                  placeholder="Enter a password"
                  value={values.password}
                  error={errors.password}
                  onChange={(value) => onFieldChange("password", value)}
                />
                <PasswordField
                  label="Confirm password"
                  hint="Type the same password again."
                  autoComplete="new-password"
                  placeholder="Confirm the password"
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
                  Accept invitation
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
                  Club invitation
                </p>
                <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
                  You are in{clubName ? `, ${clubName}` : ""}
                </h2>
              </header>

              <StatusPanel
                tone="success"
                title="Invitation accepted"
                action={
                  <Button type="button" onClick={() => onBackToSignIn?.()}>
                    Continue to sign in
                  </Button>
                }
              >
                Your club account is ready. Sign in with the email and password you just used
                to open your dashboard.
              </StatusPanel>
            </>
          )}

          {status === "expired" && (
            <>
              <header>
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-ui-primary">
                  Club invitation
                </p>
                <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
                  This link has expired
                </h2>
              </header>

              <StatusPanel
                tone="danger"
                title="Invitation expired"
                action={
                  <Button type="button" onClick={() => onBackToSignIn?.()}>
                    Back to sign in
                  </Button>
                }
              >
                This invitation link is past its expiry date. Ask a club admin to send you a
                new one.
              </StatusPanel>
            </>
          )}

          {status === "used" && (
            <>
              <header>
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-ui-primary">
                  Club invitation
                </p>
                <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
                  This link was already used
                </h2>
              </header>

              <StatusPanel
                tone="danger"
                title="Invitation already redeemed"
                action={
                  <Button type="button" onClick={() => onBackToSignIn?.()}>
                    Back to sign in
                  </Button>
                }
              >
                Each invitation link works once, and this one has already been redeemed. If
                that was you, sign in with your account instead.
              </StatusPanel>
            </>
          )}

          {status === "invalid" && (
            <>
              <header>
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-ui-primary">
                  Club invitation
                </p>
                <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
                  This link can’t be used
                </h2>
              </header>

              <StatusPanel
                tone="danger"
                title="Invalid invitation link"
                action={
                  <Button type="button" onClick={() => onBackToSignIn?.()}>
                    Back to sign in
                  </Button>
                }
              >
                The invitation link is invalid or incomplete. Check that you copied the whole
                link, or ask a club admin for a new one.
              </StatusPanel>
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

export default JoinClubView;
