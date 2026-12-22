import { Button, Modal } from "../../../shared/ui";
import { DepartmentFormModal } from "../components/DepartmentFormModal";
import { useDepartmentsController } from "../controllers/useDepartmentsController";
import { DepartmentsView } from "../views/DepartmentsView";

/** Departments page container: connects the controller to the view and dialogs. */
export function DepartmentsPage() {
  const controller = useDepartmentsController();

  return (
    <>
      <DepartmentsView
        departments={controller.departments}
        query={controller.query}
        loading={controller.loading}
        error={controller.error}
        onQueryChange={controller.handleQueryChange}
        onRetry={controller.handleRetry}
        onCreateDepartment={controller.handleCreateDepartment}
        onViewDepartment={controller.handleViewDepartment}
        onEditDepartment={controller.handleEditDepartment}
        onDeleteDepartment={controller.handleDeleteDepartment}
      />

      <DepartmentFormModal
        open={controller.formOpen}
        department={controller.editingDepartment}
        isSubmitting={controller.isSubmitting}
        formError={controller.formError}
        onClose={controller.handleCloseForm}
        onSubmit={controller.handleSubmitForm}
      />

      <Modal
        open={controller.deletingDepartment !== null}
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
          Delete <span className="font-semibold">{controller.deletingDepartment?.name}</span>?
        </p>
        <p className="mt-2 text-sm text-ui-text-muted">
          A department that is still used by events, invites, or expenses cannot be deleted.
        </p>
      </Modal>
    </>
  );
}

export default DepartmentsPage;
