import { createContext } from "react";

export type ToastTone = "success" | "error" | "warning" | "info";

export interface ToastOptions {
  /** Optional bold title above the message. */
  title?: string;
  /** Milliseconds before it disappears. 0 = stays until closed. */
  duration?: number;
}

/** What `useToast()` returns. */
export interface ToastApi {
  /** Show a toast of any tone. Returns its id. */
  show: (tone: ToastTone, message: string, options?: ToastOptions) => number;
  success: (message: string, options?: ToastOptions) => number;
  error: (message: string, options?: ToastOptions) => number;
  warning: (message: string, options?: ToastOptions) => number;
  info: (message: string, options?: ToastOptions) => number;
  /** Remove one toast by id. */
  dismiss: (id: number) => void;
  /** Remove all toasts. */
  dismissAll: () => void;
}

/** Internal: the Toast provider fills it, `useToast()` reads it. */
export const ToastContext = createContext<ToastApi | null>(null);
