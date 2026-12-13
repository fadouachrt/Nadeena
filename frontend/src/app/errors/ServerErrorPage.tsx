import { Button } from "../../shared/ui";
import { ERROR_MESSAGES } from "./messages";
import { ErrorPage } from "./ErrorPage";

export interface ServerErrorPageProps {
  /** The error that was caught. Its message is shown only in development. */
  error?: Error;
  /** Called by the "Try again" button. Without it the button is not shown. */
  onRetry?: () => void;
  title?: string;
  message?: string;
  retryLabel?: string;
  homeLabel?: string;
}

/**
 * "Something went wrong": used by the ErrorBoundary. The home button is a plain link (a full page
 * load) on purpose: it works even when the router itself is the thing that failed, and it resets
 * the application state.
 */
export function ServerErrorPage({
  error,
  onRetry,
  title = ERROR_MESSAGES.serverError.title,
  message = ERROR_MESSAGES.serverError.message,
  retryLabel = ERROR_MESSAGES.serverError.retry,
  homeLabel = ERROR_MESSAGES.actions.home,
}: ServerErrorPageProps) {
  return (
    <ErrorPage
      code={ERROR_MESSAGES.serverError.code}
      title={title}
      message={message}
      details={
        import.meta.env.DEV && error ? (
          <details className="app-error__details">
            <summary>Technical details (development only)</summary>
            <pre>{error.message}</pre>
          </details>
        ) : undefined
      }
    >
      {onRetry && <Button onClick={onRetry}>{retryLabel}</Button>}
      <a href="/" className={`ui-btn ui-btn--md ${onRetry ? "ui-btn--secondary" : "ui-btn--primary"}`}>
        {homeLabel}
      </a>
    </ErrorPage>
  );
}
