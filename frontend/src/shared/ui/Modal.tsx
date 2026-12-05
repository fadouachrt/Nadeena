import { useEffect, useId, useRef } from "react";
import type { MouseEvent, ReactNode } from "react";
import { Button } from "./Button";

export interface ModalProps {
  /** Whether the modal is visible. You own this state. */
  open: boolean;
  /** Called when the user asks to close (Esc key, close button, backdrop click). */
  onClose: () => void;
  /** Title (required: it names the dialog for screen readers). */
  title: ReactNode;
  /** Optional short explanation under the title. */
  description?: ReactNode;
  /** Main content. It is only mounted while the modal is open. */
  children?: ReactNode;
  /** Buttons area at the bottom, usually <Button>s. */
  footer?: ReactNode;
  /** Width of the modal. Default: "md". */
  size?: "sm" | "md" | "lg";
  /** Close when the dark backdrop is clicked. Default: true. */
  closeOnBackdropClick?: boolean;
  /** Accessible name of the "×" button. Default: "Close". */
  closeLabel?: string;
  className?: string;
}

/**
 * Dialog built on the native <dialog> element: the browser handles the
 * focus trap, the Esc key and the inert page behind it.
 *
 * Example:
 *   <Modal open={open} onClose={() => setOpen(false)} title="Delete member"
 *          footer={<Button onClick={confirm}>Delete</Button>}>
 *     Are you sure?
 *   </Modal>
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
  closeOnBackdropClick = true,
  closeLabel = "Close",
  className,
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  // Keep the latest values for the native "close" event listener below.
  const openRef = useRef(open);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    openRef.current = open;
    onCloseRef.current = onClose;
  });

  // Open / close the native dialog when the `open` prop changes.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // The browser fires "close" after Esc. If the parent has not closed yet, tell it.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    function handleClose() {
      if (openRef.current) onCloseRef.current();
    }
    dialog.addEventListener("close", handleClose);
    return () => dialog.removeEventListener("close", handleClose);
  }, []);

  // A click whose target is the <dialog> itself happened on the backdrop.
  function handleClick(event: MouseEvent<HTMLDialogElement>) {
    if (closeOnBackdropClick && event.target === event.currentTarget) onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      className={["ui-modal", `ui-modal--${size}`, className ?? ""].filter(Boolean).join(" ")}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onClick={handleClick}
    >
      {open && (
        <>
          <div className="ui-modal__header">
            <div>
              <h2 className="ui-modal__title" id={titleId}>
                {title}
              </h2>
              {description && (
                <p className="ui-modal__description" id={descriptionId}>
                  {description}
                </p>
              )}
            </div>
            <Button variant="ghost" size="sm" aria-label={closeLabel} onClick={onClose}>
              <span aria-hidden="true">×</span>
            </Button>
          </div>
          <div className="ui-modal__body">{children}</div>
          {footer && <div className="ui-modal__footer">{footer}</div>}
        </>
      )}
    </dialog>
  );
}

export default Modal;
