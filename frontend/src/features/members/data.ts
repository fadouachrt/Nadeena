import type { SelectOption } from "../../shared/ui";
import type { Member, MemberStat, MemberTab } from "./types";

/**
 * Dummy data for the members screen (UI-only step).
 *
 * Everything here is placeholder content from the desktop mockup until the
 * members API exists; the controller hands it to the view as props.
 */

/** Total member count shown in the stats, tab and pagination summary. */
export const totalMembersCount = 128;

export const dummyMembers: readonly Member[] = [
  {
    id: "maya-chen",
    fullName: "Maya Chen",
    email: "maya.chen@alder.edu",
    department: "Executive",
    role: "President / Admin",
    joinedAt: "Aug 24, 2025",
    status: "active",
  },
  {
    id: "sofia-patel",
    fullName: "Sofia Patel",
    email: "sofia.patel@alder.edu",
    department: "Engineering",
    role: "Department Leader",
    joinedAt: "Sep 02, 2025",
    status: "active",
  },
  {
    id: "alex-morgan",
    fullName: "Alex Morgan",
    email: "alex.morgan@alder.edu",
    department: "Engineering",
    role: "Member",
    joinedAt: "Sep 04, 2026",
    status: "active",
  },
  {
    id: "jordan-lee",
    fullName: "Jordan Lee",
    email: "jordan.lee@alder.edu",
    department: "Finance",
    role: "Treasurer",
    joinedAt: "Aug 26, 2025",
    status: "active",
  },
  {
    id: "emma-wilson",
    fullName: "Emma Wilson",
    email: "emma.wilson@alder.edu",
    department: "Design",
    role: "Department Leader",
    joinedAt: "Sep 01, 2025",
    status: "active",
  },
  {
    id: "noah-kim",
    fullName: "Noah Kim",
    email: "noah.kim@alder.edu",
    department: "Events",
    role: "Department Leader",
    joinedAt: "Sep 03, 2025",
    status: "active",
  },
  {
    id: "olivia-brooks",
    fullName: "Olivia Brooks",
    email: "olivia.brooks@alder.edu",
    department: "Partnerships",
    role: "Member",
    joinedAt: "Sep 08, 2026",
    status: "active",
  },
];

export const memberStats: readonly MemberStat[] = [
  {
    id: "total-members",
    label: "Total members",
    value: totalMembersCount,
    detail: "Across 6 departments",
    icon: "members",
  },
  {
    id: "new-this-month",
    label: "New this month",
    value: 12,
    detail: "↑ 4 more than September",
    detailTone: "success",
    icon: "newThisMonth",
  },
  {
    id: "invitations-pending",
    label: "Invitations pending",
    value: 7,
    detail: "Last invitation sent 2 hours ago",
    icon: "invitations",
  },
];

export const memberTabs: readonly MemberTab[] = [
  { id: "all", label: "All members", count: totalMembersCount },
  { id: "invitations", label: "Invitations", count: 7 },
  { id: "join-requests", label: "Join requests", count: 4 },
  { id: "archived", label: "Archived" },
];

export const departmentOptions: readonly SelectOption[] = [
  { value: "all", label: "All departments" },
  { value: "executive", label: "Executive" },
  { value: "engineering", label: "Engineering" },
  { value: "finance", label: "Finance" },
  { value: "design", label: "Design" },
  { value: "events", label: "Events" },
  { value: "partnerships", label: "Partnerships" },
];

export const roleOptions: readonly SelectOption[] = [
  { value: "all", label: "All roles" },
  { value: "president-admin", label: "President / Admin" },
  { value: "department-leader", label: "Department Leader" },
  { value: "treasurer", label: "Treasurer" },
  { value: "member", label: "Member" },
];

export const statusOptions: readonly SelectOption[] = [
  { value: "active", label: "Active members" },
  { value: "all", label: "All statuses" },
];

/** Page numbers offered by the dummy pagination strip. */
export const pageNumbers: readonly number[] = [1, 2];
