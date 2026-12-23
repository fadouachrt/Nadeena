import { useCallback, useEffect, useState } from "react";
import type { SelectOption } from "../../../shared/ui";
import { useAuth } from "../../auth/AuthProvider";
import { listDepartments } from "../../departments/api";
import type { Department } from "../../departments/types";
import { listMembers } from "../api";
import type { Member, MemberRole, MemberStat, MemberTab, MemberTabId } from "../types";

/** Everything the members view needs from the controller. */
export interface MembersController {
  members: Member[];
  stats: MemberStat[];
  tabs: MemberTab[];
  activeTabId: MemberTabId;
  query: string;
  departmentFilter: string;
  roleFilter: string;
  departmentOptions: SelectOption[];
  roleOptions: SelectOption[];
  showDepartmentFilter: boolean;
  membersSummary: string;
  totalPages: number;
  currentPage: number;
  loading: boolean;
  error: string;
  handleQueryChange: (value: string) => void;
  handleDepartmentFilterChange: (value: string) => void;
  handleRoleFilterChange: (value: string) => void;
  handleTabChange: (tabId: MemberTabId) => void;
  handlePageChange: (page: number) => void;
  handleRetry: () => void;
  handleExportDirectory: () => void;
  handleInviteMembers: () => void;
  handleManageRolePermissions: () => void;
  handleMemberActions: (member: Member) => void;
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
 * leaders do not get a department filter at all. Export/invite/permissions
 * and row actions have no backend yet and only log for now.
 */
export function useMembersController(): MembersController {
  const { user } = useAuth();
  const clubId = user?.club_id ?? "";
  const isAdmin = user?.role === "admin";

  const [members, setMembers] = useState<Member[]>([]);
  const [total, setTotal] = useState(0);
  const [totalMembers, setTotalMembers] = useState<number | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [roleFilter, setRoleFilter] = useState("all");
  const [activeTabId, setActiveTabId] = useState<MemberTabId>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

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

  // Unfiltered (but visibility-scoped) total for the stat card and the
  // "All members" tab count, fetched as a one-row page.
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

  function handleExportDirectory() {
    console.log("[members] export directory clicked");
  }

  function handleInviteMembers() {
    console.log("[members] invite members clicked");
  }

  function handleManageRolePermissions() {
    console.log("[members] manage role permissions clicked");
  }

  function handleMemberActions(member: Member) {
    console.log("[members] actions clicked for:", member.fullName, member.id);
  }

  const offset = (currentPage - 1) * PAGE_SIZE;
  const membersSummary =
    total === 0
      ? "No members to show"
      : `Showing ${offset + 1}–${offset + members.length} of ${total} members`;

  const stats: MemberStat[] = [
    {
      id: "total-members",
      label: "Total members",
      value: totalMembers ?? "—",
      detail: isAdmin
        ? departments.length > 0
          ? `Across ${departments.length} department${departments.length === 1 ? "" : "s"}`
          : "In this club"
        : "Your department",
      icon: "members",
    },
  ];

  const tabs: MemberTab[] = [
    {
      id: "all",
      label: "All members",
      count: totalMembers ?? undefined,
    },
    { id: "invitations", label: "Invitations" },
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
    stats,
    tabs,
    activeTabId,
    query,
    departmentFilter,
    roleFilter,
    departmentOptions,
    roleOptions: [...ROLE_OPTIONS],
    showDepartmentFilter: isAdmin,
    membersSummary,
    totalPages,
    currentPage,
    loading,
    error,
    handleQueryChange,
    handleDepartmentFilterChange,
    handleRoleFilterChange,
    handleTabChange,
    handlePageChange,
    handleRetry,
    handleExportDirectory,
    handleInviteMembers,
    handleManageRolePermissions,
    handleMemberActions,
  };
}

export default useMembersController;
