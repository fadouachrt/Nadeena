import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { ToastContext } from "./toastContext";
import type { ToastApi, ToastOptions, ToastTone } from "./toastContext";

interface ToastData {
  id: number;
  tone: ToastTone;
  message: string;
  title?: string;
  duration: number;
}

const ICONS: Record<ToastTone, string> = {
  success: "✓",
  error: "!",
  warning: "!",
  info: "i",
};

/** Errors and warnings stay longer than the other tones. */
const DEFAULT_DURATION: Record<ToastTone, number> = {
  success: 5000,
  info: 5000,
  warning: 8000,
  error: 8000,
};

interface ToastItemProps {
  toast: ToastData;
  closeLabel: string;
  onDismiss: (id: number) => void;
}

function ToastItem({ toast, closeLabel, onDismiss }: ToastItemProps) {
  // The timer pauses while the mouse is over the toast or it has keyboard focus.
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || toast.duration <= 0) return;
    const timer = window.setTimeout(() => onDismiss(toast.id), toast.duration);
    return () => window.clearTimeout(timer);
  }, [paused, toast.id, toast.duration, onDismiss]);

  // "alert" interrupts screen readers, "status" waits politely.
  const role = toast.tone === "error" || toast.tone === "warning" ? "alert" : "status";

  return (
    <div
      className={`ui-toast ui-toast--${toast.tone}`}
      role={role}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span className="ui-toast__icon" aria-hidden="true">
        {ICONS[toast.tone]}
      </span>
      <div className="ui-toast__content">
        {toast.title && <p className="ui-toast__title">{toast.title}</p>}
        <p className="ui-toast__message">{toast.message}</p>
      </div>
      <button
        type="button"
        className="ui-toast__close"
        aria-label={closeLabel}
        onClick={() => onDismiss(toast.id)}
      >
        <span aria-hidden="true">×</span>
      </button>
    </div>
  );
}

export interface ToastProviderProps {
  children: ReactNode;
  /** Maximum number of toasts on screen; the oldest is removed first. Default: 5. */
  maxToasts?: number;
  /** Accessible name of the notifications area. Default: "Notifications". */
  regionLabel?: string;
  /** Accessible name of the close buttons. Default: "Dismiss notification". */
  closeLabel?: string;
}

/**
 * Put it once near the root of the app. Components below it call `useToast()`.
 */
export function ToastProvider({
  children,
  maxToasts = 5,
  regionLabel = "Notifications",
  closeLabel = "Dismiss notification",
}: ToastProviderProps) {
  const [toasts, setToasts] = useState<ToastData[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const dismissAll = useCallback(() => setToasts([]), []);

  const show = useCallback(
    (tone: ToastTone, message: string, options: ToastOptions = {}) => {
      const id = nextId.current++;
      const toast: ToastData = {
        id,
        tone,
        message,
        title: options.title,
        duration: options.duration ?? DEFAULT_DURATION[tone],
      };
      setToasts((current) => [...current, toast].slice(-maxToasts));
      return id;
    },
    [maxToasts],
  );

  const api = useMemo<ToastApi>(
    () => ({
      show,
      success: (message, options) => show("success", message, options),
      error: (message, options) => show("error", message, options),
      warning: (message, options) => show("warning", message, options),
      info: (message, options) => show("info", message, options),
      dismiss,
      dismissAll,
    }),
    [show, dismiss, dismissAll],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="ui-toast-viewport" role="region" aria-label={regionLabel}>
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} closeLabel={closeLabel} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export default ToastProvider;
