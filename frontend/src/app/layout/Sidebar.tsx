import type { ReactNode, Ref } from "react";
import { Link } from "../router/Link";
import { isPathActive } from "../router/matchPath";
import type { NavEntry } from "../routes/buildNav";
import { Avatar } from "./Avatar";
import { NavIcon } from "./icons";

export interface SidebarProps {
  /** id of the sidebar (the menu buttons point to it with aria-controls). */
  id: string;
  /** Logo and app name shown at the top. */
  brand: ReactNode;
  /** Club card under the logo. */
  club?: { name: string };
  /** The menu entries, already filtered for the user's role. */
  nav: readonly NavEntry[];
  /** Current address: the matching entry is marked as the current page. */
  activePath: string;
  /** Role badge and description shown under the menu ("Workspace access"). */
  access?: { badge: ReactNode; note?: string };
  accessLabel: string;
  /** Logged-in user shown at the bottom. */
  user?: { name: string; subtitle?: string };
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

/**
 * Sidebar: logo, club card, navigation, role information and the user.
 * On small screens the same element is the drawer opened by the menu buttons.
 * It only displays what it receives.
 */
export function Sidebar({
  id,
  brand,
  club,
  nav,
  activePath,
  access,
  accessLabel,
  user,
  open,
  onNavigate,
  navLabel,
  emptyLabel,
  ref,
}: SidebarProps) {
  return (
    <aside id={id} ref={ref} className={`app-sidebar${open ? " is-open" : ""}`}>
      <div className="app-sidebar__top">{brand}</div>

      {club && (
        <div className="app-club-card">
          <p className="app-club-card__name">{club.name}</p>
        </div>
      )}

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
                  aria-current={isPathActive(entry.to, activePath) ? "page" : undefined}
                  onClick={onNavigate}
                >
                  <NavIcon name={entry.icon} />
                  <span>{entry.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </nav>

      {access && (
        <div className="app-access">
          <p className="app-access__label">{accessLabel}</p>
          {access.badge}
          {access.note && <p className="app-access__note">{access.note}</p>}
        </div>
      )}

      {user && (
        <div className="app-user">
          <Avatar name={user.name} />
          <div className="app-user__text">
            <p className="app-user__name">{user.name}</p>
            {user.subtitle && <p className="app-user__subtitle">{user.subtitle}</p>}
          </div>
        </div>
      )}
    </aside>
  );
}
