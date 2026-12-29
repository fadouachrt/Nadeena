import { Button } from "../../shared/ui";
import { Link } from "../router/Link";
import { ERROR_MESSAGES } from "./messages";
import { ErrorPage } from "./ErrorPage";

export interface NotFoundPageProps {
  title?: string;
  message?: string;
  homeLabel?: string;
  backLabel?: string;
}

/** 404: no page is registered for the address. */
export function NotFoundPage({
  title = ERROR_MESSAGES.notFound.title,
  message = ERROR_MESSAGES.notFound.message,
  homeLabel = ERROR_MESSAGES.actions.home,
  backLabel = ERROR_MESSAGES.actions.back,
}: NotFoundPageProps) {
  return (
    <ErrorPage code={ERROR_MESSAGES.notFound.code} title={title} message={message}>
      <Link to="/" className="ui-btn ui-btn--primary ui-btn--md">
        {homeLabel}
      </Link>
      <Button variant="secondary" onClick={() => window.history.back()}>
        {backLabel}
      </Button>
    </ErrorPage>
  );
}
