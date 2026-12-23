# Members screens (`features/members`)

The `frontend/src/features/members` feature contains the **Members**
directory screen (`/:club_id/members`): page header, a total-members stat,
directory tabs, a search/filter toolbar, a members table on desktop that
becomes a list on mobile, and pagination. It is wired to the read-only
backend in `docs/members/backend.md`: the server slices pages
(`limit`/`offset`), applies the search/department/role filters, and scopes
a Department Leader to their own department.

The layout follows the desktop design mockup provided for the original UI
task, adapted to what the backend actually offers: there is no status
column/filter (the database has no status), only the **Total members** stat
card remains, and the **Join requests** / **Archived** tabs were removed
(neither exists in the backend). The **Invitations** tab is still a
placeholder panel — invitations are a separate later task.

Both roles use the same screen: Admins and Department Leaders alike see the
sidebar entry and can open the page. A leader's list is scoped by the
server to their own department (the department filter is hidden for
leaders).

- [Quick start](#quick-start)
- [At a glance](#at-a-glance)
- [Folder map](#folder-map)
- [How the screen is mounted](#how-the-screen-is-mounted)
- [Architecture: Page → Controller → View](#architecture-page--controller--view)
- [API client](#api-client)
- [Screen reference](#screen-reference)
  - [Members (`/:club_id/members`)](#members-club_idmembers)
- [Responsive behaviour](#responsive-behaviour)
- [Navigation](#navigation)
- [Controller contracts](#controller-contracts)
- [Data types](#data-types)
- [Styling and theme](#styling-and-theme)
- [Accessibility](#accessibility)
- [Current limitations](#current-limitations)
- [Verifying the feature](#verifying-the-feature)

## Quick start

With the backend (and local Supabase) running:

```bash
cd frontend
npm run dev
```

Sign in as an **Admin** or as a **Department Leader**, then open the
**Members** item in the sidebar, or go to:

```text
http://localhost:5173/<club_id>/members
```

`<club_id>` is the signed-in account's club (the sidebar entry is filled
from the account by the app shell; see `docs/app-shell.md`). The club id
used for API calls comes from `useAuth().user.club_id`, like departments.

## At a glance

| Screen  | Route              | Page container             | View                    | Controller                                   | Roles                       | Nav                                |
| ------- | ------------------ | -------------------------- | ----------------------- | -------------------------------------------- | --------------------------- | ---------------------------------- |
| Members | `/:club_id/members` | `pages/MembersPage.tsx`   | `views/MembersView.tsx` | `controllers/useMembersController.ts`        | Admin, Department Leader    | `Members` (order 20, both roles)   |

No aliases: unlike departments, there is no short `/members` route.

## Folder map

```text
frontend/src/features/members/
├── routes.tsx                              route + sidebar nav registration
├── types.ts                                UI types (Member, tabs, stat)
├── api.ts                                  HTTP calls, error class, row mapping
├── components/
│   ├── MemberActionsButton.tsx             compact "…" button for one member row
│   ├── MemberListRow.tsx                   mobile list row (avatar, name, meta line)
│   ├── MemberStatCard.tsx                  total-members summary tile
│   ├── MemberTable.tsx                     desktop table (shared Table)
│   └── MembersPagination.tsx               pagination strip at the card bottom
├── controllers/
│   └── useMembersController.ts             API-backed list/filter/page state
├── pages/
│   └── MembersPage.tsx                     connects controller to view
└── views/
    └── MembersView.tsx                     presentational screen (header, stat, tabs, toolbar, card)
```

There is no `index.ts` barrel; imports are direct and explicit. There is no
`data.ts` anymore — the dummy data was replaced by `api.ts` when the screen
was linked to the backend.

## How the screen is mounted

The app shell auto-discovers feature routes via `import.meta.glob` in
`app/routes/collectRoutes.ts`, so there is no central route list to edit.

`routes.tsx` registers (with `ROLES = ["admin", "department_leader"]`):

```ts
{
  id: "members",
  path: "/:club_id/members",
  title: "Members",
  roles: ROLES,
  nav: { label: "Members", order: 20, roles: ROLES },
  component: lazy(() => import("./pages/MembersPage")),
}
```

Notes:

- The `id` and `path` match the shell placeholder (`members`,
  `/:club_id/members` in `app/placeholders/placeholderRoutes.ts`), so the
  real route replaces the placeholder automatically.
- `roles` and `nav.roles` both list **both** roles: Admins and Department
  Leaders see the sidebar entry and can render the page. There is no
  role-dependent redirect or read-only variant (unlike departments); the
  leader scoping happens on the server.
- `buildNav` fills `:club_id` from the signed-in account.
- The route uses the default `"app"` layout (sidebar + top bar).

## Architecture: Page → Controller → View

```text
MembersPage.tsx
      │
      ├── useMembersController()   API calls, debounced search, filter/page state
      └── <MembersView ... />      presentational screen (header/stat/tabs/toolbar/card)
                                        │
                                        ├── <MemberStatCard ... />    total members
                                        ├── <MemberTable ... />       desktop (shared Table)
                                        ├── <MemberListRow ... />     mobile rows
                                        └── <MembersPagination ... /> card footer
```

### Page container

`pages/MembersPage.tsx` calls the controller and passes every value and
handler to the view as explicit props. It contains no logic of its own.

### Controller

`useMembersController.ts` owns:

- `members`, `total` (matching the active filters), `loading`, `error`, and
  `reloadKey` for retries;
- `totalMembers`: the unfiltered (visibility-scoped) total, fetched
  separately as a `limit=1` list request, for the stat card and the
  “All members” tab count. It does not react to search/filter changes;
- `departments` (for the department filter options), fetched from the
  departments API **for Admins only** — that endpoint is admin-only, and
  leaders never see the filter because the server scopes them anyway;
- control state: `query` (with a 250 ms `debouncedQuery`), `departmentFilter`
  (default `"all"`), `roleFilter` (default `"all"`), `activeTabId`
  (`"all"` | `"invitations"`), and `currentPage` (default `1`). Changing
  search or either filter resets the page to 1;
- the fetch effect: on mount, debounced search, filter, page, or retry, it
  calls `listMembers` with `limit=7` and `offset=(page-1)*7`, cancelling
  stale responses. Failures set `error` (shown with **Try again**);
- derived presentation values: `totalPages`, `membersSummary`
  (“Showing 1–7 of 128 members”, or “No members to show” when the filtered
  total is 0), the single stat card, the two tabs, and the filter options;
- handlers still backed only by `console.log("[members] …")`, because their
  backend tasks do not exist yet: `handleExportDirectory`,
  `handleInviteMembers`, `handleManageRolePermissions`, and
  `handleMemberActions(member)`.

### View

`MembersView.tsx` and its components are presentational: they render the
props they receive and call handler props. No component imports `api.ts`.
The only derivations in the view layer are display ones: picking the active
tab object for its label, the initials avatar in `MemberListRow`, the
“No department” fallback, and the pagination page windowing.

## API client

`api.ts` is the only members file that calls `fetch` (same pattern as
`features/departments/api.ts`):

- Base URL: `import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000"`.
- Token: `loadStoredAuth()?.session.access_token` from `app/session.ts`,
  sent as `Authorization: Bearer <token>`. Without a token it throws
  `MemberApiError(401, "Your session has expired. Please sign in again.")`.
- Errors: FastAPI `{ detail: "text" }` or `{ detail: [{ msg }] }` becomes a
  `MemberApiError` with `status` and `message`; network failures become
  `MemberApiError(0, "Cannot reach the server. Check your connection.")`.
- Row mapping: `toMember(row)` maps `full_name → fullName`,
  `email → email`, `department_name → department`,
  `joined_at` (ISO date) → a preformatted `"Aug 24, 2025"` string (UTC, so
  no timezone drift), and derives the display `role` label from `position`
  (`president → "President / Admin"`, `vice_president`, `general_secretary`,
  `department_leader`, `co_manager`), falling back to the effective role
  label (`Admin` / `Department Leader` / `Member`) only when there is no
  position.

| Function                                          | Request                                                              |
| ------------------------------------------------- | -------------------------------------------------------------------- |
| `listMembers(clubId, params)`                     | `GET /clubs/{club_id}/members?search&department_id&role&limit&offset` |
| `getMember(clubId, memberId)`                     | `GET /clubs/{club_id}/members/{member_id}`                           |

`listMembers` only sends parameters that are set (trimmed non-empty search,
a non-`"all"` department id / role, explicit limit/offset) and returns a
`MemberPage` (`{ items, total, limit, offset }`) in UI shape. `getMember`
is exported for the future member-profile screen; the current screen does
not call it.

## Screen reference

### Members (`/:club_id/members`)

**What it shows:**

- Header: “People make the club.” title, the subtitle “Manage membership,
  assign roles, and help every maker find their team.”, and two buttons on
  the right — **Export directory** (secondary, download icon) and
  **Invite members** (primary, plus icon). Both only log for now.
- One stat card (`MemberStatCard`): **Total members** with the scoped
  unfiltered total (“Across N departments” for Admins once the departments
  list loads, “Your department” for Leaders, “—” while the total is
  unavailable).
- Tabs (`role="tablist"`): **All members** (count = scoped total) and
  **Invitations** (no count). The active tab is underlined in the primary
  colour.
- On the **All members** tab:
  - Toolbar: a search input (placeholder “Search name or university email”,
    with a magnifier icon inside the field), a **department** select
    (Admins only; options are the real departments plus “All departments”),
    and a **role** select (“All roles”, “Admin”, “Department Leader”,
    “Member” — the backend's effective-role values).
  - Directory card: while loading, the shared `Table` shows its loading
    message on desktop and a “Loading members…” line on mobile; on error it
    shows “Could not load members” with the error and a **Try again**
    button; with no matches it shows “No members found.”
  - Otherwise: on desktop, the shared `Table` with columns **Member**
    (name over email, email omitted when null), **Department**
    (“No department” fallback), **Role** (display label), **Joined**, and a
    `…` actions column; below `md`, a list of `MemberListRow`s instead
    (initials avatar, name over email, a `department · role · joined` meta
    line, `…`). There is no status column — the backend has no status.
  - Pagination strip at the card bottom: “Showing 1–7 of 128 members” and
    **Previous** / page numbers / **Next**, with page windowing (first and
    last pages plus neighbours, `…` for gaps) when there are many pages.
    Previous is disabled on page 1 and Next on the last page.
- On the **Invitations** tab: a placeholder panel in the same card area —
  the tab name as heading and “This section will be built in a later
  step.”
- Footer: the note “Only administrators can change club-wide roles and
  membership.” and a **Manage role permissions** button (log-only for now).

**Interactions:**

- Typing in search debounces 250 ms, then the controller requests
  `GET /clubs/{club_id}/members?search=<term>&…` and resets to page 1.
- Changing the department or role filter requests the list with that
  `department_id` / `role` and resets to page 1. For a leader there is no
  department select; the server scopes the results to their department.
- **Previous** / page numbers / **Next** request the matching
  `limit`/`offset` slice from the server.
- **Try again** re-runs the current list request (and the total request).
- **Export directory**, **Invite members**, **Manage role permissions**, and
  each row's `…` button only `console.log` (`[members] …` prefix) — their
  backend tasks (export, invites, permissions, member actions/profile) do
  not exist yet.

## Responsive behaviour

One screen, one content set; layout adapts by breakpoint:

| Element          | Below `sm`                          | `sm` (640px) and up              | `md` (768px) and up                    | `lg` (1024px) and up                          |
| ---------------- | ----------------------------------- | -------------------------------- | -------------------------------------- | --------------------------------------------- |
| Header           | Title, then buttons stacked full-width | Buttons side by side (`sm:w-auto`) | —                                      | —                                             |
| Stats            | 1 card, full width                  | 1 card, max-width                | —                                      | —                                             |
| Tabs             | Horizontally scrollable (`overflow-x-auto`) | —                              | —                                      | —                                             |
| Toolbar          | Search full width; filters two per row (`w-[calc(50%-0.25rem)]`), or the single role filter full width for leaders | Filters fixed `w-44`             | —                                      | Search (max-width) and filters on one row, space-between |
| Directory        | List rows (`MemberListRow`)         | —                                | Table (`MemberTable`) replaces the list | —                                             |
| Pagination       | Summary and controls wrap           | —                                | —                                      | —                                             |
| Footer           | Note, then full-width button        | One row, button `sm:w-auto`      | —                                      | —                                             |

Both the table and the list are always in the DOM; CSS `hidden`/`md:hidden`
shows exactly one of them (the hidden one is also hidden from assistive
technology). The directory card is a bordered `section` containing the
table, the list, and the pagination strip; the shared `Table`'s own border
coincides with the card border, so the pagination divider reads as the
card's footer.

## Navigation

```text
sidebar "Members" (Admin) ───────▶ /<club_id>/members
sidebar "Members" (Leader) ──────▶ /<club_id>/members   (same screen; server scopes the data)
```

- One sidebar entry, **Members** at order 20, for both roles.
- Nothing on the screen navigates yet: row actions, **Invite members**,
  **Export directory**, and **Manage role permissions** are log-only, and
  there is no member-profile route (the backend `GET /{member_id}` and the
  client's `getMember` are ready for one).

## Controller contracts

```ts
interface MembersController {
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
```

`MembersViewProps` in `views/MembersView.tsx` mirrors this contract with
`on*` handler names; `pages/MembersPage.tsx` maps between the two explicitly.

## Data types

`types.ts` defines the display-ready UI shapes; `api.ts` defines the backend
row (`MemberRow`), the list envelope (`MemberListRow` → `MemberPage`), and
the request params (`MemberListParams`):

```ts
// types.ts
type MemberRole = "admin" | "department_leader" | "member";

interface Member {
  id: string;
  fullName: string;
  email: string | null;
  department: string | null; // department name
  role: string;              // display label derived in api.ts
  joinedAt: string;          // preformatted, e.g. "Aug 24, 2025"
}

type MemberTabId = "all" | "invitations";

interface MemberTab {
  id: MemberTabId;
  label: string;
  count?: number;
}

interface MemberStat {
  id: string;
  label: string;
  value: number | string;
  detail: string;
  icon: "members";
}

// api.ts
interface MemberRow {
  id: string;
  club_id: string;
  department_id: string | null;
  department_name: string | null;
  account_id: string | null;
  full_name: string;
  email: string | null;
  role: MemberRole;
  position: string | null;
  joined_at: string; // ISO date
}
```

## Styling and theme

- Layout/styling uses Tailwind utilities.
- Colors/radii/shadows use semantic tokens from
  `frontend/src/shared/ui/styles/tokens.css` (`bg-ui-*`, `text-ui-*`,
  `border-ui-*`, `rounded-ui-*`, `shadow-ui-*`, `bg-ui-tone-*-bg`,
  `text-ui-tone-*-fg`). No raw colour values anywhere in the feature.
- Shared UI components used as-is: `Button` (header/footer actions, retry),
  `Input` (search) and `Select` (filters) with visually hidden (`sr-only`)
  labels, and `Table` (desktop directory, visibly hidden caption
  “Club members”, built-in loading message).
- The `…` row button and the pagination buttons are plain `<button>`s with
  Tailwind token classes so their compact padding/hover colours are exact;
  everything larger uses the shared `Button`.
- Icons (download, plus, search, members, ellipsis) are small inline SVGs
  with `aria-hidden="true"` — the project has no icon dependency, following
  the departments precedent. The search icon overlays the shared `Input`
  via a relatively positioned wrapper and `paddingInlineStart` on the input.
- Page roots do not add outer gutters: `AppLayout.app-content` owns page
  padding. Feature components only add internal spacing.

## Accessibility

- Search and filters keep real `<label>` elements (via the shared `Field`)
  with `sr-only` text, so they have accessible names without a visible label
  above the control.
- Tabs use `role="tablist"`/`tab` with `aria-selected`, and the panel uses
  `role="tabpanel"` labelled by the active tab.
- The table has a (visually hidden) caption; its actions column header is
  `sr-only` “Actions”, and each row's `…` button is labelled
  `Actions for <full name>`.
- Loading uses `role="status"`; the error panel uses `role="alert"`; the
  pagination summary is `aria-live="polite"`, the current page has
  `aria-current="page"`, ellipsis gaps are `aria-hidden`, and Previous/Next
  are real `disabled` buttons at the ends.
- Decorative icons and the initials avatar are `aria-hidden="true"`;
  truncation of long names/emails on mobile keeps the full text in the DOM.
- Focus outlines come from the global `:focus-visible` rule and the shared
  components.

## Current limitations

- **Invitations tab is a placeholder**: invitations (backend + UI) are a
  separate later task. Join requests and Archived do not exist anywhere and
  their tabs were removed.
- **Log-only actions**: Export directory, Invite members, Manage role
  permissions, and the row `…` buttons only `console.log`. There is no
  action menu, invite form, permissions screen, or member profile yet — the
  backend `GET /{member_id}` and client's `getMember` are ready for one.
- **No summary endpoint**: only the Total members card is real (scoped
  unfiltered total via a `limit=1` list request). “New this month” and
  “Invitations pending” cards were removed until a summary/invites task
  provides them.
- **No status concept**: members have no status pill or filter, because the
  database has none; every roster row is a current member.
- **Department options are Admin-only**: the filter is hidden for leaders
  (the admin-only departments endpoint would `403`), and if that fetch
  fails for an Admin the filter silently falls back to “All departments”
  while the members error panel reports a real backend outage.
- Tabs are all tabbable (no roving tabindex), and both the table and the
  mobile list render in the DOM (one is CSS-hidden) — worth revisiting if
  pages grow large.
- There is no frontend test suite for this feature; verification is the
  build plus the manual checks below.

## Verifying the feature

Build and type-check:

```bash
cd frontend
npm run build
```

Manual checks (backend + local Supabase running, DevTools open):

1. Sign in as an Admin and open `/<club_id>/members`; confirm the real
   members load (Network tab shows `GET /clubs/{id}/members?limit=7&offset=0`
   plus the `limit=1` total request), the table has Member/Department/Role/
   Joined/actions columns, and the Total card matches the scoped count.
2. Type in the search box; confirm a debounced request with `search=…`,
   page 1 results, and an updated summary line.
3. Change the department and role filters; confirm `department_id` / `role`
   query params and reset to page 1.
4. Click page 2 / **Next** / **Previous**; confirm `offset` changes by 7,
   the server returns the next slice, and the buttons disable at the ends.
5. Stop the backend and reload; confirm the “Could not load members” panel
   with **Try again**, then restart it and retry successfully.
6. Sign in as a Department Leader; confirm the same screen with **no**
   department filter and only their own department's members (also in the
   Total card and tab count).
7. Switch to the **Invitations** tab (placeholder panel) and back; confirm
   there are no Join requests/Archived tabs and no status filter/pill.
8. Click **Export directory**, **Invite members**, **Manage role
   permissions**, and a row's `…`; confirm the `[members]` console logs.
9. Resize below `md` (or device toolbar ~390px): the stat card stacks, the
   role filter is full width for leaders, and the directory becomes list
   rows with initials avatars instead of the table.
10. Toggle the dark theme and confirm all colours follow the tokens
    (no hardcoded hex anywhere in `features/members/`).
