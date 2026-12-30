import { useState } from "react";
import type { Department } from "../../departments/types";
import {
  ADMIN_POSITIONS,
  DEPARTMENT_LEADER_POSITIONS,
  DEFAULT_EXPIRES_IN_HOURS,
  EXPIRY_OPTIONS,
} from "../components/InviteMemberDialog";
import type {
  CreatedInvitePreview,
  InviteFormField,
  InviteFormValues,
} from "../components/InviteMemberDialog";

/** Validation messages keyed by invite-form field. */
type InviteFormErrors = Partial<Record<InviteFormField, string>>;

/** Everything the invite dialog needs from the controller. */
export interface InviteMemberController {
  /** Whether the dialog is visible. */
  open: boolean;
  /** Current field values. */
  values: InviteFormValues;
  /** Validation messages per field. */
  errors: InviteFormErrors;
  /** Error from the server that applies to the whole dialog. */
  formError: string;
  /** True while the invite is being created. */
  isSubmitting: boolean;
  /** Set after a successful create: the dialog shows this link to share. */
  createdInvite: CreatedInvitePreview | null;
  /** Open the dialog with a fresh form. */
  handleOpen: () => void;
  /** Close the dialog. */
  handleClose: () => void;
  /** Update one field, resetting dependent fields when the role changes. */
  handleFieldChange: <K extends InviteFormField>(
    field: K,
    value: InviteFormValues[K],
  ) => void;
  /** Validate and create the invite. */
  handleSubmit: () => void;
}

/** A fresh invite form: Admin / General Secretary, 7-day link. */
const INITIAL_VALUES: InviteFormValues = {
  targetRole: "admin",
  targetPosition: "general_secretary",
  departmentId: "",
  expiresInHours: DEFAULT_EXPIRES_IN_HOURS,
};

/** Expiry select values the backend bounds allow (1 hour to 30 days). */
const ALLOWED_EXPIRY_VALUES = new Set(EXPIRY_OPTIONS.map((option) => option.value));

/**
 * Validate the invite form against the same role/position/department rules
 * the backend enforces on `POST /clubs/{club_id}/invites`.
 */
function validateInviteForm(
  values: InviteFormValues,
  departments: readonly Department[],
): InviteFormErrors {
  const errors: InviteFormErrors = {};

  if (!ALLOWED_EXPIRY_VALUES.has(values.expiresInHours)) {
    errors.expiresInHours = "Choose how long the link stays valid.";
  }

  if (values.targetRole === "admin") {
    if (!ADMIN_POSITIONS.includes(values.targetPosition)) {
      errors.targetPosition = "Admins must have an admin position.";
    }
    if (values.departmentId) {
      errors.departmentId = "Admins cannot belong to a department.";
    }
  } else if (values.targetRole === "department_leader") {
    if (!DEPARTMENT_LEADER_POSITIONS.includes(values.targetPosition)) {
      errors.targetPosition = "Department leaders must have a department position.";
    }
    if (!values.departmentId) {
      errors.departmentId = "Choose the invitee's department.";
    } else if (!departments.some((department) => department.id === values.departmentId)) {
      errors.departmentId = "Choose a department in this club.";
    }
  } else {
    errors.targetRole = "Choose a role.";
  }

  return errors;
}

/**
 * Invite-member controller, used by the members page dialog.
 *
 * FRONTEND-ONLY STAGE: creating the invite is stubbed. The submit logs the
 * payload it will send and shows a mock created link so the flow can be
 * reviewed. The linking stage replaces the `console.log` with the real
 * authorized `POST /clubs/{club_id}/invites` call.
 *
 * @param departments - Departments of the signed-in admin's club, for the
 *   department select and its validation.
 */
export function useInviteMemberController(
  departments: readonly Department[],
): InviteMemberController {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<InviteFormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<InviteFormErrors>({});
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdInvite, setCreatedInvite] = useState<CreatedInvitePreview | null>(null);

  function handleOpen() {
    setValues(INITIAL_VALUES);
    setErrors({});
    setFormError("");
    setCreatedInvite(null);
    setOpen(true);
  }

  function handleClose() {
    if (isSubmitting) return;
    setOpen(false);
  }

  /** Update one field; switching role resets the dependent choices. */
  function handleFieldChange<K extends InviteFormField>(
    field: K,
    value: InviteFormValues[K],
  ) {
    setValues((previous) => {
      const next = { ...previous, [field]: value };
      if (field === "targetRole") {
        if (value === "admin") {
          next.targetPosition = "general_secretary";
          next.departmentId = "";
        } else if (value === "department_leader") {
          next.targetPosition = "department_leader";
          next.departmentId = "";
        }
      }
      return next;
    });
    setErrors((previous) => {
      const next = { ...previous };
      delete next[field];
      if (field === "targetRole") {
        delete next.targetPosition;
        delete next.departmentId;
      }
      return next;
    });
    setFormError("");
  }

  /** Validate and create the invite (stubbed until linking). */
  function handleSubmit() {
    if (isSubmitting) return;

    const nextErrors = validateInviteForm(values, departments);
    setErrors(nextErrors);
    setFormError("");
    if (Object.keys(nextErrors).length > 0) return;

    const expiresInHours = Number(values.expiresInHours);
    setIsSubmitting(true);
    console.log("called functionality: create invite", {
      target_role: values.targetRole,
      target_position: values.targetPosition,
      department_id: values.departmentId || null,
      expires_in_hours: expiresInHours,
    });
    setCreatedInvite({
      inviteUrl: `${window.location.origin}/join?token=demo-token`,
      inviteCode: "DEMO1234ABCD",
      expiresAt: new Date(Date.now() + expiresInHours * 60 * 60 * 1000).toISOString(),
    });
    setIsSubmitting(false);
  }

  return {
    open,
    values,
    errors,
    formError,
    isSubmitting,
    createdInvite,
    handleOpen,
    handleClose,
    handleFieldChange,
    handleSubmit,
  };
}

export default useInviteMemberController;
