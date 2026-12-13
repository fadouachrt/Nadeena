import type { ReactNode } from "react";
import "./errors.css";

export interface ErrorPageProps {
  /** Short code shown in a small badge, for example "403". */
  code?: string;
  title: string;
  message: string;
  /** Buttons or links under the message. */
  children?: ReactNode;
  /** Extra technical content (only for developers). */
  details?: ReactNode;
  /** Value of `data-error-reason`, for tests and debugging only (never shown). */
  reason?: string;
}

/**
 * General error page: code badge, title, message and actions. 403, 404, "something went wrong" and
 * "sign in required" are built on it, and a feature can use it directly for its own error cases
 * (for example when the API answers 403 or 404 for a resource).
 */
export function ErrorPage({ code, title, message, children, details, reason }: ErrorPageProps) {
  return (
    <section className="app-error" data-error-code={code} data-error-reason={reason}>
      {code && <p className="app-error__code">{code}</p>}
      <h1 className="app-page-title">{title}</h1>
      <p className="app-page-subtitle">{message}</p>
      {children && <div className="app-error__actions">{children}</div>}
      {details}
    </section>
  );
}
