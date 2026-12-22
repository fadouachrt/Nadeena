import { useState } from "react";
import type { SelectOption } from "../../../shared/ui";
import {
  departmentOptions,
  dummyMembers,
  memberStats,
  memberTabs,
  pageNumbers,
  roleOptions,
  statusOptions,
  totalMembersCount,
} from "../data";
import type { Member, MemberStat, MemberTab, MemberTabId } from "../types";

/** Everything the members view needs from the controller. */
export interface MembersController {
  members: readonly Member[];
  stats: readonly MemberStat[];
  tabs: readonly MemberTab[];
  activeTabId: MemberTabId;
  query: string;
  departmentFilter: string;
  roleFilter: string;
  statusFilter: string;
  departmentOptions: readonly SelectOption[];
  roleOptions: readonly SelectOption[];
  statusOptions: readonly SelectOption[];
  membersSummary: string;
  pageNumbers: readonly number[];
  currentPage: number;
  handleQueryChange: (value: string) => void;
  handleDepartmentFilterChange: (value: string) => void;
  handleRoleFilterChange: (value: string) => void;
  handleStatusFilterChange: (value: string) => void;
  handleTabChange: (tabId: MemberTabId) => void;
  handlePageChange: (page: number) => void;
  handleExportDirectory: () => void;
  handleInviteMembers: () => void;
  handleManageRolePermissions: () => void;
  handleMemberActions: (member: Member) => void;
}

/**
 * Members controller (UI-only step).
 *
 * It owns the control state (search text, filters, active tab, page) so the
 * controls respond visually, but every handler only logs its intent: the
 * dummy rows are not filtered, sorted, or paginated yet.
 */
export function useMembersController(): MembersController {
  const [query, setQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("active");
  const [activeTabId, setActiveTabId] = useState<MemberTabId>("all");
  const [currentPage, setCurrentPage] = useState(1);

  function handleQueryChange(value: string) {
    setQuery(value);
    console.log("[members] search changed:", value);
  }

  function handleDepartmentFilterChange(value: string) {
    setDepartmentFilter(value);
    console.log("[members] department filter changed:", value);
  }

  function handleRoleFilterChange(value: string) {
    setRoleFilter(value);
    console.log("[members] role filter changed:", value);
  }

  function handleStatusFilterChange(value: string) {
    setStatusFilter(value);
    console.log("[members] status filter changed:", value);
  }

  function handleTabChange(tabId: MemberTabId) {
    setActiveTabId(tabId);
    console.log("[members] tab changed:", tabId);
  }

  function handlePageChange(page: number) {
    setCurrentPage(page);
    console.log("[members] page changed:", page);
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

  return {
    members: dummyMembers,
    stats: memberStats,
    tabs: memberTabs,
    activeTabId,
    query,
    departmentFilter,
    roleFilter,
    statusFilter,
    departmentOptions,
    roleOptions,
    statusOptions,
    membersSummary: `Showing 1–${dummyMembers.length} of ${totalMembersCount} members`,
    pageNumbers,
    currentPage,
    handleQueryChange,
    handleDepartmentFilterChange,
    handleRoleFilterChange,
    handleStatusFilterChange,
    handleTabChange,
    handlePageChange,
    handleExportDirectory,
    handleInviteMembers,
    handleManageRolePermissions,
    handleMemberActions,
  };
}

export default useMembersController;
