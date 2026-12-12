import { Suspense, useEffect, useMemo, useRef } from "react";
import type { ReactNode } from "react";
import { AppLayout } from "./layout/AppLayout";
import type { AppLayoutLabels } from "./layout/AppLayout";
import { RouterProvider } from "./router/RouterProvider";
import { useRouter } from "./router/useRouter";
import { buildNav } from "./routes/buildNav";
import { collectRoutes } from "./routes/collectRoutes";
import type { FeatureRoute } from "./routes/types";
import { getHomePath, ROLE_LABELS } from "./session";
import type { ShellAccount } from "./session";

export interface AppShellProps {
  /** The logged-in account, or null on public pages. */
  account: ShellAccount | null;
  /** Routes to use instead of the automatically collected ones (tests, stories). */
  routes?: readonly FeatureRoute[];
  /** Name of the app in the sidebar. Default: "Nadeena". */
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
export function AppShell({
  account,
  routes,
  brand = "Nadeena",
  topbarEnd,
  labels,
}: AppShellProps) {
  // Collected once: the list is fixed at build time.
  const allRoutes = useMemo(() => routes ?? collectRoutes(), [routes]);

  return (
    <RouterProvider routes={allRoutes} role={account?.role}>
      <ShellContent
        account={account}
        routes={allRoutes}
        brand={brand}
        topbarEnd={topbarEnd}
        labels={labels}
      />
    </RouterProvider>
  );
}

interface ShellContentProps extends Pick<
  AppShellProps,
  "account" | "brand" | "topbarEnd" | "labels"
> {
  routes: readonly FeatureRoute[];
}

function ShellContent({
  account,
  routes,
  brand,
  topbarEnd,
  labels,
}: ShellContentProps) {
  const { pathname, match, navigate } = useRouter();
  const nav = useMemo(
    () => (account ? buildNav(routes, account) : []),
    [routes, account],
  );
  const homePath = account ? getHomePath(account) : "/login";
  const isBare = match?.route.layout === "bare";

  // Basic auth gate: public auth pages without a session, app pages with one.
  // Role-based access is still handled by the backend and the later route guard (P3-04).
  useEffect(() => {
    if (pathname === "/") {
      navigate(account ? homePath : "/login", { replace: true });
    } else if (!account && !isBare) {
      navigate("/login", { replace: true });
    } else if (account && isBare) {
      navigate(homePath, { replace: true });
    }
  }, [account, homePath, isBare, navigate, pathname]);

  // After a page change, move the focus to the page so keyboard and screen reader users start at the top.
  const previousPath = useRef(pathname);
  useEffect(() => {
    if (previousPath.current !== pathname) {
      previousPath.current = pathname;
      document.getElementById("main-content")?.focus();
    }
  }, [pathname]);

  // Wait for the redirect above instead of flashing an app page or an auth form.
  if (pathname === "/" || (!account && !isBare) || (account && isBare)) {
    return null;
  }

  const Page = match?.route.component;
  const title = match?.route.title ?? match?.route.nav?.label;

  // "bare" pages (login, registration) fill the screen and skip the sidebar/top bar.
  // They stay inside RouterProvider, so Link, useNavigate and useParams still work.
  if (isBare && Page && match) {
    return (
      <main id="main-content" tabIndex={-1}>
        <Suspense fallback={<p role="status">Loading…</p>}>
          <Page key={match.route.id} />
        </Suspense>
      </main>
    );
  }

  if (!account) return null;

  return (
    <AppLayout
      brand={brand}
      nav={nav}
      activePath={pathname}
      title={title}
      roleLabel={ROLE_LABELS[account.role]}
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
      <h1>Page not found</h1>
      <p>No page is registered for this address.</p>
    </section>
  );
}
