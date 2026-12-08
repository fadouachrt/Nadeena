import { Suspense, useEffect, useMemo, useRef } from "react";
import type { ReactNode } from "react";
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

export interface AppShellProps {
  /** The logged-in account (role, club, department). */
  account: ShellAccount;
  /** Names shown in the shell (user name, club name). Optional: the blocks are hidden without them. */
  profile?: ShellProfile;
  /** Routes to use instead of the automatically collected ones (tests, stories). */
  routes?: readonly FeatureRoute[];
  /** Logo and name of the app. Default: the Nadeena logo. */
  brand?: ReactNode;
  /** Extra content at the end of the top bar. */
  topbarEnd?: ReactNode;
  /** Texts of the layout, for translations. */
  labels?: Partial<AppLayoutLabels>;
}

/**
 * The application shell: router + role-aware menu + layout + current page.
 * Put it once in App.tsx. Pages are registered by the features themselves
 * (src/features/<feature>/routes.tsx); see docs/app-shell.md.
 */
export function AppShell({ account, profile, routes, brand = <BrandLogo />, topbarEnd, labels }: AppShellProps) {
  // Collected once: the list is fixed at build time.
  const allRoutes = useMemo(() => routes ?? collectRoutes(), [routes]);

  return (
    <RouterProvider routes={allRoutes} role={account.role}>
      <ShellContent account={account} profile={profile} routes={allRoutes} brand={brand} topbarEnd={topbarEnd} labels={labels} />
    </RouterProvider>
  );
}

interface ShellContentProps extends Pick<AppShellProps, "account" | "profile" | "brand" | "topbarEnd" | "labels"> {
  routes: readonly FeatureRoute[];
}

function ShellContent({ account, profile, routes, brand, topbarEnd, labels }: ShellContentProps) {
  const { pathname, match, navigate } = useRouter();
  const nav = useMemo(() => buildNav(routes, account), [routes, account]);

  // The address "/" has no page: go to the first menu entry (the dashboard).
  const homePath = nav[0]?.to;
  useEffect(() => {
    if (pathname === "/" && homePath) navigate(homePath, { replace: true });
  }, [pathname, homePath, navigate]);

  // After a page change, move the focus to the page so keyboard and screen reader users start at the top.
  const previousPath = useRef(pathname);
  useEffect(() => {
    if (previousPath.current !== pathname) {
      previousPath.current = pathname;
      document.getElementById("main-content")?.focus();
    }
  }, [pathname]);

  const Page = match?.route.component;
  const title = match?.route.title ?? match?.route.nav?.label;

  return (
    <AppLayout
      brand={brand}
      nav={nav}
      activePath={pathname}
      title={title}
      club={profile && { name: profile.club_name }}
      access={{
        badge: <StatusBadge kind="role" status={account.role} />,
        note: ROLE_ACCESS_NOTES[account.role],
      }}
      user={profile && { name: profile.user_name, subtitle: ROLE_LABELS[account.role] }}
      topbarEnd={topbarEnd}
      labels={labels}
    >
      {Page ? (
        <Suspense fallback={<p role="status">Loading…</p>}>
          <Page key={match.route.id} />
        </Suspense>
      ) : (
        <UnmatchedPage />
      )}
    </AppLayout>
  );
}

/** Shown when no page is registered for the address. The real 403/404 pages come with the route guard (P3-04). */
function UnmatchedPage() {
  return (
    <section>
      <h1 className="app-page-title">Page not found</h1>
      <p className="app-page-subtitle">No page is registered for this address.</p>
    </section>
  );
}
