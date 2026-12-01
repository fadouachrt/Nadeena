import type { ReactNode, Ref } from "react";
import { Link } from "../router/Link";
import type { NavEntry } from "../routes/buildNav";

export interface SidebarProps {
  /** id of the sidebar (the menu button points to it with aria-controls). */
  id: string;
  /** Name of the app shown at the top. */
  brand: ReactNode;
  /** The menu entries, already filtered for the user's role. */
  nav: readonly NavEntry[];
  /** Current address: the matching entry is marked as the current page. */
  activePath: string;
  /** Small screens: whether the drawer is open. */
  open: boolean;
  /** Called after a menu link is clicked (to close the drawer). */
  onNavigate: () => void;
  /** Accessible name of the navigation. */
  navLabel: string;
  /** Text shown when the user has no menu entry. */
  emptyLabel: string;
  ref?: Ref<HTMLElement>;
}

/** The entry is current for its own address and any address below it. */
function isActive(to: string, activePath: string): boolean {
  return activePath === to || activePath.startsWith(to + "/");
}

/** Sidebar navigation. It only displays the entries it receives. */
export function Sidebar({ id, brand, nav, activePath, open, onNavigate, navLabel, emptyLabel, ref }: SidebarProps) {
  return (
    <aside id={id} ref={ref} className={`app-sidebar${open ? " is-open" : ""}`}>
      <div className="app-sidebar__brand">{brand}</div>
      <nav className="app-sidebar__nav" aria-label={navLabel}>
        {nav.length === 0 ? (
          <p className="app-sidebar__empty">{emptyLabel}</p>
        ) : (
          <ul className="app-sidebar__list">
            {nav.map((entry) => (
              <li key={entry.id}>
                <Link
                  to={entry.to}
                  className="app-sidebar__link"
                  aria-current={isActive(entry.to, activePath) ? "page" : undefined}
                  onClick={onNavigate}
                >
                  {entry.label}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </nav>
    </aside>
  );
}
