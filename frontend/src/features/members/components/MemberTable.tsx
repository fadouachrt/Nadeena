import { Table } from "../../../shared/ui";
import type { TableColumn } from "../../../shared/ui";
import type { Member } from "../types";
import { MemberActionsButton } from "./MemberActionsButton";
import { MemberStatusBadge } from "./MemberStatusBadge";

export interface MemberTableProps {
  members: readonly Member[];
  onMemberActions: (member: Member) => void;
}

function Header({ children }: { children: string }) {
  return (
    <span className="text-xs font-semibold uppercase tracking-wider">{children}</span>
  );
}

/** Desktop members table built on the shared Table component. */
export function MemberTable({ members, onMemberActions }: MemberTableProps) {
  const columns: readonly TableColumn<Member>[] = [
    {
      key: "member",
      header: <Header>Member</Header>,
      cell: (member) => (
        <span>
          <span className="block font-medium text-ui-text">{member.fullName}</span>
          <span className="block text-xs text-ui-text-muted">{member.email}</span>
        </span>
      ),
    },
    {
      key: "department",
      header: <Header>Department</Header>,
      cell: (member) => <span className="text-ui-text-muted">{member.department}</span>,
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
    {
      key: "status",
      header: <Header>Status</Header>,
      cell: (member) => <MemberStatusBadge status={member.status} />,
    },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "end",
      cell: (member) => <MemberActionsButton member={member} onActions={onMemberActions} />,
    },
  ];

  return (
    <Table
      columns={columns}
      rows={members}
      getRowKey={(member) => member.id}
      caption="Club members"
      hideCaption
      emptyMessage="No members to display."
    />
  );
}

export default MemberTable;
