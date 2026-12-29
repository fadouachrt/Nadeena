# Nadeena app shell (P3-03 – P3-06)

The shell is the frame around every page: **sidebar**, **top bar**, a
**role-aware menu**, a **bottom tab bar on small screens** and the area where the current page is displayed.
Its look follows the approved design (the "Atlas" desktop and mobile frames) and the P3-02 UI kit tokens. It lives in
`frontend/src/app/`. Feature pages plug into it **without editing any central
route list**.

## How a feature adds its pages

Create one file in your feature folder: `frontend/src/features/<feature>/routes.tsx`.

```tsx
import { lazy } from "react";
import { defineRoutes } from "../../app/routes/types";

export default defineRoutes([
  {
    id: "members",                       // unique across the whole app
    path: "/:club_id/members",           // :name = parameter
    nav: { label: "Members", order: 20, icon: "members", mobileTab: true }, // leave out `nav` for pages that are not in the menu
    component: lazy(() => import("./MembersPage")),
  },
  {
    id: "member-profile",
    path: "/:club_id/members/:member_id",
    title: "Member profile",             // shown in the top bar (default: the menu label)
    component: lazy(() => import("./MemberProfilePage")),
  },
]);
```

That is all: the shell finds every `src/features/*/routes.ts(x)` file at build
time (`import.meta.glob`), so **nobody edits a shared list** and two people never
conflict on it. Inside a page, read the address parameters with
`useParams()` (from `app/router/useRouter`), and navigate with `<Link to="...">`
or `useNavigate()`.

### `FeatureRoute` fields

| Field | Required | Description |
| --- | --- | --- |
| `id` | yes | Unique id. Two real routes with the same id make the app fail at startup with a clear message. |
| `path` | yes | Address pattern, for example `/:club_id/events/:event_id`. Use the paths of the functional specification (section 1.2). |
| `component` | yes | The page (`lazy(() => import(...))` is supported; a loading text is shown meanwhile). |
| `roles` | no | `["admin"]`, `["department_leader"]` or both. Who may **render** the page (the route guard) and the default roles for the **menu entry**. Default: both. |
| `nav` | no | Adds a sidebar entry: `{ label, order?, roles?, icon?, mobileTab?, shortLabel? }`. `order` sorts the menu (default 100); `roles` overrides the route's `roles` for the menu entry only (for example an Admin-only menu entry on a page Leaders can still open by URL). `icon` is one of `dashboard`, `members`, `departments`, `events`, `tasks`, `finances`, `settings` (`NavIconName` in `layout/icons.tsx`; add new icons there). `mobileTab: true` also shows it as a tab in the bottom bar of small screens (the first 3 are used); `shortLabel` is the tab text (for example "Home"). |
| `title` | no | Top bar title. Default: the menu label. |

Rules to know:

- A menu entry's address is filled automatically from the account: `:club_id`
  and `:department_id` come from the logged-in account. A route that needs any
  other parameter (for example `:event_id`) cannot be a menu entry and is
  skipped by the menu.
- When two patterns match an address, the most specific one wins
  (`/:club_id/events/suggest` beats `/:club_id/events/:event_id`).
- Two routes may share a path if they are for different roles (for example an
  Admin and a Leader version of the same page).
- The Dashboard has **two** routes because the specification gives different
  addresses: `/:club_id/dashboard` (Admin) and `/:club_id/:department_id/dashboard` (Leader).

### Placeholders

So the menu can be seen before the features exist, the shell registers
**placeholder** pages for the sections named in the specification and needed in
Sprint 1 (the design shows more entries, see [Design reference](#design-reference-and-decisions)): `dashboard-admin`, `dashboard-leader`, `members`, `events`,
`club-settings` (`app/placeholders/placeholderRoutes.ts`). A placeholder
disappears automatically when a real route has the **same `id` or the same
`path`**. Use these ids for your real routes:

| Placeholder id | Path | Roles | Meant for |
| --- | --- | --- | --- |
| `dashboard-admin` | `/:club_id/dashboard` | admin | Admin dashboard |
| `dashboard-leader` | `/:club_id/:department_id/dashboard` | department_leader | Leader dashboard |
| `members` | `/:club_id/members` | both | Members directory |
| `events` | `/:club_id/events` | both | Events list |
| `club-settings` | `/:club_id/settings` | admin | Club settings |

Statistics and personal `/settings` are not placeholders (advanced statistics
and settings enhancements are deferred to Iteration 2): the feature adds the
route and its menu entry when it is built.

## What is where

```
frontend/src/app/
├── AppShell.tsx              router + route guard + menu + layout + current page (used once, in App.tsx)
├── session.ts                ShellAccount (role, club_id, department_id), ShellProfile (names), role labels/notes, dev stub
├── layout/
│   ├── AppLayout.tsx         sidebar + top bar + main area + bottom tabs, drawer state (knows nothing about roles/routes)
│   ├── Sidebar.tsx           logo, club card, menu, "workspace access" block, user
│   ├── Topbar.tsx            breadcrumb, `end` slot, avatar; logo + menu button on small screens
│   ├── BottomNav.tsx         tab bar of small screens (3 tabs + "More")
│   ├── BrandLogo.tsx         the Nadeena mark and name
│   ├── Avatar.tsx, initials.ts   round avatar with initials
│   ├── icons.tsx             menu icons (plain SVG, no library)
│   └── app-layout.css
├── router/                   tiny History-API router: RouterProvider, Link, useRouter/useNavigate/useParams, matchPath
├── routes/
│   ├── types.ts              FeatureRoute, defineRoutes
│   ├── collectRoutes.ts      finds features/*/routes.ts(x)
│   ├── resolveRoutes.ts      placeholders vs real routes, duplicate check
│   ├── findRoute.ts          address → route
│   └── buildNav.ts           role-aware menu entries
└── placeholders/             temporary pages
```

The layout components (`AppLayout`, `Sidebar`, `Topbar`, `BottomNav`) are reusable on their
own: they only display what they receive. They use the shared UI kit (`Button`,
`StatusBadge` for the role badge) and its design tokens, so they follow the light/dark theme.

`<AppShell>` props: `account` (required, from `features/auth/AuthProvider.tsx`), `profile`
(`{ user_name, club_name? }`: the user block and the avatar are hidden without it; the club card is
shown only when `club_name` is given, because the login response does not carry the club name yet),
`brand`, `topbarEnd` (extra content at the end of the top bar, rendered next to the language
switcher), `labels` (texts of the layout, for translations) and `routes` (tests only).

## Responsive behaviour

| Screen | Layout (from the design) |
| --- | --- |
| **900px and wider** | Sidebar 224px always visible on the start side (left; right in right-to-left pages); top bar 76px with the breadcrumb ("Workspace / Page") and the user's avatar; page area with 32px padding. |
| **Narrower** | No sidebar. A 60px header with the logo and a menu button, and a **bottom tab bar** (3 main pages + "More"). The sidebar becomes a **drawer from the end side**, opened by the header menu button or the "More" tab; it contains the same content as the desktop sidebar. |

- The drawer closes with the Esc key, a click on the dark overlay or a click on a menu link, and the focus goes back to the button that opened it. Closed, it is `visibility: hidden`, so its links are not reachable with Tab.
- "More" is highlighted when the current page is not one of the 3 tabs.
- A "Skip to main content" link is the first Tab stop, and after each page change the focus moves to the page area.
- Page title and subtitle styles for simple pages: classes `app-page-title` (28px) and `app-page-subtitle`.

## Role-aware menu

| Role | Menu (with the placeholders) | Sidebar note (from the design) |
| --- | --- | --- |
| Admin | Dashboard (`/<club>/dashboard`), Members, Events, Settings | "Full club administration" |
| Department Leader | Dashboard (`/<club>/<department>/dashboard`), Members, Events | "Your department & assigned work" |

The menu is built from `account.role`, `account.club_id` and `account.department_id`
(`routes/buildNav.ts`). A Leader without a department gets no Dashboard entry. The role badge
under the menu is the kit's `StatusBadge kind="role"`; the design's "President" is the **Admin** role.

## Session and development account

`App.tsx` gets the real user from `features/auth/AuthProvider.tsx` (P1-02 / P1-03).
The provider restores the saved login session, exposes it through `useAuth()`, and
passes the account to `AppShell` together with a `profile` built from the user's
`full_name` (the login response has no club name yet, so the sidebar club card stays
hidden until the backend provides it). "Remember me" chooses `localStorage`;
otherwise the session uses `sessionStorage`.

`getDevAccount()` in `session.ts` is still used by the events pages, which keep
their own testing identity until they are wired to the session. In development,
`?as=admin` therefore affects those pages, not the app shell.

To see the UI kit demo, run `npm run dev` and open <http://localhost:5173/ui-demo>.

## Design reference and decisions

The design contains two shell variants. This implementation follows the **"Atlas" frames** (breadcrumb,
language switcher, avatar; also used by the French/Arabic and mobile frames and the authentication
screens) and not the "Alder" frames (search field, club switcher, promotional card).

Taken from the design: sidebar and top bar sizes, logo mark, club card, menu item look (icon + text,
indigo tint when current), "workspace access" block, user block, avatar, mobile header and bottom tabs.
The application name is **Nadeena** (the design says "ClubHub").

Left out on purpose, because the specification or the Sprint 1 plan has no matching feature:

- **Notification bell**, **search field**, **"Help & support"** link, **"Fall semester" card**, **club switcher** (club picker is Iteration 2).
- **Menu entries** Departments, Tasks, Announcements, Sponsors/Partners, Finances, Reports, Member Portal, "My department": the specification only has Dashboard, Members, Events, Statistics and Settings, and announcements, member accounts and registrations are out of scope for version 1. Each entry appears as soon as a feature registers a route with a `nav` entry, so nothing has to change in the shell.
- **Academic year** line of the club card: there is no such field in the database.

Differences between the design and the specification, to be decided by the team: the design's Department Leader
menu has no "Members" entry (it has "My department"), while the specification gives Leaders a department-filtered
`/<club_id>/members` page; the specification is followed here.

## Included with the shell (P3-04, P3-05, P3-06)

- **Route guard and 403/404 pages (P3-04).** `RouteGuard` + `evaluateAccess` decide per
  address whether the account may see it: public auth pages render when signed out, other
  pages redirect to `/login`, wrong club/department or role shows a 403, unknown addresses a
 404 (`app/guard/`, `app/errors/`). Real protection must still exist in the backend — this is
  a user-interface convenience only.
- **Language switch and right-to-left (P3-05).** English, French and Arabic shell/error texts
  (`app/i18n/`), a language switcher in the top bar, and `dir="rtl"` on the document for Arabic
  (the CSS uses logical properties).
- **Dashboards (P3-06).** Admin and Department Leader dashboards with KPI cards and action
  queues (`features/dashboard/`).

## Deployment note (for the repository setup owner)

The router uses real addresses (`/club-1/members`), not `#` addresses. The web
server that serves the built app must return `index.html` for unknown paths
(single-page-app fallback). `vite dev` and `vite preview` already do; check it in
the staging setup (P4-06). If the team adopts `react-router-dom` later, only
`src/app/router/` has to be replaced (it needs a dependency request through P4).
