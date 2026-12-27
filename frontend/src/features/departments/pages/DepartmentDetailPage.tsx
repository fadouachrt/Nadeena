import { Button, Modal } from "../../../shared/ui";
import { DepartmentFormModal } from "../components/DepartmentFormModal";
import { useDepartmentDetailController } from "../controllers/useDepartmentDetailController";
import { useDepartmentMembersController } from "../controllers/useDepartmentMembersController";
import { DepartmentDetailView } from "../views/DepartmentDetailView";

/** Department detail page container: connects the controllers to the view and dialogs. */
export function DepartmentDetailPage() {
  const controller = useDepartmentDetailController();
  // Preview only once the department itself loaded; failures stay in the card.
  const membersPreview = useDepartmentMembersController(
    controller.department ? controller.departmentId : undefined,
  );

  return (
    <>
      <DepartmentDetailView
        departmentId={controller.departmentId}
        department={controller.department}
        loading={controller.loading}
        notFound={controller.notFound}
        error={controller.error}
        canManage={controller.canManage}
        previewMembers={membersPreview.members}
        previewTotal={membersPreview.total}
        previewLoading={membersPreview.loading}
        previewError={membersPreview.error}
        onRetryPreview={membersPreview.handleRetry}
        onViewAllMembers={membersPreview.handleViewAllMembers}
        onBackToDepartments={controller.handleBackToDepartments}
        onRetry={controller.handleRetry}
        onEditDepartment={controller.handleEditDepartment}
        onDeleteDepartment={controller.handleDeleteDepartment}
      />

      <DepartmentFormModal
        open={controller.formOpen}
        department={controller.department}
        isSubmitting={controller.isSubmitting}
        formError={controller.formError}
        onClose={controller.handleCloseForm}
        onSubmit={controller.handleSubmitForm}
      />

      <Modal
        open={controller.deleteOpen}
        onClose={controller.handleCloseDelete}
        title="Delete department"
        description="This cannot be undone."
        footer={
          <>
            <Button variant="secondary" onClick={controller.handleCloseDelete} disabled={controller.isDeleting}>
              Cancel
            </Button>
            <Button variant="danger" loading={controller.isDeleting} onClick={controller.handleConfirmDelete}>
              Delete department
            </Button>
          </>
        }
      >
        <p className="text-sm text-ui-text">
          Delete <span className="font-semibold">{controller.department?.name}</span>?
        </p>
        <p className="mt-2 text-sm text-ui-text-muted">
          A department that is still used by events, invites, or expenses cannot be deleted.
        </p>
      </Modal>
    </>
  );
}

export default DepartmentDetailPage;
