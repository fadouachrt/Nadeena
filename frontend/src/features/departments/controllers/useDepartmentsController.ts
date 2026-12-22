import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "../../../app/router/useRouter";
import { useToast } from "../../../shared/ui";
import { useAuth } from "../../auth/AuthProvider";
import {
  createDepartment,
  deleteDepartment,
  DepartmentApiError,
  listDepartments,
  updateDepartment,
} from "../api";
import type { DepartmentPayload } from "../api";
import type { Department } from "../types";

/** Everything the departments view and its dialogs need from the controller. */
export interface DepartmentsController {
  departments: Department[];
  query: string;
  loading: boolean;
  error: string;
  formOpen: boolean;
  editingDepartment: Department | null;
  isSubmitting: boolean;
  formError: string;
  deletingDepartment: Department | null;
  isDeleting: boolean;
  handleQueryChange: (value: string) => void;
  handleRetry: () => void;
  handleCreateDepartment: () => void;
  handleEditDepartment: (department: Department) => void;
  handleCloseForm: () => void;
  handleSubmitForm: (payload: DepartmentPayload) => void;
  handleDeleteDepartment: (department: Department) => void;
  handleCloseDelete: () => void;
  handleConfirmDelete: () => void;
  handleViewDepartment: (departmentId: string) => void;
}

/** Debounce period for search-as-you-type requests. */
const SEARCH_DELAY_MS = 250;

/** Departments controller backed by the club-scoped CRUD API. */
export function useDepartmentsController(): DepartmentsController {
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const clubId = user?.club_id ?? "";
  const isLeader = user?.role === "department_leader";
  const leaderDepartmentId = user?.department_id ?? "";

  const [departments, setDepartments] = useState<Department[]>([]);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState<Department | null>(
    null,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const [deletingDepartment, setDeletingDepartment] =
    useState<Department | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setDebouncedQuery(query.trim()),
      SEARCH_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [query]);

  // A Department Leader never loads the admin-only list: go straight to their
  // own department detail page instead.
  useEffect(() => {
    if (!isLeader || !clubId) return;

    if (leaderDepartmentId) {
      navigate(
        `/${encodeURIComponent(clubId)}/departments/${encodeURIComponent(leaderDepartmentId)}`,
        { replace: true },
      );
      return;
    }
    setError("No department is assigned to your account.");
    setLoading(false);
  }, [clubId, isLeader, leaderDepartmentId, navigate]);

  useEffect(() => {
    if (!clubId || isLeader) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError("");

    listDepartments(clubId, debouncedQuery)
      .then((rows) => {
        if (!cancelled) setDepartments(rows);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Could not load departments.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [clubId, debouncedQuery, reloadKey]);

  const handleRetry = useCallback(() => setReloadKey((key) => key + 1), []);

  function handleQueryChange(value: string) {
    setQuery(value);
  }

  function handleCreateDepartment() {
    if (isLeader) return;
    setEditingDepartment(null);
    setFormError("");
    setFormOpen(true);
  }

  function handleEditDepartment(department: Department) {
    if (isLeader) return;
    setEditingDepartment(department);
    setFormError("");
    setFormOpen(true);
  }

  function handleCloseForm() {
    if (isSubmitting) return;
    setFormOpen(false);
    setFormError("");
  }

  async function handleSubmitForm(payload: DepartmentPayload) {
    if (isSubmitting || isLeader || !clubId) return;
    setIsSubmitting(true);
    setFormError("");

    const editing = editingDepartment;
    try {
      if (editing) {
        await updateDepartment(clubId, editing.id, payload);
        toast.success("Department updated.");
      } else {
        await createDepartment(clubId, payload);
        setQuery("");
        toast.success("Department created.");
      }
      setFormOpen(false);
      handleRetry();
    } catch (err) {
      if (
        err instanceof DepartmentApiError &&
        [400, 409, 422].includes(err.status)
      ) {
        setFormError(err.message);
      } else {
        toast.error(
          err instanceof Error ? err.message : "Could not save the department.",
          { title: "Save failed" },
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleDeleteDepartment(department: Department) {
    if (isLeader) return;
    setDeletingDepartment(department);
  }

  function handleCloseDelete() {
    if (isDeleting) return;
    setDeletingDepartment(null);
  }

  async function handleConfirmDelete() {
    const department = deletingDepartment;
    if (isDeleting || isLeader || !clubId || !department) return;
    setIsDeleting(true);

    try {
      await deleteDepartment(clubId, department.id);
      setDeletingDepartment(null);
      toast.success(`Deleted ${department.name}.`);
      handleRetry();
    } catch (err) {
      setDeletingDepartment(null);
      toast.error(
        err instanceof Error ? err.message : "Could not delete the department.",
        { title: "Delete failed" },
      );
    } finally {
      setIsDeleting(false);
    }
  }

  function handleViewDepartment(departmentId: string) {
    navigate(
      `/${encodeURIComponent(clubId)}/departments/${encodeURIComponent(departmentId)}`,
    );
  }

  return {
    departments,
    query,
    loading,
    error,
    formOpen,
    editingDepartment,
    isSubmitting,
    formError,
    deletingDepartment,
    isDeleting,
    handleQueryChange,
    handleRetry,
    handleCreateDepartment,
    handleEditDepartment,
    handleCloseForm,
    handleSubmitForm,
    handleDeleteDepartment,
    handleCloseDelete,
    handleConfirmDelete,
    handleViewDepartment,
  };
}

export default useDepartmentsController;
