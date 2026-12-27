import { Table } from "../../../shared/ui";
import type { TableColumn } from "../../../shared/ui";
import type { Member } from "../types";
import { MemberActionsMenu } from "./MemberActionsMenu";

export interface MemberTableProps {
  members: readonly Member[];
  loading?: boolean;
  showActions: boolean;
  onDeleteMember: (member: Member) => void;
}

function Header({ children }: { children: string }) {
  return (
    <span className="text-xs font-semibold uppercase tracking-wider">{children}</span>
  );
}

/** Desktop members table built on the shared Table component. */
export function MemberTable({ members, loading = false, showActions, onDeleteMember }: MemberTableProps) {
  const columns: readonly TableColumn<Member>[] = [
    {
      key: "member",
      header: <Header>Member</Header>,
      cell: (member) => (
        <span>
          <span className="block font-medium text-ui-text">{member.fullName}</span>
          {member.email && (
            <span className="block text-xs text-ui-text-muted">{member.email}</span>
          )}
        </span>
      ),
    },
    {
      key: "department",
      header: <Header>Department</Header>,
      cell: (member) => (
        <span className="text-ui-text-muted">{member.department ?? "No department"}</span>
      ),
    },
    {
      key: "role",
      header: <Header>Role</Header>,
      cell: (member) => <span className="text-ui-text-muted">{member.role}</span>,
    },
    {
      key: "joined",
      header: <Header>Joined</Header>,
      cell: (member) => <span className="text-ui-text-muted">{member.joinedAt}</span>,
    },
    ...(showActions
      ? [
          {
            key: "actions",
            header: <span className="sr-only">Actions</span>,
            align: "end" as const,
            cell: (member: Member) => (
              <MemberActionsMenu member={member} onDelete={onDeleteMember} />
            ),
          },
        ]
      : []),
  ];

  return (
    <Table
      columns={columns}
      rows={members}
      getRowKey={(member) => member.id}
      caption="Club members"
      hideCaption
      emptyMessage="No members found."
      loading={loading}
      loadingMessage="Loading members…"
    />
  );
}

export default MemberTable;
