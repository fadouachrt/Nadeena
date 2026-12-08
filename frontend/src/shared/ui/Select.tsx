import { useId } from "react";
import type { ComponentProps, ReactNode } from "react";
import { Field } from "./Field";
import { getFieldIds } from "./fieldIds";

export interface SelectOption {
  /** Value sent with the form (for example an id or an enum value). */
  value: string;
  /** Text shown to the user. */
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends Omit<ComponentProps<"select">, "children" | "size"> {
  label: ReactNode;
  /** The choices. */
  options: readonly SelectOption[];
  /** Text of an empty first choice, for example "Choose a department". */
  placeholder?: string;
  hint?: ReactNode;
  /** Validation message. Marks the field invalid and replaces the hint. */
  error?: ReactNode;
  /** Extra class on the wrapper (`className` goes on the <select> itself). */
  fieldClassName?: string;
}

/**
 * Native <select> with label, hint and error message.
 *
 * Example:
 *   <Select label="Department" options={options} placeholder="Choose one"
 *           value={value} onChange={(e) => setValue(e.target.value)} />
 */
export function Select({
  label,
  options,
  placeholder,
  hint,
  error,
  fieldClassName,
  id,
  className,
  required,
  value,
  defaultValue,
  "aria-describedby": ariaDescribedBy,
  ...rest
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const { hintId, errorId } = getFieldIds(selectId);
  const hasError = Boolean(error);

  const describedBy =
    [ariaDescribedBy, hasError ? errorId : hint ? hintId : undefined].filter(Boolean).join(" ") ||
    undefined;

  // With a placeholder, an uncontrolled select must start on the empty choice.
  const initialValue =
    value === undefined && defaultValue === undefined && placeholder !== undefined
      ? ""
      : defaultValue;

  return (
    <Field
      id={selectId}
      label={label}
      required={required}
      hint={hint}
      error={error}
      className={fieldClassName}
    >
      <div className="ui-select-wrap">
        <select
          {...rest}
          id={selectId}
          required={required}
          {...(value !== undefined ? { value } : { defaultValue: initialValue })}
          className={["ui-select", className ?? ""].filter(Boolean).join(" ")}
          aria-invalid={hasError || undefined}
          aria-describedby={describedBy}
        >
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((option) => (
            <option key={option.value} value={option.value} disabled={option.disabled}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    </Field>
  );
}

export default Select;
