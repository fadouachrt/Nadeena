/** UI shapes for the members screen. Values are display-ready for now. */

/** Membership status shown by the badge. Only "active" is mocked so far. */
export type MemberStatus = "active";

/** One row of the members directory. */
export interface Member {
  id: string;
  fullName: string;
  email: string;
  department: string;
  role: string;
  /** Preformatted joining date (for example "Aug 24, 2025"); mapped from the API later. */
  joinedAt: string;
  status: MemberStatus;
}

/** Ids of the directory tabs above the table. */
export type MemberTabId = "all" | "invitations" | "join-requests" | "archived";

/** One tab in the tab bar. `count` is omitted when the mockup shows none. */
export interface MemberTab {
  id: MemberTabId;
  label: string;
  count?: number;
}

/** Which icon a stat card shows (the view maps this to an SVG). */
export type MemberStatIcon = "members" | "newThisMonth" | "invitations";

/** One summary card above the directory. */
export interface MemberStat {
  id: string;
  label: string;
  value: number;
  detail: string;
  /** "success" renders the detail line in the success tone (for example a growth note). */
  detailTone?: "success";
  icon: MemberStatIcon;
}
