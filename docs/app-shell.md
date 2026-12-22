# Nadeena app shell (P3-03)

The shell is the frame around every page: **sidebar**, **top bar**, a
**role-aware menu** and the area where the current page is displayed. It lives in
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
    nav: { label: "Members", order: 20 },// leave out `nav` for pages that are not in the menu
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
| `roles` | no | `["admin"]`, `["department_leader"]` or both. Who may **render** the page and the default roles for the **menu entry**. Default: both. |
| `nav` | no | `{ label, order?, roles? }` adds a sidebar entry. `order` sorts the menu (default 100); `roles` overrides the route's `roles` for the menu entry only (for example an Admin-only menu entry on a page Leaders can still open by URL). |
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
Sprint 1: `dashboard-admin`, `dashboard-leader`, `members`, `events`,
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
├── AppShell.tsx              router + menu + layout + current page (used once, in App.tsx)
├── session.ts                session/account types, storage helpers, role labels, dev stub
├── layout/
│   ├── AppLayout.tsx         sidebar + top bar + main area, responsive drawer (knows nothing about roles/routes)
│   ├── Sidebar.tsx           navigation list
│   ├── Topbar.tsx            menu button, page title, role badge, `end` slot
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

The layout components (`AppLayout`, `Sidebar`, `Topbar`) are reusable on their
own: they only display what they receive. They use the shared UI kit (`Button`)
and its design tokens, so they follow the light/dark theme.

## Responsive behaviour

- **900px and wider:** the sidebar is always visible on the left (right in right-to-left pages).
- **Narrower:** the sidebar becomes a drawer. The menu button in the top bar opens it (`aria-expanded`, `aria-controls`); it closes with the Esc key, a click on the dark overlay, or a click on a menu link, and the focus goes back to the menu button.
- A "Skip to main content" link is the first Tab stop, and after each page change the focus moves to the page area.

## Role-aware menu

| Role | Menu (with the placeholders) |
| --- | --- |
| Admin | Dashboard (`/<club>/dashboard`), Members, Events, Settings |
| Department Leader | Dashboard (`/<club>/<department>/dashboard`), Members, Events |

The menu is built from `account.role`, `account.club_id` and `account.department_id`
(`routes/buildNav.ts`). A Leader without a department gets no Dashboard entry.

## Session and development account

`App.tsx` now gets the real user from `features/auth/AuthProvider.tsx`. The
provider restores the saved login session, exposes it through `useAuth()`, and
passes the user to `AppShell`. The shell renders the role-aware menu and role
badge from that account. “Remember me” chooses `localStorage`; otherwise the
session uses `sessionStorage`.

`getDevAccount()` in `session.ts` is still used by the events pages, which keep
their own testing identity until they are wired to the session. In development,
`?as=admin` therefore affects those pages, not the app shell.

To see the UI kit demo, run `npm run dev` and open <http://localhost:5173/ui-demo>.

## Not part of the shell (later tasks)

- **Full route guard and 403/404 pages (P3-04).** `AppShell` now has a basic auth
  gate: signed-out users are redirected to `/login` from app pages, signed-in
  users are redirected away from auth pages, and `/` opens the dashboard. Roles
  still control only the **menu**: an address typed by hand is not blocked by
  role, and an unknown address shows a minimal "Page not found" text that P3-04
  replaces. Real protection must also exist in the backend.
- **Language switch and right-to-left (P3-05).** Texts are English. The layout
  accepts a `labels` prop and the CSS already uses logical properties, so the
  language feature can plug in without rewriting the layout; the top bar has an
  `end` slot (`topbarEnd` prop of `AppShell`) for a language switcher.
- **Dashboards (P3-06).**

## Deployment note (for the repository setup owner)

The router uses real addresses (`/club-1/members`), not `#` addresses. The web
server that serves the built app must return `index.html` for unknown paths
(single-page-app fallback). `vite dev` and `vite preview` already do; check it in
the staging setup (P4-06). If the team adopts `react-router-dom` later, only
`src/app/router/` has to be replaced (it needs a dependency request through P4).
