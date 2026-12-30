import { useEffect } from "react";
import type { ReactNode } from "react";
import { ForbiddenPage } from "../errors/ForbiddenPage";
import { NotFoundPage } from "../errors/NotFoundPage";
import { SignInRequiredPage } from "../errors/SignInRequiredPage";
import { useRouter } from "../router/useRouter";
import type { RouteMatch } from "../routes/findRoute";
import type { ShellAccount } from "../session";
import { evaluateAccess } from "./evaluateAccess";
import { useLanguage } from "../i18n/useLanguage";
import { errorsTranslations } from "../i18n/translations";

export interface RouteGuardProps {
  /** The logged-in account, or null when nobody is signed in. */
  account: ShellAccount | null;
  /** The route that matches the current address (from the router), or null. */
  match: RouteMatch | null;
  /** The page. It is rendered only when access is allowed. */
  children: ReactNode;
  /** Sign-in address. Default: "/login". */
  loginPath?: string;
  /** Replaces the default redirect (`navigate(loginPath)`), for example if the authentication screens are mounted elsewhere. */
  onUnauthenticated?: (loginPath: string) => void;
  /** Path patterns accessible without signing in (Person 1's auth screens). Default: ["/login", "/register", "/forgot-password", "/reset-password", "/join"]. */
  publicRoutes?: readonly string[];
  /** Current language code, for translated error page texts. */
  language?: string;
}

/**
 * Shows `children` only if the account may see the current address; otherwise it shows the 404,
 * 403 or sign-in page (rules in `evaluateAccess`). Must be used inside the router.
 *
 * Public routes (Person 1's auth screens at /login, /register, /forgot-password, /reset-password, /join)
 * render their page components even when nobody is signed in — RouteGuard does not replace them
 * with SignInRequiredPage.
 *
 * Remember: this is a user-interface convenience, not security. The backend must authorize
 * every request itself.
 */
export function RouteGuard({ account, match, children, loginPath, onUnauthenticated, publicRoutes, language }: RouteGuardProps) {
  const { pathname, navigate } = useRouter();
  const { t } = useLanguage();
  const lang = (language ?? "en") as keyof typeof errorsTranslations;
  const errorText = errorsTranslations[lang] ?? errorsTranslations.en;

  const decision = evaluateAccess({ account, match, pathname, loginPath, publicRoutes });

  // Nobody signed in: send the user to the sign-in page (once, without a redirect loop).
  const redirectTo = decision.status === "unauthenticated" && decision.shouldRedirect ? decision.redirectTo : null;
  useEffect(() => {
    if (redirectTo === null) return;
    if (onUnauthenticated) onUnauthenticated(redirectTo);
    else navigate(redirectTo, { replace: true });
  }, [redirectTo, onUnauthenticated, navigate]);

  switch (decision.status) {
    case "allowed":
      return <>{children}</>;
    case "unauthenticated":
      return (
        <SignInRequiredPage
          loginPath={decision.redirectTo}
          title={t("signIn.title", errorText)}
          message={t("signIn.message", errorText)}
          actionLabel={t("signIn.action", errorText)}
        />
      );
    case "forbidden":
      return (
        <ForbiddenPage
          reason={decision.reason}
          title={t("forbidden.title", errorText)}
          message={t("forbidden.message", errorText)}
          homeLabel={t("actions.home", errorText)}
          backLabel={t("actions.back", errorText)}
        />
      );
    case "not_found":
      return (
        <NotFoundPage
          title={t("notFound.title", errorText)}
          message={t("notFound.message", errorText)}
          homeLabel={t("actions.home", errorText)}
          backLabel={t("actions.back", errorText)}
        />
      );
  }
}
