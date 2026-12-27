import { useEffect, useRef, useState } from "react";
import { Button } from "../../../shared/ui";
import type { MemberExportFormat } from "../api";

export interface ExportMenuProps {
  exporting: boolean;
  onExport: (format: MemberExportFormat) => void;
}

function DownloadIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-4 w-4"
      aria-hidden="true"
    >
      <path d="M12 3v12" />
      <path d="m7 10 5 5 5-5" />
      <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
    </svg>
  );
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className={open ? "h-4 w-4 rotate-180 transition" : "h-4 w-4 transition"}
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function CsvIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-4 w-4 shrink-0"
      aria-hidden="true"
    >
      <rect x="3.5" y="4.5" width="17" height="15" rx="1.5" />
      <path d="M3.5 9.5h17M3.5 14.5h17M9 9.5v10M15 9.5v10" />
    </svg>
  );
}

function PdfIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-4 w-4 shrink-0"
      aria-hidden="true"
    >
      <path d="M6 2.5h8L19 7v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-17.5a1 1 0 0 1 1-1Z" />
      <path d="M13.5 2.5V8H19" />
      <path d="M8.5 18.5c1.2-1.8 2.2-3.4 2.8-5.2l2.4 5.2" />
    </svg>
  );
}

const itemClassName =
  "flex w-full items-center gap-2 rounded-ui-sm px-3 py-2 text-left text-sm font-medium text-ui-text transition hover:bg-ui-surface-2";

/** "Export directory" split button: choose CSV or PDF for the filtered members. */
export function ExportMenu({ exporting, onExport }: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const firstItemRef = useRef<HTMLButtonElement>(null);

  function close(restoreFocus: boolean) {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  }

  useEffect(() => {
    if (!open) return;
    firstItemRef.current?.focus();

    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Node | null;
      if (target && !wrapperRef.current?.contains(target)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") close(true);
    }

    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function handleSelect(format: MemberExportFormat) {
    setOpen(false);
    onExport(format);
  }

  return (
    <div ref={wrapperRef} className="relative w-full sm:w-auto">
      <Button
        ref={triggerRef}
        variant="secondary"
        loading={exporting}
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="w-full sm:w-auto"
      >
        <span className="inline-flex items-center justify-center gap-2">
          <DownloadIcon />
          Export directory
          <ChevronIcon open={open} />
        </span>
      </Button>

      {open && (
        <div
          role="menu"
          aria-label="Export directory"
          className="absolute right-0 top-full z-50 mt-1 min-w-44 rounded-ui-md border border-ui-border bg-ui-surface p-1 shadow-ui-lg"
        >
          <button
            ref={firstItemRef}
            type="button"
            role="menuitem"
            onClick={() => handleSelect("csv")}
            className={itemClassName}
          >
            <CsvIcon />
            Download CSV
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => handleSelect("pdf")}
            className={itemClassName}
          >
            <PdfIcon />
            Download PDF
          </button>
        </div>
      )}
    </div>
  );
}

export default ExportMenu;
