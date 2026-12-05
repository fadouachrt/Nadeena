import type { ReactNode } from "react";
import { getFieldIds } from "./fieldIds";

export interface FieldProps {
  /** id of the form control inside (the label points to it). */
  id: string;
  label: ReactNode;
  /** Shows a "*" next to the label. Set it together with the native `required`. */
  required?: boolean;
  /** Help text shown under the control. */
  hint?: ReactNode;
  /** Validation message. When set, it replaces the hint. */
  error?: ReactNode;
  /** Extra class on the wrapper. */
  className?: string;
  /** The form control (<input>, <select>, ...). */
  children: ReactNode;
}

/**
 * Label + control + hint/error. Used by Input and Select; use it directly to
 * build other form controls (textarea, date, ...) with the same look.
 */
export function Field({ id, label, required, hint, error, className, children }: FieldProps) {
  const { hintId, errorId } = getFieldIds(id);
  const hasError = Boolean(error);

  return (
    <div className={["ui-field", className ?? ""].filter(Boolean).join(" ")}>
      <label className="ui-field__label" htmlFor={id}>
        {label}
        {required && (
          <span className="ui-field__required" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {hasError ? (
        <p className="ui-field__error" id={errorId}>
          {error}
        </p>
      ) : (
        hint && (
          <p className="ui-field__hint" id={hintId}>
            {hint}
          </p>
        )
      )}
    </div>
  );
}
