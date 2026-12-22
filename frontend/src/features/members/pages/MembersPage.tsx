import { useMembersController } from "../controllers/useMembersController";
import { MembersView } from "../views/MembersView";

/** Members page container: connects the controller to the view. */
export function MembersPage() {
  const controller = useMembersController();

  return (
    <MembersView
      members={controller.members}
      stats={controller.stats}
      tabs={controller.tabs}
      activeTabId={controller.activeTabId}
      query={controller.query}
      departmentFilter={controller.departmentFilter}
      roleFilter={controller.roleFilter}
      statusFilter={controller.statusFilter}
      departmentOptions={controller.departmentOptions}
      roleOptions={controller.roleOptions}
      statusOptions={controller.statusOptions}
      membersSummary={controller.membersSummary}
      pageNumbers={controller.pageNumbers}
      currentPage={controller.currentPage}
      onQueryChange={controller.handleQueryChange}
      onDepartmentFilterChange={controller.handleDepartmentFilterChange}
      onRoleFilterChange={controller.handleRoleFilterChange}
      onStatusFilterChange={controller.handleStatusFilterChange}
      onTabChange={controller.handleTabChange}
      onPageChange={controller.handlePageChange}
      onExportDirectory={controller.handleExportDirectory}
      onInviteMembers={controller.handleInviteMembers}
      onManageRolePermissions={controller.handleManageRolePermissions}
      onMemberActions={controller.handleMemberActions}
    />
  );
}

export default MembersPage;
