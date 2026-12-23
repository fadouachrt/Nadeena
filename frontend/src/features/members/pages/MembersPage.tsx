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
      departmentOptions={controller.departmentOptions}
      roleOptions={controller.roleOptions}
      showDepartmentFilter={controller.showDepartmentFilter}
      membersSummary={controller.membersSummary}
      totalPages={controller.totalPages}
      currentPage={controller.currentPage}
      loading={controller.loading}
      error={controller.error}
      onQueryChange={controller.handleQueryChange}
      onDepartmentFilterChange={controller.handleDepartmentFilterChange}
      onRoleFilterChange={controller.handleRoleFilterChange}
      onTabChange={controller.handleTabChange}
      onPageChange={controller.handlePageChange}
      onRetry={controller.handleRetry}
      onExportDirectory={controller.handleExportDirectory}
      onInviteMembers={controller.handleInviteMembers}
      onManageRolePermissions={controller.handleManageRolePermissions}
      onMemberActions={controller.handleMemberActions}
    />
  );
}

export default MembersPage;
