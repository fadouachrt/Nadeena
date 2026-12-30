import { Button, Modal } from "../../../shared/ui";
import { InviteMemberDialog } from "../components/InviteMemberDialog";
import { useInvitationsController } from "../controllers/useInvitationsController";
import { useInviteMemberController } from "../controllers/useInviteMemberController";
import { useMembersController } from "../controllers/useMembersController";
import { MembersView } from "../views/MembersView";

/** Members page container: connects the controller to the view and the dialogs. */
export function MembersPage() {
  const controller = useMembersController();
  const inviteController = useInviteMemberController(controller.departments);
  const invitationsController = useInvitationsController(
    controller.activeTabId === "invitations",
  );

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
        invitations={invitationsController.invitations}
        invitationsLoading={invitationsController.loading}
        invitationsError={invitationsController.error}
        onQueryChange={controller.handleQueryChange}
        onDepartmentFilterChange={controller.handleDepartmentFilterChange}
        onRoleFilterChange={controller.handleRoleFilterChange}
        onTabChange={controller.handleTabChange}
        onPageChange={controller.handlePageChange}
        onRetry={controller.handleRetry}
        onDeleteMember={controller.handleDeleteMember}
        onExport={controller.handleExport}
        onRetryInvitations={invitationsController.handleRetry}
        onRevokeInvitation={invitationsController.handleRevoke}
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

      <Modal
        open={invitationsController.revokingInvitation !== null}
        onClose={invitationsController.handleCloseRevoke}
        title="Revoke invitation"
        description="This cannot be undone."
        footer={
          <>
            <Button
              variant="secondary"
              onClick={invitationsController.handleCloseRevoke}
              disabled={invitationsController.isRevoking}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={invitationsController.isRevoking}
              onClick={invitationsController.handleConfirmRevoke}
            >
              Revoke invitation
            </Button>
          </>
        }
      >
        <p className="text-sm text-ui-text">
          Revoke invitation{" "}
          <span className="font-semibold">
            {invitationsController.revokingInvitation?.code}
          </span>{" "}
          ({invitationsController.revokingInvitation?.role})?
        </p>
        <p className="mt-2 text-sm text-ui-text-muted">
          Its link will stop working immediately. The invitee will need a new
          link to join the club.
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
