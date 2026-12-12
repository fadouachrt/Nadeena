/**
 * Left panel used by the authentication screens.
 *
 * It is a separate component so the login page can reuse it later. The parent
 * page decides the column width; on small screens this panel is hidden and the
 * form is shown alone.
 */
export interface AuthBannerProps {
  /** Small text above the title. */
  eyebrow?: string;
  /** Main headline. */
  title?: string;
  /** Paragraph under the headline. */
  description?: string;
  /** Short benefit list. */
  features?: readonly string[];
}

const DEFAULT_FEATURES = [
  "Manage members, departments and events in one place.",
  "Role-based access for Admins and Department Leaders.",
  "Built for university club teams.",
];

/** Full-height brand panel with the Nadeena product message. */
export function AuthBanner({
  eyebrow = "Your club. Connected.",
  title = "Great clubs start with great connections.",
  description = "One home for your people, projects and possibilities. Spend less time coordinating and more time making an impact.",
  features = DEFAULT_FEATURES,
}: AuthBannerProps) {
  return (
    <aside className="relative hidden overflow-hidden bg-linear-to-br from-ui-primary to-ui-primary-hover p-8 text-ui-primary-contrast lg:flex lg:flex-col lg:justify-between xl:p-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full border border-ui-primary-contrast opacity-20"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -left-20 h-72 w-72 rounded-full border border-ui-primary-contrast opacity-20"
      />

      <div className="relative flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-ui-lg bg-ui-surface text-lg font-bold text-ui-primary shadow-ui-sm">
          N
        </span>
        <span className="text-lg font-semibold tracking-tight">Nadeena</span>
      </div>

      <div className="relative my-8 max-w-md">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] opacity-80">{eyebrow}</p>
        <h1 className="mt-4 text-3xl font-bold leading-tight xl:text-4xl">{title}</h1>
        <p className="mt-5 text-base leading-relaxed opacity-90">{description}</p>

        <ul className="mt-8 space-y-3 text-sm">
          {features.map((item) => (
            <li key={item} className="flex items-start gap-3">
              <svg
                className="mt-0.5 h-4 w-4 flex-none"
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
              <span className="opacity-90">{item}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="relative rounded-ui-lg bg-ui-surface p-5 text-ui-text shadow-ui-lg">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-semibold">Your club workspace</p>
            <p className="text-sm text-ui-text-muted">Built by students. For students.</p>
          </div>
          <span className="rounded-full bg-ui-surface-2 px-3 py-1 text-xs font-medium text-ui-text-muted">
            Admin setup
          </span>
        </div>

        <div className="mt-5 flex items-center gap-3">
          <div className="flex -space-x-2" aria-hidden="true">
            {["AD", "DL", "EV", "FN"].map((initials) => (
              <span
                key={initials}
                className="grid h-9 w-9 place-items-center rounded-full border border-ui-surface bg-ui-surface-2 text-xs font-semibold text-ui-text-muted"
              >
                {initials}
              </span>
            ))}
          </div>
          <p className="text-sm text-ui-text-muted">
            University accounts. Role-based access.
          </p>
        </div>
      </div>

      <p className="relative mt-8 text-xs opacity-80">
        © {new Date().getFullYear()} Nadeena · A little coordination. A lot of possibility.
      </p>
    </aside>
  );
}

export default AuthBanner;
