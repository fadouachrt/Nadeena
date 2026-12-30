import { Button, Modal } from "../../../shared/ui";
import { InviteMemberDialog } from "../components/InviteMemberDialog";
import { useInviteMemberController } from "../controllers/useInviteMemberController";
import { useMembersController } from "../controllers/useMembersController";
import { MembersView } from "../views/MembersView";

/** Members page container: connects the controller to the view and the dialogs. */
export function MembersPage() {
  const controller = useMembersController();
  const inviteController = useInviteMemberController(controller.departments);

  return (
    <>
      <MembersView
        members={controller.members}
        tabs={controller.tabs}
        activeTabId={controller.activeTabId}
        query={controller.query}
        departmentFilter={controller.departmentFilter}
        roleFilter={controller.roleFilter}
        departmentOptions={controller.departmentOptions}
        roleOptions={controller.roleOptions}
        showDepartmentFilter={controller.showDepartmentFilter}
        canManageMembers={controller.canManageMembers}
        canManageRolePermissions={controller.canManageRolePermissions}
        membersSummary={controller.membersSummary}
        totalPages={controller.totalPages}
        currentPage={controller.currentPage}
        loading={controller.loading}
        error={controller.error}
        isExporting={controller.isExporting}
        onQueryChange={controller.handleQueryChange}
        onDepartmentFilterChange={controller.handleDepartmentFilterChange}
        onRoleFilterChange={controller.handleRoleFilterChange}
        onTabChange={controller.handleTabChange}
        onPageChange={controller.handlePageChange}
        onRetry={controller.handleRetry}
        onDeleteMember={controller.handleDeleteMember}
        onExport={controller.handleExport}
        onInviteMembers={inviteController.handleOpen}
        onManageRolePermissions={controller.handleManageRolePermissions}
      />

      <Modal
        open={controller.deletingMember !== null}
        onClose={controller.handleCloseDelete}
        title="Delete member"
        description="This cannot be undone."
        footer={
          <>
            <Button
              variant="secondary"
              onClick={controller.handleCloseDelete}
              disabled={controller.isDeleting}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={controller.isDeleting}
              onClick={controller.handleConfirmDelete}
            >
              Delete member
            </Button>
          </>
        }
      >
        <p className="text-sm text-ui-text">
          Delete{" "}
          <span className="font-semibold">{controller.deletingMember?.fullName}</span>?
        </p>
        <p className="mt-2 text-sm text-ui-text-muted">
          This removes the member from the club directory. Members with a club
          account or event-task assignments cannot be deleted.
        </p>
      </Modal>

      <InviteMemberDialog
        open={inviteController.open}
        values={inviteController.values}
        errors={inviteController.errors}
        formError={inviteController.formError}
        departments={controller.departments}
        isSubmitting={inviteController.isSubmitting}
        createdInvite={inviteController.createdInvite}
        onFieldChange={inviteController.handleFieldChange}
        onSubmit={inviteController.handleSubmit}
        onClose={inviteController.handleClose}
      />
    </>
  );
}

export default MembersPage;
