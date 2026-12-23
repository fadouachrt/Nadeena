import { useEffect, useRef, useState } from "react";
import type { Member } from "../types";

export interface MemberActionsMenuProps {
  member: Member;
  onDelete: (member: Member) => void;
}

const MENU_WIDTH = 208;
const MENU_HEIGHT_ESTIMATE = 56;

function EllipsisIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden="true">
      <circle cx="5" cy="12" r="1.8" />
      <circle cx="12" cy="12" r="1.8" />
      <circle cx="19" cy="12" r="1.8" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-4 w-4 shrink-0"
      aria-hidden="true"
    >
      <path d="M4 7h16" />
      <path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
      <path d="M6 7l1 13h10l1-13" />
      <path d="M10 11v6M14 11v6" />
    </svg>
  );
}

/**
 * "…" dropdown for one member row. Positioned fixed from the trigger's rect
 * (right-aligned, flipping above near the viewport bottom) so the desktop
 * table's scrollable wrapper cannot clip it.
 */
export function MemberActionsMenu({ member, onDelete }: MemberActionsMenuProps) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const itemRef = useRef<HTMLButtonElement>(null);

  function close(restoreFocus: boolean) {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  }

  function openMenu() {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const below = rect.bottom + 4;
    const top =
      below + MENU_HEIGHT_ESTIMATE > window.innerHeight
        ? rect.top - MENU_HEIGHT_ESTIMATE - 4
        : below;
    const left = Math.min(
      Math.max(8, rect.right - MENU_WIDTH),
      Math.max(8, window.innerWidth - MENU_WIDTH - 8),
    );
    setPosition({ top, left });
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    itemRef.current?.focus();

    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Node | null;
      if (
        target &&
        !menuRef.current?.contains(target) &&
        !triggerRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") close(true);
    }

    function handleDismiss() {
      setOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleDismiss, true);
    window.addEventListener("resize", handleDismiss);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleDismiss, true);
      window.removeEventListener("resize", handleDismiss);
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => (open ? close(false) : openMenu())}
        aria-label={`Actions for ${member.fullName}`}
        aria-haspopup="menu"
        aria-expanded={open}
        className="grid h-9 w-9 shrink-0 place-items-center rounded-ui-md text-ui-text-muted transition hover:bg-ui-surface-2 hover:text-ui-text"
      >
        <EllipsisIcon />
      </button>

      {open && position && (
        <div
          ref={menuRef}
          role="menu"
          aria-label={`Actions for ${member.fullName}`}
          style={{ position: "fixed", top: position.top, left: position.left }}
          className="z-50 min-w-52 rounded-ui-md border border-ui-border bg-ui-surface p-1 shadow-ui-lg"
        >
          <button
            ref={itemRef}
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onDelete(member);
            }}
            className="flex w-full items-center gap-2 rounded-ui-sm px-3 py-2 text-left text-sm font-medium text-ui-danger transition hover:bg-ui-tone-danger-bg"
          >
            <TrashIcon />
            Delete user
          </button>
        </div>
      )}
    </>
  );
}

export default MemberActionsMenu;
