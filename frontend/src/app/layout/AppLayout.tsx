import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { NavEntry } from "../routes/buildNav";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import "./app-layout.css";

/** Texts of the layout. English by default; a language feature can pass translations. */
export interface AppLayoutLabels {
  skipLink: string;
  openMenu: string;
  closeMenu: string;
  mainNavigation: string;
  noMenuEntries: string;
}

const DEFAULT_LABELS: AppLayoutLabels = {
  skipLink: "Skip to main content",
  openMenu: "Open menu",
  closeMenu: "Close menu",
  mainNavigation: "Main navigation",
  noMenuEntries: "No pages available.",
};

/** Same breakpoint as app-layout.css (56.25rem = 900px). */
const WIDE_SCREEN = "(min-width: 56.25rem)";

export interface AppLayoutProps {
  /** Name of the app shown at the top of the sidebar. */
  brand: ReactNode;
  /** Menu entries (already filtered for the role). */
  nav: readonly NavEntry[];
  /** Current address, to mark the current menu entry. */
  activePath: string;
  /** Title shown in the top bar. */
  title?: string;
  roleLabel?: string;
  /** Extra content at the end of the top bar. */
  topbarEnd?: ReactNode;
  labels?: Partial<AppLayoutLabels>;
  /** The page. */
  children: ReactNode;
}

/**
 * Sidebar + top bar + main area. It knows nothing about roles, routes or
 * features: it only displays what it is given, so it can be reused as is.
 */
export function AppLayout({
  brand,
  nav,
  activePath,
  title,
  roleLabel,
  topbarEnd,
  labels,
  children,
}: AppLayoutProps) {
  const text = { ...DEFAULT_LABELS, ...labels };
  const sidebarId = useId();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);

  // Drawer open: focus its first link and close it with the Esc key.
  useEffect(() => {
    if (!menuOpen) return;
    sidebarRef.current?.querySelector("a")?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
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
    <div className="app-layout">
      <a className="app-skip-link" href="#main-content">
        {text.skipLink}
      </a>

      <Sidebar
        id={sidebarId}
        ref={sidebarRef}
        brand={brand}
        nav={nav}
        activePath={activePath}
        open={menuOpen}
        onNavigate={() => setMenuOpen(false)}
        navLabel={text.mainNavigation}
        emptyLabel={text.noMenuEntries}
      />
      {menuOpen && <div className="app-overlay" aria-hidden="true" onClick={() => setMenuOpen(false)} />}

      <div className="app-main">
        <Topbar
          title={title}
          roleLabel={roleLabel}
          end={topbarEnd}
          onMenuClick={() => setMenuOpen((open) => !open)}
          menuOpen={menuOpen}
          menuControlsId={sidebarId}
          menuLabel={menuOpen ? text.closeMenu : text.openMenu}
          menuButtonRef={menuButtonRef}
        />
        <main id="main-content" className="app-content" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}
