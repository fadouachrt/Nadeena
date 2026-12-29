import { Link } from "../router/Link";
import { ERROR_MESSAGES } from "./messages";
import { ErrorPage } from "./ErrorPage";

export interface SignInRequiredPageProps {
  /** Address of the sign-in screen. */
  loginPath: string;
  title?: string;
  message?: string;
  actionLabel?: string;
}

/**
 * Shown while nobody is signed in. The user is also redirected to `loginPath`; this page stays
 * visible only where the authentication screens (Person 1) are not mounted by the application.
 */
export function SignInRequiredPage({
  loginPath,
  title = ERROR_MESSAGES.signIn.title,
  message = ERROR_MESSAGES.signIn.message,
  actionLabel = ERROR_MESSAGES.signIn.action,
}: SignInRequiredPageProps) {
  return (
    <ErrorPage code={ERROR_MESSAGES.signIn.code} title={title} message={message}>
      <Link to={loginPath} className="ui-btn ui-btn--primary ui-btn--md">
        {actionLabel}
      </Link>
    </ErrorPage>
  );
}
