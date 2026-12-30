import { Button, Input, Select } from "../../../shared/ui";
import type { SelectOption } from "../../../shared/ui";
import type { MemberExportFormat } from "../api";
import { ExportMenu } from "../components/ExportMenu";
import { InvitationListRow, InvitationTable } from "../components/InvitationTable";
import { MemberListRow } from "../components/MemberListRow";
import { MemberTable } from "../components/MemberTable";
import { MembersPagination } from "../components/MembersPagination";
import type { Invitation, Member, MemberTab, MemberTabId } from "../types";

export interface MembersViewProps {
  members: readonly Member[];
  tabs: readonly MemberTab[];
  activeTabId: MemberTabId;
  query: string;
  departmentFilter: string;
  roleFilter: string;
  departmentOptions: readonly SelectOption[];
  roleOptions: readonly SelectOption[];
  showDepartmentFilter: boolean;
  canManageMembers: boolean;
  canManageRolePermissions: boolean;
  membersSummary: string;
  totalPages: number;
  currentPage: number;
  loading: boolean;
  error: string;
  isExporting: boolean;
  invitations: readonly Invitation[];
  invitationsLoading: boolean;
  invitationsError: string;
  onQueryChange: (value: string) => void;
  onDepartmentFilterChange: (value: string) => void;
  onRoleFilterChange: (value: string) => void;
  onTabChange: (tabId: MemberTabId) => void;
  onPageChange: (page: number) => void;
  onRetry: () => void;
  onDeleteMember: (member: Member) => void;
  onExport: (format: MemberExportFormat) => void;
  onRetryInvitations: () => void;
  onRevokeInvitation: (invitation: Invitation) => void;
  onInviteMembers: () => void;
  onManageRolePermissions: () => void;
}

function PlusIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-4 w-4"
      aria-hidden="true"
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-4 w-4"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

const filterFieldClassName = "w-[calc(50%-0.25rem)] sm:w-44";

/** Members screen: header, tabs, toolbar, table/list from the API. */
export function MembersView({
  members,
  tabs,
  activeTabId,
  query,
  departmentFilter,
  roleFilter,
  departmentOptions,
  roleOptions,
  showDepartmentFilter,
  canManageMembers,
  canManageRolePermissions,
  membersSummary,
  totalPages,
  currentPage,
  loading,
  error,
  isExporting,
  invitations,
  invitationsLoading,
  invitationsError,
  onQueryChange,
  onDepartmentFilterChange,
  onRoleFilterChange,
  onTabChange,
  onPageChange,
  onRetry,
  onDeleteMember,
  onExport,
  onRetryInvitations,
  onRevokeInvitation,
  onInviteMembers,
  onManageRolePermissions,
}: MembersViewProps) {
  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? tabs[0];

  return (
    // AppLayout already adds the page gutters (.app-content). This component
    // only owns internal spacing so the page never gets double padding.
    <div className="mx-auto w-full max-w-7xl space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ui-text sm:text-4xl">
            People make the club.
          </h1>
          <p className="mt-2 max-w-xl text-ui-text-muted">
            Manage membership, assign roles, and help every maker find their team.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:shrink-0 sm:flex-row">
          <ExportMenu exporting={isExporting} onExport={onExport} />
          {canManageMembers && (
            <Button onClick={onInviteMembers} className="w-full shadow-ui-sm sm:w-auto">
              <span className="inline-flex items-center justify-center gap-2">
                <PlusIcon />
                Invite members
              </span>
            </Button>
          )}
        </div>
      </div>

      {/* Tabs + panel */}
      <div>
        <div
          role="tablist"
          aria-label="Members"
          className="flex gap-1 overflow-x-auto border-b border-ui-border"
        >
          {tabs.map((tab) => {
            const isActive = tab.id === activeTabId;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onTabChange(tab.id)}
                className={
                  isActive
                    ? "-mb-px whitespace-nowrap border-b-2 border-ui-primary px-3 pb-2.5 pt-1 text-sm font-semibold text-ui-primary"
                    : "-mb-px whitespace-nowrap border-b-2 border-transparent px-3 pb-2.5 pt-1 text-sm text-ui-text-muted transition hover:text-ui-text"
                }
              >
                {tab.label}
                {tab.count !== undefined && (
                  <span className={isActive ? "ml-1.5 font-semibold" : "ml-1.5 text-ui-text-muted"}>
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {activeTabId === "all" ? (
          <div role="tabpanel" aria-label={activeTab.label}>
            {/* Toolbar */}
            <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div className="relative w-full lg:max-w-sm">
                <span
                  className="pointer-events-none absolute inset-y-0 start-0 flex items-center ps-3 text-ui-text-muted"
                  aria-hidden="true"
                >
                  <SearchIcon />
                </span>
                <Input
                  label={<span className="sr-only">Search members</span>}
                  type="search"
                  placeholder="Search name or university email"
                  value={query}
                  onChange={(event) => onQueryChange(event.target.value)}
                  style={{ paddingInlineStart: "2.5rem" }}
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {showDepartmentFilter && (
                  <Select
                    label={<span className="sr-only">Filter by department</span>}
                    options={departmentOptions}
                    value={departmentFilter}
                    onChange={(event) => onDepartmentFilterChange(event.target.value)}
                    fieldClassName={filterFieldClassName}
                  />
                )}
                <Select
                  label={<span className="sr-only">Filter by role</span>}
                  options={roleOptions}
                  value={roleFilter}
                  onChange={(event) => onRoleFilterChange(event.target.value)}
                  fieldClassName={
                    showDepartmentFilter ? filterFieldClassName : "w-full sm:w-44"
                  }
                />
              </div>
            </div>

            {/* Directory card: desktop table / mobile list + pagination */}
            <section
              aria-label="Members directory"
              className="mt-4 overflow-hidden rounded-ui-lg border border-ui-border bg-ui-surface shadow-ui-sm"
            >
              {error ? (
                <div className="px-6 py-12 text-center">
                  <h2 className="text-xl font-bold text-ui-text">Could not load members</h2>
                  <p role="alert" className="mx-auto mt-2 max-w-md text-sm text-ui-text-muted">
                    {error}
                  </p>
                  <div className="mt-6 flex justify-center">
                    <Button onClick={onRetry}>Try again</Button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="hidden md:block">
                    <MemberTable
                      members={members}
                      loading={loading}
                      showActions={canManageMembers}
                      onDeleteMember={onDeleteMember}
                    />
                  </div>

                  {loading ? (
                    <p
                      role="status"
                      className="px-4 py-10 text-center text-sm text-ui-text-muted md:hidden"
                    >
                      Loading members…
                    </p>
                  ) : members.length === 0 ? (
                    <p className="px-4 py-10 text-center text-sm text-ui-text-muted md:hidden">
                      No members found.
                    </p>
                  ) : (
                    <ul className="divide-y divide-ui-border md:hidden">
                      {members.map((member) => (
                        <MemberListRow
                          key={member.id}
                          member={member}
                          showActions={canManageMembers}
                          onDeleteMember={onDeleteMember}
                        />
                      ))}
                    </ul>
                  )}

                  <MembersPagination
                    summary={membersSummary}
                    totalPages={totalPages}
                    currentPage={currentPage}
                    onPageChange={onPageChange}
                  />
                </>
              )}
            </section>
          </div>
        ) : (
          <div role="tabpanel" aria-label={activeTab.label}>
            <section
              aria-label="Pending invitations"
              className="mt-4 overflow-hidden rounded-ui-lg border border-ui-border bg-ui-surface shadow-ui-sm"
            >
              {invitationsError ? (
                <div className="px-6 py-12 text-center">
                  <h2 className="text-xl font-bold text-ui-text">
                    Could not load invitations
                  </h2>
                  <p role="alert" className="mx-auto mt-2 max-w-md text-sm text-ui-text-muted">
                    {invitationsError}
                  </p>
                  <div className="mt-6 flex justify-center">
                    <Button onClick={onRetryInvitations}>Try again</Button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="hidden md:block">
                    <InvitationTable
                      invitations={invitations}
                      loading={invitationsLoading}
                      onRevokeInvitation={onRevokeInvitation}
                    />
                  </div>

                  {invitationsLoading ? (
                    <p
                      role="status"
                      className="px-4 py-10 text-center text-sm text-ui-text-muted md:hidden"
                    >
                      Loading invitations…
                    </p>
                  ) : invitations.length === 0 ? (
                    <p className="px-4 py-10 text-center text-sm text-ui-text-muted md:hidden">
                      No pending invitations.
                    </p>
                  ) : (
                    <ul className="divide-y divide-ui-border md:hidden">
                      {invitations.map((invitation) => (
                        <InvitationListRow
                          key={invitation.id}
                          invitation={invitation}
                          onRevokeInvitation={onRevokeInvitation}
                        />
                      ))}
                    </ul>
                  )}
                </>
              )}
            </section>
          </div>
        )}
      </div>

      {/* Footer note */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-ui-text-muted">
          Only administrators can change club-wide roles and membership.
        </p>
        <Button
          variant="secondary"
          onClick={onManageRolePermissions}
          disabled={!canManageRolePermissions}
          className="w-full shrink-0 sm:w-auto"
        >
          Manage role permissions
        </Button>
      </div>
    </div>
  );
}

export default MembersView;
