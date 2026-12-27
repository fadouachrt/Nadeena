import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "../../../app/router/useRouter";
import { useAuth } from "../../auth/AuthProvider";
import { listMembers } from "../../members/api";
import type { Member } from "../../members/types";

/** Everything the members preview card on the department detail page needs. */
export interface DepartmentMembersController {
  members: Member[];
  total: number;
  loading: boolean;
  error: string;
  handleRetry: () => void;
  handleViewAllMembers: () => void;
}

/** Members shown in the preview card; the rest live on the members page. */
const PREVIEW_LIMIT = 10;

/**
 * Members preview for one department, via the members directory API.
 *
 * Kept separate from the department detail controller so a members failure
 * stays inside the preview card instead of replacing the whole page. The
 * server slices the first page and scopes it to the caller's visibility
 * (an Admin sees the department's members; a Leader only their own).
 *
 * Args:
 *   departmentId: Department to preview, or undefined while the department
 *     itself has not loaded (the fetch stays idle until then).
 */
export function useDepartmentMembersController(
  departmentId: string | undefined,
): DepartmentMembersController {
  const { club_id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const clubId = club_id ?? user?.club_id ?? "";

  const [members, setMembers] = useState<Member[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!clubId || !departmentId) {
      setLoading(false);
      setMembers([]);
      setTotal(0);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError("");

    listMembers(clubId, { departmentId, limit: PREVIEW_LIMIT, offset: 0 })
      .then((page) => {
        if (!cancelled) {
          setMembers(page.items);
          setTotal(page.total);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Could not load members.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [clubId, departmentId, reloadKey]);

  const handleRetry = useCallback(() => setReloadKey((key) => key + 1), []);

  function handleViewAllMembers() {
    if (!clubId || !departmentId) return;
    navigate(
      `/${encodeURIComponent(clubId)}/members?department_id=${encodeURIComponent(departmentId)}`,
    );
  }

  return { members, total, loading, error, handleRetry, handleViewAllMembers };
}

export default useDepartmentMembersController;
