import { Button, Table } from "../../../shared/ui";
import type { TableColumn } from "../../../shared/ui";
import type { Invitation } from "../types";

export interface InvitationTableProps {
  invitations: readonly Invitation[];
  loading?: boolean;
  onRevokeInvitation: (invitation: Invitation) => void;
}

function Header({ children }: { children: string }) {
  return (
    <span className="text-xs font-semibold uppercase tracking-wider">{children}</span>
  );
}

/** Desktop pending-invitations table built on the shared Table component. */
export function InvitationTable({
  invitations,
  loading = false,
  onRevokeInvitation,
}: InvitationTableProps) {
  const columns: readonly TableColumn<Invitation>[] = [
    {
      key: "code",
      header: <Header>Code</Header>,
      cell: (invitation) => (
        <span className="font-medium tracking-wide text-ui-text">{invitation.code}</span>
      ),
    },
    {
      key: "role",
      header: <Header>Role</Header>,
      cell: (invitation) => (
        <span className="text-ui-text-muted">{invitation.role}</span>
      ),
    },
    {
      key: "department",
      header: <Header>Department</Header>,
      cell: (invitation) => (
        <span className="text-ui-text-muted">{invitation.department ?? "No department"}</span>
      ),
    },
    {
      key: "createdBy",
      header: <Header>Created by</Header>,
      cell: (invitation) => (
        <span className="text-ui-text-muted">{invitation.createdBy ?? "Unknown"}</span>
      ),
    },
    {
      key: "createdAt",
      header: <Header>Created</Header>,
      cell: (invitation) => (
        <span className="text-ui-text-muted">{invitation.createdAt}</span>
      ),
    },
    {
      key: "expiresAt",
      header: <Header>Expires</Header>,
      cell: (invitation) => (
        <span className="text-ui-text-muted">{invitation.expiresAt}</span>
      ),
    },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "end",
      cell: (invitation) => (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onRevokeInvitation(invitation)}
        >
          Revoke
        </Button>
      ),
    },
  ];

  return (
    <Table
      columns={columns}
      rows={invitations}
      getRowKey={(invitation) => invitation.id}
      caption="Pending invitations"
      hideCaption
      emptyMessage="No pending invitations."
      loading={loading}
      loadingMessage="Loading invitations…"
    />
  );
}

export interface InvitationListRowProps {
  invitation: Invitation;
  onRevokeInvitation: (invitation: Invitation) => void;
}

/** Mobile pending-invitation row (the table on small screens' counterpart). */
export function InvitationListRow({
  invitation,
  onRevokeInvitation,
}: InvitationListRowProps) {
  return (
    <li className="px-4 py-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-medium tracking-wide text-ui-text">{invitation.code}</p>
          <p className="mt-0.5 text-sm text-ui-text-muted">
            {invitation.role}
            {invitation.department ? ` · ${invitation.department}` : ""}
          </p>
          <p className="mt-1 text-xs text-ui-text-muted">
            By {invitation.createdBy ?? "Unknown"} · created {invitation.createdAt} · expires{" "}
            {invitation.expiresAt}
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          className="shrink-0"
          onClick={() => onRevokeInvitation(invitation)}
        >
          Revoke
        </Button>
      </div>
    </li>
  );
}

export default InvitationTable;
