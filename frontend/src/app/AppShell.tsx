import { Suspense, useEffect, useMemo, useRef } from "react";
import type { ReactNode } from "react";
import { ErrorBoundary } from "./errors/ErrorBoundary";
import { evaluateAccess } from "./guard/evaluateAccess";
import { RouteGuard } from "./guard/RouteGuard";
import { AppLayout } from "./layout/AppLayout";
import type { AppLayoutLabels } from "./layout/AppLayout";
import { RouterProvider } from "./router/RouterProvider";
import { useRouter } from "./router/useRouter";
import { buildNav } from "./routes/buildNav";
import { collectRoutes } from "./routes/collectRoutes";
import type { FeatureRoute } from "./routes/types";
import { StatusBadge } from "../shared/ui";
import { ROLE_ACCESS_NOTES, ROLE_LABELS } from "./session";
import type { ShellAccount, ShellProfile } from "./session";
import { BrandLogo } from "./layout/BrandLogo";
import { LanguageSwitcher } from "./i18n/LanguageSwitcher";
import { shellTranslations } from "./i18n/translations";
import { useLanguage } from "./i18n";
import "./errors/errors.css";

export interface AppShellProps {
  /** The logged-in account (role, club, department), or null when nobody is signed in. */
  account: ShellAccount | null;
  /** Names shown in the shell (user name, club name). Optional: the blocks are hidden without them. */
  profile?: ShellProfile;
  /** Routes to use instead of the automatically collected ones (tests, stories). */
  routes?: readonly FeatureRoute[];
  /** Logo and name of the app. Default: the Nadeena logo. */
  brand?: ReactNode;
  /** Extra content at the end of the top bar (renders alongside the language switcher). */
  topbarEnd?: ReactNode;
  /** Texts of the layout, for translations. Overrides the built-in translated labels. */
  labels?: Partial<AppLayoutLabels>;
  /**
   * Where nobody-signed-in users are sent. Default: "/login" (the sign-in screen of the
   * authentication task; provisional until it is confirmed).
   */
  loginPath?: string;
  /** Replaces the default redirect to `loginPath` (for example if the authentication screens live outside the shell). */
  onUnauthenticated?: (loginPath: string) => void;
  /**
   * Path patterns accessible without signing in (Person 1's auth screens).
   * Default: ["/login", "/register", "/forgot-password", "/reset-password", "/join"].
   */
  publicRoutes?: readonly string[];
}

/** Default public routes: Person 1's authentication screens. */
export const DEFAULT_PUBLIC_ROUTES: readonly string[] = ["/login", "/register", "/forgot-password", "/reset-password", "/join"];

/**
 * The application shell: router + route guard + role-aware menu + layout + current page.
 * Put it once in App.tsx. Pages are registered by the features themselves
 * (src/features/<feature>/routes.tsx); see docs/app-shell.md.
 */
export function AppShell({
  account,
  profile,
  routes,
  brand = <BrandLogo />,
  topbarEnd,
  labels,
  loginPath,
  onUnauthenticated,
  publicRoutes = DEFAULT_PUBLIC_ROUTES,
}: AppShellProps) {
  // Collected once: the list is fixed at build time.
  const allRoutes = useMemo(() => routes ?? collectRoutes(), [routes]);

  // Current language and translations for the shell layout.
  const { language, direction, t } = useLanguage();
  const shellText = shellTranslations[language as keyof typeof shellTranslations];

  // Translated layout labels; caller-provided labels take precedence.
  const mergedLabels: AppLayoutLabels = useMemo(() => {
    const base: AppLayoutLabels = {
      skipLink: t("shell.skipLink", shellText),
      workspace: t("shell.workspace", shellText),
      workspaceAccess: t("shell.workspaceAccess", shellText),
      openMenu: t("shell.openMenu", shellText),
      closeMenu: t("shell.closeMenu", shellText),
      more: t("shell.more", shellText),
      mainNavigation: t("shell.mainNavigation", shellText),
      quickNavigation: t("shell.quickNavigation", shellText),
      noMenuEntries: t("shell.noMenuEntries", shellText),
    };
    return { ...base, ...labels };
  }, [language, shellText, labels]);

  return (
    <RouterProvider routes={allRoutes} role={account?.role}>
      <ShellContent
        account={account}
        profile={profile}
        routes={allRoutes}
        brand={brand}
        topbarEnd={topbarEnd}
        labels={mergedLabels}
        loginPath={loginPath}
        onUnauthenticated={onUnauthenticated}
        publicRoutes={publicRoutes}
        language={language}
        direction={direction}
      />
    </RouterProvider>
  );
}

interface ShellContentProps
  extends Pick<
    AppShellProps,
    "account" | "profile" | "brand" | "topbarEnd" | "loginPath" | "onUnauthenticated" | "publicRoutes"
  > {
  routes: readonly FeatureRoute[];
  labels: AppLayoutLabels;
  language: ReturnType<typeof useLanguage>["language"];
  direction: ReturnType<typeof useLanguage>["direction"];
}

function ShellContent({
  account,
  profile,
  routes,
  brand,
  topbarEnd,
  labels,
  loginPath,
  onUnauthenticated,
  publicRoutes,
  language,
  direction,
}: ShellContentProps) {
  const { pathname, match, navigate } = useRouter();
  const nav = useMemo(() => (account ? buildNav(routes, account) : []), [routes, account]);

  // The address "/" has no page: go to the first menu entry (the dashboard).
  const homePath = nav[0]?.to;
  useEffect(() => {
    if (account && pathname === "/" && homePath) navigate(homePath, { replace: true });
  }, [account, pathname, homePath, navigate]);

  // After a page change, move the focus to the page so keyboard and screen reader users start at the top.
  const previousPath = useRef(pathname);
  useEffect(() => {
    if (previousPath.current !== pathname) {
      previousPath.current = pathname;
      document.getElementById("main-content")?.focus();
    }
  }, [pathname]);

  const Page = match?.route.component;
  const isBare = match?.route.layout === "bare";

  // Access decision: public routes render when unsigned; everything else requires authentication.
  const decision = evaluateAccess({ account, match, pathname, loginPath, publicRoutes });

  // The page content (may be null if no matching route).
  const pageContent = Page ? (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <Page key={match.route.id} />
    </Suspense>
  ) : null;

  // Bare layout pages (Person 1's auth screens): full screen, no sidebar or top bar.
  // Direction is already on <html> (set by initLanguage), so CSS handles RTL.
  if (isBare) {
    return (
      <main id="main-content" tabIndex={-1} dir={direction}>
        <RouteGuard account={account} match={match} loginPath={loginPath} onUnauthenticated={onUnauthenticated} publicRoutes={publicRoutes} language={language}>
          <ErrorBoundary key={pathname}>{pageContent}</ErrorBoundary>
        </RouteGuard>
      </main>
    );
  }

  // Nobody signed in, shell layout: no menu and no layout, only the redirect to the sign-in page.
  if (!account) {
    return (
      <main className="app-standalone">
        <RouteGuard account={null} match={match} loginPath={loginPath} onUnauthenticated={onUnauthenticated} publicRoutes={publicRoutes}>
          {null}
        </RouteGuard>
      </main>
    );
  }

  // Signed in, shell layout. The title of a page the user may not see is not shown (breadcrumb).
  const allowed = decision.status === "allowed";
  const title = allowed ? (match?.route.title ?? match?.route.nav?.label) : undefined;

  // Top bar end: user-provided content plus the language switcher.
  const topbarEndWithSwitcher: ReactNode = (
    <div style={{ display: "flex", alignItems: "center", gap: "var(--ui-space-3)" }}>
      {topbarEnd}
      <LanguageSwitcher />
    </div>
  );

  return (
    <AppLayout
      brand={brand}
      nav={nav}
      activePath={pathname}
      title={title}
      dir={direction}
      club={profile?.club_name ? { name: profile.club_name } : undefined}
      access={{
        badge: <StatusBadge kind="role" status={account.role} />,
        note: ROLE_ACCESS_NOTES[account.role],
      }}
      user={profile && { name: profile.user_name, subtitle: ROLE_LABELS[account.role] }}
      topbarEnd={topbarEndWithSwitcher}
      labels={labels}
    >
        <RouteGuard account={account} match={match} loginPath={loginPath} onUnauthenticated={onUnauthenticated} publicRoutes={publicRoutes} language={language}>
        {/* One boundary per address: an error in a page does not break the menu, and navigating away resets it. */}
        <ErrorBoundary key={pathname}>{pageContent}</ErrorBoundary>
      </RouteGuard>
    </AppLayout>
  );
}
