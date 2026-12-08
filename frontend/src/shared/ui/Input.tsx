import { useId } from "react";
import type { ComponentProps, ReactNode } from "react";
import { Field } from "./Field";
import { getFieldIds } from "./fieldIds";

export interface InputProps extends Omit<ComponentProps<"input">, "size"> {
  /** Visible label (required: every field needs a label for accessibility). */
  label: ReactNode;
  /** Help text under the field. */
  hint?: ReactNode;
  /** Validation message. Marks the field invalid and replaces the hint. */
  error?: ReactNode;
  /** Extra class on the wrapper (`className` goes on the <input> itself). */
  fieldClassName?: string;
}

/**
 * Text field with label, hint and error message.
 *
 * Example:
 *   <Input label="Email" type="email" required error={errors.email} />
 */
export function Input({
  label,
  hint,
  error,
  fieldClassName,
  id,
  className,
  required,
  type = "text",
  "aria-describedby": ariaDescribedBy,
  ...rest
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const { hintId, errorId } = getFieldIds(inputId);
  const hasError = Boolean(error);

  const describedBy =
    [ariaDescribedBy, hasError ? errorId : hint ? hintId : undefined].filter(Boolean).join(" ") ||
    undefined;

  return (
    <Field
      id={inputId}
      label={label}
      required={required}
      hint={hint}
      error={error}
      className={fieldClassName}
    >
      <input
        {...rest}
        id={inputId}
        type={type}
        required={required}
        className={["ui-input", className ?? ""].filter(Boolean).join(" ")}
        aria-invalid={hasError || undefined}
        aria-describedby={describedBy}
      />
    </Field>
  );
}

export default Input;
