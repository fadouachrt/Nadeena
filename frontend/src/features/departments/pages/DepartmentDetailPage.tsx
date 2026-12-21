import { useDepartmentDetailController } from "../controllers/useDepartmentDetailController";
import { DepartmentDetailView } from "../views/DepartmentDetailView";

/**
 * Department detail page container.
 *
 * Connects the detail controller to the view. No API calls yet.
 */
export function DepartmentDetailPage() {
  const controller = useDepartmentDetailController();

  return (
    <DepartmentDetailView
      departmentId={controller.departmentId}
      department={controller.department}
      onBackToDepartments={controller.handleBackToDepartments}
      onAddEvent={controller.handleAddEvent}
      onViewAllEvents={controller.handleViewAllEvents}
      onViewEvent={controller.handleViewEvent}
      onViewMembers={controller.handleViewMembers}
      onViewMember={controller.handleViewMember}
    />
  );
}

export default DepartmentDetailPage;
