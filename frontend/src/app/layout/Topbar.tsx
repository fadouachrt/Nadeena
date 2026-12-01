import type { ReactNode, Ref } from "react";
import { Button } from "../../shared/ui";

export interface TopbarProps {
  /** Title of the current page. */
  title?: string;
  /** Text of the role badge (for example "Admin"). */
  roleLabel?: string;
  /** Extra content at the end of the bar (for example a language switcher later). */
  end?: ReactNode;
  /** Small screens: toggles the sidebar drawer. */
  onMenuClick: () => void;
  menuOpen: boolean;
  /** id of the sidebar the menu button controls. */
  menuControlsId: string;
  menuLabel: string;
  menuButtonRef?: Ref<HTMLButtonElement>;
}

/** Top bar: menu button (small screens), page title and user area. */
export function Topbar({
  title,
  roleLabel,
  end,
  onMenuClick,
  menuOpen,
  menuControlsId,
  menuLabel,
  menuButtonRef,
}: TopbarProps) {
  return (
    <header className="app-topbar">
      <Button
        ref={menuButtonRef}
        variant="ghost"
        size="sm"
        className="app-topbar__menu"
        aria-label={menuLabel}
        aria-expanded={menuOpen}
        aria-controls={menuControlsId}
        onClick={onMenuClick}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" focusable="false">
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </Button>
      <div className="app-topbar__title">{title}</div>
      <div className="app-topbar__end">
        {end}
        {roleLabel && <span className="app-topbar__role">{roleLabel}</span>}
      </div>
    </header>
  );
}
