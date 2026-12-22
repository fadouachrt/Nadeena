import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Button, Field, Input, Modal } from "../../../shared/ui";
import type { DepartmentPayload } from "../api";
import type { Department, DepartmentFormValues } from "../types";

export interface DepartmentFormModalProps {
  open: boolean;
  /** Department being edited, or null when creating a new one. */
  department: Department | null;
  isSubmitting: boolean;
  formError: string;
  onClose: () => void;
  onSubmit: (values: DepartmentPayload) => void;
}

const DEFAULT_COLOR = "#3B82F6";
const COLOR_PATTERN = /^#[0-9A-Fa-f]{6}$/;

function initialValues(department: Department | null): DepartmentFormValues {
  return {
    name: department?.name ?? "",
    description: department?.description ?? "",
    calendar_color: department?.color ?? DEFAULT_COLOR,
  };
}

/** Modal used to create or edit a department through the backend API. */
export function DepartmentFormModal({
  open,
  department,
  isSubmitting,
  formError,
  onClose,
  onSubmit,
}: DepartmentFormModalProps) {
  const [values, setValues] = useState<DepartmentFormValues>(() => initialValues(department));
  const [errors, setErrors] = useState<Partial<Record<keyof DepartmentFormValues, string>>>({});

  useEffect(() => {
    if (open) {
      setValues(initialValues(department));
      setErrors({});
    }
  }, [open, department]);

  const editing = department !== null;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = values.name.trim();
    const nextErrors: typeof errors = {};

    if (!name) {
      nextErrors.name = "Enter a department name.";
    } else if (name.length > 100) {
      nextErrors.name = "Name must be 100 characters or fewer.";
    }
    if (!COLOR_PATTERN.test(values.calendar_color.trim())) {
      nextErrors.calendar_color = "Choose a hex color like #3B82F6.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    onSubmit({
      name,
      description: values.description.trim() || null,
      calendar_color: values.calendar_color.trim().toUpperCase(),
    });
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? "Edit department" : "Create department"}
      description={
        editing
          ? "Update the department name, description, or calendar color."
          : "Add a new team to this club."
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form="department-form" loading={isSubmitting}>
            {editing ? "Save changes" : "Create department"}
          </Button>
        </>
      }
    >
      <form id="department-form" onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        <Input
          label="Name"
          required
          value={values.name}
          onChange={(event) => setValues((prev) => ({ ...prev, name: event.target.value }))}
          placeholder="e.g. External Relations"
          maxLength={100}
          error={errors.name}
        />

        <Field id="department-description" label="Description">
          <textarea
            id="department-description"
            className="ui-input"
            rows={3}
            value={values.description}
            onChange={(event) =>
              setValues((prev) => ({ ...prev, description: event.target.value }))
            }
            placeholder="What does this department handle?"
            style={{ resize: "vertical" }}
          />
        </Field>

        <Field
          id="department-color"
          label="Calendar color"
          hint={values.calendar_color.toUpperCase()}
          error={errors.calendar_color}
        >
          <input
            id="department-color"
            type="color"
            className="ui-input"
            value={COLOR_PATTERN.test(values.calendar_color) ? values.calendar_color : DEFAULT_COLOR}
            onChange={(event) =>
              setValues((prev) => ({ ...prev, calendar_color: event.target.value }))
            }
            style={{ height: "2.75rem", padding: "0.25rem", cursor: "pointer" }}
          />
        </Field>

        {formError && (
          <p role="alert" className="text-sm font-medium text-ui-danger">
            {formError}
          </p>
        )}
      </form>
    </Modal>
  );
}

export default DepartmentFormModal;
