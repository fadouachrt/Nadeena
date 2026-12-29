import { Button } from "../../shared/ui";
import { Link } from "../router/Link";
import { ERROR_MESSAGES } from "./messages";
import { ErrorPage } from "./ErrorPage";

export interface ForbiddenPageProps {
  title?: string;
  message?: string;
  homeLabel?: string;
  backLabel?: string;
  /** Why access was refused. Kept in a data attribute for tests; never shown to the user. */
  reason?: string;
}

/**
 * 403: the user is signed in but may not see this page. The message is deliberately generic:
 * it does not say which club, department or role was involved.
 */
export function ForbiddenPage({
  title = ERROR_MESSAGES.forbidden.title,
  message = ERROR_MESSAGES.forbidden.message,
  homeLabel = ERROR_MESSAGES.actions.home,
  backLabel = ERROR_MESSAGES.actions.back,
  reason,
}: ForbiddenPageProps) {
  return (
    <ErrorPage code={ERROR_MESSAGES.forbidden.code} title={title} message={message} reason={reason}>
      <Link to="/" className="ui-btn ui-btn--primary ui-btn--md">
        {homeLabel}
      </Link>
      <Button variant="secondary" onClick={() => window.history.back()}>
        {backLabel}
      </Button>
    </ErrorPage>
  );
}
