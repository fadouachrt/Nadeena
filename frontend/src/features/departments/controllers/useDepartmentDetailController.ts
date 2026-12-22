import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "../../../app/router/useRouter";
import { getHomePath } from "../../../app/session";
import { useToast } from "../../../shared/ui";
import { useAuth } from "../../auth/AuthProvider";
import {
  deleteDepartment,
  DepartmentApiError,
  getDepartment,
  updateDepartment,
} from "../api";
import type { DepartmentPayload } from "../api";
import type { Department } from "../types";

/** Everything the department detail view and its dialogs need. */
export interface DepartmentDetailController {
  departmentId: string | undefined;
  department: Department | null;
  loading: boolean;
  /** True when the API returned 404 for this department. */
  notFound: boolean;
  error: string;
  /** Admins can edit/delete; Department Leaders have read-only access. */
  canManage: boolean;
  formOpen: boolean;
  isSubmitting: boolean;
  formError: string;
  deleteOpen: boolean;
  isDeleting: boolean;
  handleBackToDepartments: () => void;
  handleRetry: () => void;
  handleEditDepartment: () => void;
  handleCloseForm: () => void;
  handleSubmitForm: (payload: DepartmentPayload) => void;
  handleDeleteDepartment: () => void;
  handleCloseDelete: () => void;
  handleConfirmDelete: () => void;
}

/** Detail controller backed by GET/PATCH/DELETE /clubs/{club_id}/departments/{id}. */
export function useDepartmentDetailController(): DepartmentDetailController {
  const { club_id, department_id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const clubId = club_id ?? user?.club_id ?? "";
  const canManage = user?.role === "admin";

  const [department, setDepartment] = useState<Department | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!clubId || !department_id) {
      setLoading(false);
      setNotFound(true);
      return;
    }

    // A Department Leader can only see their own department.
    if (!canManage && user?.department_id && department_id !== user.department_id) {
      navigate(
        `/${encodeURIComponent(clubId)}/departments/${encodeURIComponent(user.department_id)}`,
        { replace: true },
      );
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError("");
    setNotFound(false);

    getDepartment(clubId, department_id)
      .then((row) => {
        if (!cancelled) setDepartment(row);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof DepartmentApiError && err.status === 404) {
          setNotFound(true);
          setDepartment(null);
        } else {
          setError(err instanceof Error ? err.message : "Could not load the department.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [canManage, clubId, department_id, navigate, reloadKey, user?.department_id]);

  const handleRetry = useCallback(() => setReloadKey((key) => key + 1), []);

  function handleBackToDepartments() {
    // Sending a Leader back to /<club_id>/departments would just redirect here again.
    if (!canManage && user) {
      navigate(getHomePath(user));
      return;
    }
    navigate(`/${encodeURIComponent(clubId)}/departments`);
  }

  function handleEditDepartment() {
    if (!canManage) return;
    setFormError("");
    setFormOpen(true);
  }

  function handleCloseForm() {
    if (isSubmitting) return;
    setFormOpen(false);
    setFormError("");
  }

  async function handleSubmitForm(payload: DepartmentPayload) {
    if (isSubmitting || !canManage || !clubId || !department_id) return;
    setIsSubmitting(true);
    setFormError("");

    try {
      const updated = await updateDepartment(clubId, department_id, payload);
      setDepartment(updated);
      setFormOpen(false);
      toast.success("Department updated.");
    } catch (err) {
      if (err instanceof DepartmentApiError && [400, 409, 422].includes(err.status)) {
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

  function handleDeleteDepartment() {
    if (!canManage) return;
    setDeleteOpen(true);
  }

  function handleCloseDelete() {
    if (isDeleting) return;
    setDeleteOpen(false);
  }

  async function handleConfirmDelete() {
    if (isDeleting || !canManage || !clubId || !department_id) return;
    setIsDeleting(true);

    try {
      await deleteDepartment(clubId, department_id);
      setDeleteOpen(false);
      toast.success(`Deleted ${department?.name ?? "department"}.`);
      handleBackToDepartments();
    } catch (err) {
      setDeleteOpen(false);
      toast.error(
        err instanceof Error ? err.message : "Could not delete the department.",
        { title: "Delete failed" },
      );
    } finally {
      setIsDeleting(false);
    }
  }

  return {
    departmentId: department_id,
    department,
    loading,
    notFound,
    error,
    canManage,
    formOpen,
    isSubmitting,
    formError,
    deleteOpen,
    isDeleting,
    handleBackToDepartments,
    handleRetry,
    handleEditDepartment,
    handleCloseForm,
    handleSubmitForm,
    handleDeleteDepartment,
    handleCloseDelete,
    handleConfirmDelete,
  };
}

export default useDepartmentDetailController;
