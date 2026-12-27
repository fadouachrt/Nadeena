import { Button, Table } from "../../../shared/ui";
import type { TableColumn } from "../../../shared/ui";
import type { Member } from "../../members/types";

export interface DepartmentMembersCardProps {
  departmentName: string;
  members: readonly Member[];
  total: number;
  loading: boolean;
  error: string;
  onRetry: () => void;
  onViewAllMembers: () => void;
}

function Header({ children }: { children: string }) {
  return (
    <span className="text-xs font-semibold uppercase tracking-wider">{children}</span>
  );
}

const COLUMNS: readonly TableColumn<Member>[] = [
  {
    key: "name",
    header: <Header>Name</Header>,
    cell: (member) => <span className="font-medium text-ui-text">{member.fullName}</span>,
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
];

/**
 * Read-only members preview on the department detail page: the first page
 * of the department's members (name, role, joined), with a link to the full
 * directory when there are more. Errors stay inside the card.
 */
export function DepartmentMembersCard({
  departmentName,
  members,
  total,
  loading,
  error,
  onRetry,
  onViewAllMembers,
}: DepartmentMembersCardProps) {
  const hasMore = total > members.length;

  return (
    <section
      aria-label={`Members of ${departmentName}`}
      className="overflow-hidden rounded-ui-lg border border-ui-border bg-ui-surface shadow-ui-sm"
    >
      <div className="flex items-center justify-between gap-3 px-5 py-4">
        <h2 className="text-lg font-bold tracking-tight text-ui-text">Members</h2>
        {!loading && !error && total > 0 && (
          <p aria-live="polite" className="text-sm text-ui-text-muted">
            Showing {members.length} of {total}
          </p>
        )}
      </div>

      {error ? (
        <div className="border-t border-ui-border px-5 py-8 text-center">
          <p role="alert" className="mx-auto max-w-md text-sm text-ui-text-muted">
            {error}
          </p>
          <div className="mt-4 flex justify-center">
            <Button variant="secondary" size="sm" onClick={onRetry}>
              Try again
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="hidden border-t border-ui-border md:block">
            <Table
              columns={COLUMNS}
              rows={members}
              getRowKey={(member) => member.id}
              caption={`Members of ${departmentName}`}
              hideCaption
              emptyMessage="No members yet."
              loading={loading}
              loadingMessage="Loading members…"
            />
          </div>

          {loading ? (
            <p
              role="status"
              className="border-t border-ui-border px-5 py-8 text-center text-sm text-ui-text-muted md:hidden"
            >
              Loading members…
            </p>
          ) : members.length === 0 ? (
            <p className="border-t border-ui-border px-5 py-8 text-center text-sm text-ui-text-muted md:hidden">
              No members yet.
            </p>
          ) : (
            <ul className="divide-y divide-ui-border border-t border-ui-border md:hidden">
              {members.map((member) => (
                <li key={member.id} className="px-5 py-3">
                  <p className="truncate text-sm font-semibold text-ui-text">
                    {member.fullName}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-ui-text-muted">
                    {[member.role, member.joinedAt].join(" · ")}
                  </p>
                </li>
              ))}
            </ul>
          )}

          {hasMore && (
            <div className="flex justify-end border-t border-ui-border px-4 py-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={onViewAllMembers}
                aria-label={`View all members of ${departmentName}`}
                className="text-ui-primary"
              >
                View all members <span aria-hidden="true">→</span>
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export default DepartmentMembersCard;
