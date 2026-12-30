import { useEffect, useId, useState } from "react";
import type { FormEvent } from "react";
import type { ClubPosition, Role } from "../../../app/session";
import { Button, Input, Modal, Select } from "../../../shared/ui";
import type { SelectOption } from "../../../shared/ui";
import type { Department } from "../../departments/types";

/** Values of the admin invite form. Expiry stays a select value ("168")
 *  until submit, where the controller converts it to hours. */
export interface InviteFormValues {
  targetRole: Role;
  targetPosition: ClubPosition;
  /** Department id for department-leader invites; "" means none chosen. */
  departmentId: string;
  /** One of EXPIRY_OPTIONS values, as a string. */
  expiresInHours: string;
}

/** Names of the fields, used for validation errors and the change handler. */
export type InviteFormField = keyof InviteFormValues;

/** The invite as shown after a successful create: the link to share. */
export interface CreatedInvitePreview {
  inviteUrl: string;
  inviteCode: string;
  /** ISO timestamp; formatted for display by the dialog. */
  expiresAt: string;
}

/** Positions an Admin invitee may hold (full club administration). */
export const ADMIN_POSITIONS: readonly ClubPosition[] = [
  "president",
  "vice_president",
  "general_secretary",
];

/** Positions a department-scoped invitee may hold (own department only). */
export const DEPARTMENT_LEADER_POSITIONS: readonly ClubPosition[] = [
  "department_leader",
  "co_manager",
];

/** Role choices in the dialog. */
export const ROLE_OPTIONS: readonly SelectOption[] = [
  { value: "admin", label: "Admin" },
  { value: "department_leader", label: "Department leader" },
];

/** Lifetime choices; values are hours, matching the backend field. */
export const EXPIRY_OPTIONS: readonly SelectOption[] = [
  { value: "24", label: "24 hours" },
  { value: "72", label: "3 days" },
  { value: "168", label: "7 days" },
  { value: "720", label: "30 days" },
];

/** The default lifetime choice: 7 days. */
export const DEFAULT_EXPIRES_IN_HOURS = "168";

/** Human titles for the position choices. */
const POSITION_LABELS: Record<ClubPosition, string> = {
  president: "President",
  vice_president: "Vice President",
  general_secretary: "General Secretary",
  department_leader: "Department Leader",
  co_manager: "Co-manager",
};

export interface InviteMemberDialogProps {
  /** Whether the dialog is visible. */
  open: boolean;
  /** Current field values. */
  values: InviteFormValues;
  /** Validation messages per field. */
  errors?: Partial<Record<InviteFormField, string>>;
  /** Error from the server that applies to the whole dialog. */
  formError?: string;
  /** Departments the invitee can be assigned to (department-leader invites). */
  departments: readonly Department[];
  /** True while the invite is being created. */
  isSubmitting?: boolean;
  /** Set after a successful create: shows the shareable link instead of the form. */
  createdInvite?: CreatedInvitePreview | null;
  /** Update one field. */
  onFieldChange: <K extends InviteFormField>(
    field: K,
    value: InviteFormValues[K],
  ) => void;
  /** Validate and create the invite. */
  onSubmit: () => void;
  /** Close the dialog. */
  onClose: () => void;
}

/** Format an ISO expiry for the success panel, tolerating bad input. */
function formatExpiry(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * Admin dialog that creates a single-use invite link for the club.
 *
 * The form mirrors the backend rules: admins never belong to a department,
 * department leaders always do. After creation it swaps to a success panel
 * showing the one-time link to copy and share.
 */
export function InviteMemberDialog({
  open,
  values,
  errors = {},
  formError = "",
  departments,
  isSubmitting = false,
  createdInvite = null,
  onFieldChange,
  onSubmit,
  onClose,
}: InviteMemberDialogProps) {
  const formId = useId();
  const [copied, setCopied] = useState(false);

  // The copy feedback belongs to one link; reset it for the next invite.
  useEffect(() => {
    setCopied(false);
  }, [createdInvite?.inviteUrl]);

  const isDepartmentLeader = values.targetRole === "department_leader";
  const positionOptions: SelectOption[] = (
    isDepartmentLeader ? DEPARTMENT_LEADER_POSITIONS : ADMIN_POSITIONS
  ).map((position) => ({ value: position, label: POSITION_LABELS[position] }));
  const departmentOptions: SelectOption[] = departments.map((department) => ({
    value: department.id,
    label: department.name,
  }));

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  async function handleCopyLink() {
    if (!createdInvite) return;
    try {
      await navigator.clipboard.writeText(createdInvite.inviteUrl);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Invite a member"
      description="Create a one-time link you can share with the person you want to invite."
      footer={
        createdInvite ? (
          <Button onClick={onClose}>Done</Button>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" form={formId} loading={isSubmitting}>
              Create invite link
            </Button>
          </>
        )
      }
    >
      {createdInvite ? (
        <div className="space-y-4">
          <p className="text-sm text-ui-text-muted">
            Share this link with your invitee. It works once and expires on{" "}
            <span className="font-semibold text-ui-text">
              {formatExpiry(createdInvite.expiresAt)}
            </span>
            .
          </p>

          <Input
            label="Invitation link"
            hint="The invite code is for reference only."
            readOnly
            value={createdInvite.inviteUrl}
            onFocus={(event) => event.currentTarget.select()}
          />

          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" size="sm" onClick={() => void handleCopyLink()}>
              {copied ? "Copied" : "Copy link"}
            </Button>
            {copied && (
              <span role="status" className="text-sm text-ui-text-muted">
                Link copied to clipboard.
              </span>
            )}
          </div>
        </div>
      ) : (
        <form id={formId} noValidate onSubmit={handleSubmit} className="space-y-5">
          <Select
            label="Role"
            required
            options={ROLE_OPTIONS}
            value={values.targetRole}
            error={errors.targetRole}
            onChange={(event) => onFieldChange("targetRole", event.target.value as Role)}
          />

          <Select
            label="Position"
            required
            options={positionOptions}
            value={values.targetPosition}
            error={errors.targetPosition}
            onChange={(event) =>
              onFieldChange("targetPosition", event.target.value as ClubPosition)
            }
          />

          {isDepartmentLeader && (
            <Select
              label="Department"
              required
              placeholder="Choose a department"
              options={departmentOptions}
              value={values.departmentId}
              error={errors.departmentId}
              hint={
                departments.length === 0
                  ? "No departments yet — create one before inviting a department leader."
                  : undefined
              }
              onChange={(event) => onFieldChange("departmentId", event.target.value)}
            />
          )}

          <Select
            label="Link expires after"
            required
            options={EXPIRY_OPTIONS}
            value={values.expiresInHours}
            error={errors.expiresInHours}
            onChange={(event) => onFieldChange("expiresInHours", event.target.value)}
          />

          {formError && (
            <p
              role="alert"
              className="rounded-ui-md bg-ui-tone-danger-bg px-4 py-3 text-sm leading-relaxed text-ui-tone-danger-fg"
            >
              {formError}
            </p>
          )}
        </form>
      )}
    </Modal>
  );
}

export default InviteMemberDialog;
