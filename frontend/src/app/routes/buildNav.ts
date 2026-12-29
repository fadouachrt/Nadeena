import { buildPath } from "../router/matchPath";
import type { NavIconName } from "../layout/icons";
import type { ShellAccount } from "../session";
import type { FeatureRoute } from "./types";

/** One resolved entry of the sidebar menu. */
export interface NavEntry {
  id: string;
  label: string;
  /** Real address, with the club and department filled in. */
  to: string;
  icon?: NavIconName;
  /** Text of the bottom tab on small screens. */
  shortLabel: string;
  /** Whether it is shown as a bottom tab on small screens. */
  mobileTab: boolean;
}

/**
 * Builds the role-aware menu: keeps the routes that have a menu entry and
 * are meant for the account's role, and fills their address from the account.
 * Entries are sorted by `nav.order`, then in registration order.
 */
export function buildNav(routes: readonly FeatureRoute[], account: ShellAccount): NavEntry[] {
  const entries: { entry: NavEntry; order: number; index: number }[] = [];

  routes.forEach((route, index) => {
       if (!route.nav) return;
    // `nav.roles` overrides the route's `roles` for the menu entry only
    // (for example an Admin-only entry on a page Leaders can still open by URL).
    const navRoles = route.nav.roles ?? route.roles;
    if (navRoles && !navRoles.includes(account.role)) return;

    const to = buildPath(route.path, {
      club_id: account.club_id,
      department_id: account.department_id,
    });
    if (!to) return; // needs a parameter the account does not have (it cannot be a menu link)

    entries.push({
      entry: {
        id: route.id,
        label: route.nav.label,
        to,
        icon: route.nav.icon,
        shortLabel: route.nav.shortLabel ?? route.nav.label,
        mobileTab: route.nav.mobileTab ?? false,
      },
      order: route.nav.order ?? 100,
      index,
    });
  });

  return entries.sort((a, b) => a.order - b.order || a.index - b.index).map((item) => item.entry);
}
