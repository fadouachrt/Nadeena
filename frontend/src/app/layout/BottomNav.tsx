import type { MouseEvent } from "react";
import { Link } from "../router/Link";
import { isPathActive } from "../router/matchPath";
import type { NavEntry } from "../routes/buildNav";
import { NavIcon } from "./icons";

export interface BottomNavProps {
  /** All menu entries; the ones marked `mobileTab` (max 3) become tabs. */
  nav: readonly NavEntry[];
  activePath: string;
  /** Accessible name of the tab bar. */
  label: string;
  moreLabel: string;
  /** id of the sidebar drawer the "More" tab opens. */
  menuControlsId: string;
  menuOpen: boolean;
  onMoreClick: (event: MouseEvent<HTMLElement>) => void;
}

const MAX_TABS = 3;

/** Bottom tab bar of small screens: up to 3 main pages and a "More" tab that opens the full menu. */
export function BottomNav({ nav, activePath, label, moreLabel, menuControlsId, menuOpen, onMoreClick }: BottomNavProps) {
  const flagged = nav.filter((entry) => entry.mobileTab);
  const tabs = (flagged.length > 0 ? flagged : nav).slice(0, MAX_TABS);
  const onATab = tabs.some((entry) => isPathActive(entry.to, activePath));

  return (
    <nav className="app-bottom-nav" aria-label={label}>
      <ul>
        {tabs.map((entry) => (
          <li key={entry.id}>
            <Link
              to={entry.to}
              className="app-bottom-nav__item"
              aria-current={isPathActive(entry.to, activePath) ? "page" : undefined}
            >
              <NavIcon name={entry.icon} size={22} />
              <span>{entry.shortLabel}</span>
            </Link>
          </li>
        ))}
        <li>
          <button
            type="button"
            className={`app-bottom-nav__item${!onATab ? " is-current" : ""}`}
            aria-expanded={menuOpen}
            aria-controls={menuControlsId}
            onClick={onMoreClick}
          >
            <NavIcon name="menu" size={22} />
            <span>{moreLabel}</span>
          </button>
        </li>
      </ul>
    </nav>
  );
}
