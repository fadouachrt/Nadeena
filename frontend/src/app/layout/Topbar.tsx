import type { MouseEvent, ReactNode } from "react";
import { Button } from "../../shared/ui";
import { Avatar } from "./Avatar";
import { NavIcon } from "./icons";

export interface TopbarProps {
  /** Logo and name, shown on small screens (the sidebar is hidden there). */
  brand: ReactNode;
  /** First part of the breadcrumb, for example "Workspace". */
  workspaceLabel: string;
  /** Title of the current page (last part of the breadcrumb). */
  title?: string;
  /** Extra content at the end of the bar (for example a language switcher later). */
  end?: ReactNode;
  /** Logged-in user: his avatar is shown at the end of the bar on wide screens. */
  userName?: string;
  /** Small screens: toggles the sidebar drawer. */
  onMenuClick: (event: MouseEvent<HTMLElement>) => void;
  menuOpen: boolean;
  /** id of the sidebar the menu button controls. */
  menuControlsId: string;
  menuLabel: string;
}

/**
 * Top bar. Wide screens: breadcrumb on the left, extra content and the user's avatar on the
 * right. Small screens: logo on the left, extra content and the menu button on the right.
 */
export function Topbar({
  brand,
  workspaceLabel,
  title,
  end,
  userName,
  onMenuClick,
  menuOpen,
  menuControlsId,
  menuLabel,
}: TopbarProps) {
  return (
    <header className="app-topbar">
      <div className="app-topbar__brand">{brand}</div>

      <nav className="app-topbar__crumbs" aria-label="Breadcrumb">
        <ol>
          <li>{workspaceLabel}</li>
          {title && (
            <li aria-current="page">
              <span className="app-topbar__sep" aria-hidden="true">
                /
              </span>
              {title}
            </li>
          )}
        </ol>
      </nav>

      <div className="app-topbar__end">
        {end}
        {userName && (
          <span className="app-topbar__avatar">
            <Avatar name={userName} />
          </span>
        )}
        <Button
          variant="ghost"
          size="sm"
          className="app-topbar__menu"
          aria-label={menuLabel}
          aria-expanded={menuOpen}
          aria-controls={menuControlsId}
          onClick={onMenuClick}
        >
          <NavIcon name="menu" size={22} />
        </Button>
      </div>
    </header>
  );
}
