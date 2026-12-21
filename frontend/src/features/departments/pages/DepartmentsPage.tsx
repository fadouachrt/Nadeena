import { useDepartmentsController } from "../controllers/useDepartmentsController";
import { DepartmentsView } from "../views/DepartmentsView";

/**
 * Departments page container.
 *
 * Connects the controller to the view. The view stays presentational while the
 * controller owns state/handlers (UI-only for now).
 */
export function DepartmentsPage() {
  const controller = useDepartmentsController();

  return (
    <DepartmentsView
      departments={controller.departments}
      query={controller.query}
      onQueryChange={controller.handleQueryChange}
      onCreateDepartment={controller.handleCreateDepartment}
      onViewDepartment={controller.handleViewDepartment}
    />
  );
}

export default DepartmentsPage;
