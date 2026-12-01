import { useContext } from "react";
import { ToastContext } from "./toastContext";
import type { ToastApi } from "./toastContext";

/**
 * Show notifications from any component under <ToastProvider>.
 *
 *   const toast = useToast();
 *   toast.success("Member saved");
 *   toast.error("Could not save", { title: "Error", duration: 0 });
 */
export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) {
    throw new Error("useToast() must be used inside <ToastProvider>.");
  }
  return api;
}
