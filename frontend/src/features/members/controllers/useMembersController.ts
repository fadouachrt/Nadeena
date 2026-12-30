import { useCallback, useEffect, useState } from "react";
import { useToast } from "../../../shared/ui";
import type { SelectOption } from "../../../shared/ui";
import { useAuth } from "../../auth/AuthProvider";
import { listDepartments } from "../../departments/api";
import type { Department } from "../../departments/types";
import { deleteMember, exportMembers, listMembers } from "../api";
import type { MemberExportFormat } from "../api";
import type { Member, MemberRole, MemberTab, MemberTabId } from "../types";

/** Everything the members view needs from the controller. */
export interface MembersController {
  members: Member[];
  tabs: MemberTab[];
  activeTabId: MemberTabId;
  query: string;
  departmentFilter: string;
  roleFilter: string;
  departmentOptions: SelectOption[];
  /** Departments of the club (Admins only), for the invite dialog select. */
  departments: Department[];
  roleOptions: SelectOption[];
  showDepartmentFilter: boolean;
  canManageMembers: boolean;
  canManageRolePermissions: boolean;
  membersSummary: string;
  totalPages: number;
  currentPage: number;
  loading: boolean;
  error: string;
  deletingMember: Member | null;
  isDeleting: boolean;
  isExporting: boolean;
  handleQueryChange: (value: string) => void;
  handleDepartmentFilterChange: (value: string) => void;
  handleRoleFilterChange: (value: string) => void;
  handleTabChange: (tabId: MemberTabId) => void;
  handlePageChange: (page: number) => void;
  handleRetry: () => void;
  handleDeleteMember: (member: Member) => void;
  handleCloseDelete: () => void;
  handleConfirmDelete: () => void;
  handleExport: (format: MemberExportFormat) => void;
  handleManageRolePermissions: () => void;
}

/** Debounce period for search-as-you-type requests. */
const SEARCH_DELAY_MS = 250;

/** Members per page, sliced by the server with limit/offset. */
const PAGE_SIZE = 7;

/** Effective-role filter choices sent to the backend as `role`. */
const ROLE_OPTIONS: readonly SelectOption[] = [
  { value: "all", label: "All roles" },
  { value: "admin", label: "Admin" },
  { value: "department_leader", label: "Department Leader" },
  { value: "member", label: "Member" },
];

/**
 * Members controller backed by the club-scoped members API.
 *
 * Search, department/role filters, and paging are applied by the server;
 * the server also scopes a Department Leader to their own department, so
 * leaders do not get a department filter at all. Membership management
 * (row delete menu, role-permissions button) is Admin-only in the UI and
 * on the server. Export downloads the currently filtered, visible members
 * from the backend; role permissions still has no backend and only logs
 * for now. Inviting lives in `useInviteMemberController` (UI + stubbed
 * create for now), driven from the members page.
 */
export function useMembersController(): MembersController {
  const { user } = useAuth();
  const toast = useToast();
  const clubId = user?.club_id ?? "";
  const isAdmin = user?.role === "admin";

  const [members, setMembers] = useState<Member[]>([]);
  const [total, setTotal] = useState(0);
  const [totalMembers, setTotalMembers] = useState<number | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  // Preselect the department when arriving from a department page link
  // (/<club_id>/members?department_id=<id>); ignored server-side for Leaders.
  const [departmentFilter, setDepartmentFilter] = useState(() => {
    const param = new URLSearchParams(window.location.search).get("department_id");
    return param ? param : "all";
  });
  const [roleFilter, setRoleFilter] = useState("all");
  const [activeTabId, setActiveTabId] = useState<MemberTabId>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [deletingMember, setDeletingMember] = useState<Member | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setDebouncedQuery(query.trim()),
      SEARCH_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [query]);

  // Department options come from the (admin-only) departments API; leaders
  // never see the filter because the server scopes them to their department.
  useEffect(() => {
    if (!clubId || !isAdmin) return;

    let cancelled = false;
    listDepartments(clubId)
      .then((rows) => {
        if (!cancelled) setDepartments(rows);
      })
      .catch(() => {
        if (!cancelled) setDepartments([]);
      });

    return () => {
      cancelled = true;
    };
  }, [clubId, isAdmin]);

  // Unfiltered (but visibility-scoped) total for the "All members" tab
  // count, fetched as a one-row page.
  useEffect(() => {
    if (!clubId) return;

    let cancelled = false;
    listMembers(clubId, { limit: 1, offset: 0 })
      .then((page) => {
        if (!cancelled) setTotalMembers(page.total);
      })
      .catch(() => {
        if (!cancelled) setTotalMembers(null);
      });

    return () => {
      cancelled = true;
    };
  }, [clubId, reloadKey]);

  useEffect(() => {
    if (!clubId) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError("");

    listMembers(clubId, {
      search: debouncedQuery || undefined,
      departmentId: departmentFilter !== "all" ? departmentFilter : undefined,
      role: roleFilter !== "all" ? (roleFilter as MemberRole) : undefined,
      limit: PAGE_SIZE,
      offset: (currentPage - 1) * PAGE_SIZE,
    })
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
  }, [clubId, debouncedQuery, departmentFilter, roleFilter, currentPage, reloadKey]);

  const handleRetry = useCallback(() => setReloadKey((key) => key + 1), []);

  function handleQueryChange(value: string) {
    setQuery(value);
    setCurrentPage(1);
  }

  function handleDepartmentFilterChange(value: string) {
    setDepartmentFilter(value);
    setCurrentPage(1);
  }

  function handleRoleFilterChange(value: string) {
    setRoleFilter(value);
    setCurrentPage(1);
  }

  function handleTabChange(tabId: MemberTabId) {
    setActiveTabId(tabId);
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  function handlePageChange(page: number) {
    setCurrentPage(Math.min(Math.max(1, page), totalPages));
  }

  async function handleExport(format: MemberExportFormat) {
    if (isExporting || !clubId) return;
    setIsExporting(true);

    try {
      const { blob, filename } = await exportMembers(clubId, {
        search: debouncedQuery || undefined,
        departmentId: departmentFilter !== "all" ? departmentFilter : undefined,
        role: roleFilter !== "all" ? (roleFilter as MemberRole) : undefined,
        format,
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success("Members exported.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not export members.",
        { title: "Export failed" },
      );
    } finally {
      setIsExporting(false);
    }
  }

  function handleManageRolePermissions() {
    console.log("[members] manage role permissions clicked");
  }

  function handleDeleteMember(member: Member) {
    if (!isAdmin) return;
    setDeletingMember(member);
  }

  function handleCloseDelete() {
    if (isDeleting) return;
    setDeletingMember(null);
  }

  async function handleConfirmDelete() {
    const member = deletingMember;
    if (isDeleting || !isAdmin || !clubId || !member) return;
    setIsDeleting(true);

    try {
      await deleteMember(clubId, member.id);
      setDeletingMember(null);
      toast.success(`Deleted ${member.fullName}.`);
      handleRetry();
      // Deleting the last row of a later page would leave an empty page.
      if (members.length === 1 && currentPage > 1) {
        setCurrentPage((page) => page - 1);
      }
    } catch (err) {
      setDeletingMember(null);
      toast.error(
        err instanceof Error ? err.message : "Could not delete the member.",
        { title: "Delete failed" },
      );
    } finally {
      setIsDeleting(false);
    }
  }

  const offset = (currentPage - 1) * PAGE_SIZE;
  const membersSummary =
    total === 0
      ? "No members to show"
      : `Showing ${offset + 1}–${offset + members.length} of ${total} members`;

  // Invitations are an Admin-only surface (the list endpoint requires
  // Admin), so leaders do not get the tab at all.
  const tabs: MemberTab[] = [
    {
      id: "all",
      label: "All members",
      count: totalMembers ?? undefined,
    },
    ...(isAdmin ? [{ id: "invitations" as const, label: "Invitations" }] : []),
  ];

  const departmentOptions: SelectOption[] = [
    { value: "all", label: "All departments" },
    ...departments.map((department) => ({
      value: department.id,
      label: department.name,
    })),
  ];

  return {
    members,
    tabs,
    activeTabId,
    query,
    departmentFilter,
    roleFilter,
    departmentOptions,
    departments,
    roleOptions: [...ROLE_OPTIONS],
    showDepartmentFilter: isAdmin,
    canManageMembers: isAdmin,
    canManageRolePermissions: isAdmin,
    membersSummary,
    totalPages,
    currentPage,
    loading,
    error,
    deletingMember,
    isDeleting,
    isExporting,
    handleQueryChange,
    handleDepartmentFilterChange,
    handleRoleFilterChange,
    handleTabChange,
    handlePageChange,
    handleRetry,
    handleDeleteMember,
    handleCloseDelete,
    handleConfirmDelete,
    handleExport,
    handleManageRolePermissions,
  };
}

export default useMembersController;
