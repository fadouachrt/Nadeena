import { useEffect, useId, useRef, useState } from "react";
import type { MouseEvent, ReactNode } from "react";
import type { NavEntry } from "../routes/buildNav";
import { BottomNav } from "./BottomNav";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import "./app-layout.css";

/** Texts of the layout. English by default; a language feature can pass translations. */
export interface AppLayoutLabels {
  skipLink: string;
  workspace: string;
  workspaceAccess: string;
  openMenu: string;
  closeMenu: string;
  more: string;
  mainNavigation: string;
  quickNavigation: string;
  noMenuEntries: string;
}

const DEFAULT_LABELS: AppLayoutLabels = {
  skipLink: "Skip to main content",
  workspace: "Workspace",
  workspaceAccess: "Workspace access",
  openMenu: "Open menu",
  closeMenu: "Close menu",
  more: "More",
  mainNavigation: "Main navigation",
  quickNavigation: "Quick navigation",
  noMenuEntries: "No pages available.",
};

/** Same breakpoint as app-layout.css (56.25rem = 900px). */
const WIDE_SCREEN = "(min-width: 56.25rem)";

export interface AppLayoutProps {
  /** Logo and app name. */
  brand: ReactNode;
  /** Club card in the sidebar. */
  club?: { name: string };
  /** Menu entries (already filtered for the role). */
  nav: readonly NavEntry[];
  /** Current address, to mark the current menu entry. */
  activePath: string;
  /** Title of the current page (breadcrumb). */
  title?: string;
  /** Role badge and note under the menu. */
  access?: { badge: ReactNode; note?: string };
  /** Logged-in user (sidebar bottom and top bar avatar). */
  user?: { name: string; subtitle?: string };
  /** Extra content at the end of the top bar. */
  topbarEnd?: ReactNode;
  /** Texts of the layout, for translations. */
  labels?: Partial<AppLayoutLabels>;
  /** Text direction of the page ("ltr" or "rtl"). Defaults to the <html> dir attribute. */
  dir?: "ltr" | "rtl";
  /** The page. */
  children: ReactNode;
}

/**
 * Sidebar + top bar + main area (+ bottom tab bar on small screens). It knows nothing about
 * roles, routes or features: it only displays what it is given, so it can be reused as is.
 */
export function AppLayout({
  brand,
  club,
  nav,
  activePath,
  title,
  access,
  user,
  topbarEnd,
  labels,
  dir,
  children,
}: AppLayoutProps) {
  const text = { ...DEFAULT_LABELS, ...labels };
  const sidebarId = useId();
  const [menuOpen, setMenuOpen] = useState(false);
  const sidebarRef = useRef<HTMLElement>(null);
  /** The button that opened the drawer: it gets the focus back when the drawer closes. */
  const triggerRef = useRef<HTMLElement | null>(null);

  function toggleMenu(event: MouseEvent<HTMLElement>) {
    triggerRef.current = event.currentTarget;
    setMenuOpen((open) => !open);
  }

  // Drawer open: focus its first link and close it with the Esc key.
  useEffect(() => {
    if (!menuOpen) return;
    sidebarRef.current?.querySelector("a")?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen]);

  // Going back to a wide screen: the drawer state is no longer relevant.
  useEffect(() => {
    const query = window.matchMedia(WIDE_SCREEN);
    function handleChange(event: MediaQueryListEvent) {
      if (event.matches) setMenuOpen(false);
    }
    query.addEventListener("change", handleChange);
    return () => query.removeEventListener("change", handleChange);
  }, []);

  return (
    <div className="app-layout" dir={dir}>
      <a className="app-skip-link" href="#main-content">
        {text.skipLink}
      </a>

      <Sidebar
        id={sidebarId}
        ref={sidebarRef}
        brand={brand}
        club={club}
        nav={nav}
        activePath={activePath}
        access={access}
        accessLabel={text.workspaceAccess}
        user={user}
        open={menuOpen}
        onNavigate={() => setMenuOpen(false)}
        navLabel={text.mainNavigation}
        emptyLabel={text.noMenuEntries}
      />
      {menuOpen && <div className="app-overlay" aria-hidden="true" onClick={() => setMenuOpen(false)} />}

      <div className="app-main">
        <Topbar
          brand={brand}
          workspaceLabel={text.workspace}
          title={title}
          end={topbarEnd}
          userName={user?.name}
          onMenuClick={toggleMenu}
          menuOpen={menuOpen}
          menuControlsId={sidebarId}
          menuLabel={menuOpen ? text.closeMenu : text.openMenu}
        />
        <main id="main-content" className="app-content" tabIndex={-1}>
          {children}
        </main>
      </div>

      <BottomNav
        nav={nav}
        activePath={activePath}
        label={text.quickNavigation}
        moreLabel={text.more}
        menuControlsId={sidebarId}
        menuOpen={menuOpen}
        onMoreClick={toggleMenu}
      />
    </div>
  );
}
