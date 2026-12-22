# Members screens (`features/members`)

The `frontend/src/features/members` feature contains the **Members** directory
screen (`/:club_id/members`): page header, membership stats, directory tabs,
search/filter toolbar, a members table on desktop that becomes a list on
mobile, pagination, and a footer note about administrator-only role changes.

This is a **UI-only step**: the screen renders dummy data from `data.ts` and
every control only updates its own visual state and logs to the console. There
is no API client and no filtering, sorting, or pagination logic yet.

The layout follows the desktop design mockup provided for this task. Smaller
screens show the **same content** adapted responsively (see
[Responsive behaviour](#responsive-behaviour)); there is no separate mobile
content set.

Both roles use the same screen: Admins and Department Leaders alike see the
sidebar entry and can open the page.

- [Quick start](#quick-start)
- [At a glance](#at-a-glance)
- [Folder map](#folder-map)
- [How the screen is mounted](#how-the-screen-is-mounted)
- [Architecture: Page → Controller → View](#architecture-page--controller--view)
- [Dummy data](#dummy-data)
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

```bash
cd frontend
npm run dev
```

Sign in as an **Admin** or as a **Department Leader**, then open the
**Members** item in the sidebar, or go to:

```text
http://localhost:5173/<club_id>/members
```

`<club_id>` is the signed-in account's club (the sidebar entry is filled from
the account by the app shell; see `docs/app-shell.md`). The screen itself
makes no API calls, so it renders as soon as the shell loads.

## At a glance

| Screen  | Route               | Page container          | View                    | Controller                            | Roles                    | Nav                              |
| ------- | ------------------- | ----------------------- | ----------------------- | ------------------------------------- | ------------------------ | -------------------------------- |
| Members | `/:club_id/members` | `pages/MembersPage.tsx` | `views/MembersView.tsx` | `controllers/useMembersController.ts` | Admin, Department Leader | `Members` (order 20, both roles) |

No aliases: unlike departments, there is no short `/members` route.

## Folder map

```text
frontend/src/features/members/
├── routes.tsx                              route + sidebar nav registration
├── types.ts                                UI types (Member, tabs, stats)
├── data.ts                                 dummy data shown by this UI-only step
├── components/
│   ├── MemberActionsButton.tsx             compact "…" button for one member row
│   ├── MemberListRow.tsx                   mobile list row (avatar, name, meta line)
│   ├── MemberStatCard.tsx                  one membership summary tile
│   ├── MemberStatusBadge.tsx               local status pill (ui-badge classes)
│   ├── MemberTable.tsx                     desktop table (shared Table)
│   └── MembersPagination.tsx               pagination strip at the card bottom
├── controllers/
│   └── useMembersController.ts             control state + console.log handlers
├── pages/
│   └── MembersPage.tsx                     connects controller to view
└── views/
    └── MembersView.tsx                     presentational screen (header, stats, tabs, toolbar, card)
```

There is no `index.ts` barrel and no `api.ts`; imports are direct and explicit.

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
  `/:club_id/members` in `app/placeholders/placeholderRoutes.ts`), so the real
  route replaces the placeholder automatically.
- `roles` and `nav.roles` both list **both** roles: Admins and Department
  Leaders see the sidebar entry and can render the page. There is no
  role-dependent redirect or read-only variant (unlike departments).
- `buildNav` fills `:club_id` from the signed-in account.
- The route uses the default `"app"` layout (sidebar + top bar).

## Architecture: Page → Controller → View

```text
MembersPage.tsx
      │
      ├── useMembersController()   control state, dummy data, console.log handlers
      └── <MembersView ... />      presentational screen (header/stats/tabs/toolbar/card)
                                        │
                                        ├── <MemberStatCard ... />    ×3
                                        ├── <MemberTable ... />       desktop (shared Table)
                                        ├── <MemberListRow ... />     mobile rows
                                        └── <MembersPagination ... /> card footer
```

### Page container

`pages/MembersPage.tsx` calls the controller and passes every value and
handler to the view as explicit props. It contains no logic of its own.

### Controller

`useMembersController.ts` owns:

- the dummy content, imported from `data.ts`: `members`, `stats`, `tabs`, the
  three filter-option lists, and `pageNumbers`;
- the control state: `query`, `departmentFilter` (default `"all"`),
  `roleFilter` (default `"all"`), `statusFilter` (default `"active"`),
  `activeTabId` (default `"all"`) and `currentPage` (default `1`);
- `membersSummary`, the pagination line
  (`Showing 1–7 of 128 members`, built from the dummy row count and
  `totalMembersCount`), so the view only renders the string;
- handlers that update the state above and `console.log` their intent with a
  `[members]` prefix:
  - `handleQueryChange`, `handleDepartmentFilterChange`,
    `handleRoleFilterChange`, `handleStatusFilterChange` — set the value and log it;
  - `handleTabChange` — sets the active tab and logs its id;
  - `handlePageChange` — sets the current page and logs it;
  - `handleExportDirectory`, `handleInviteMembers`, `handleManageRolePermissions`
    — log only;
  - `handleMemberActions(member)` — logs the member's name and id.

There is deliberately no filtering, sorting, searching, or page slicing: the
same seven dummy rows render for every tab/filter/page combination.

### View

`MembersView.tsx` and the components are presentational: they render the
props they receive and call handler props. No component imports `data.ts`.
The only derivations in the view layer are display ones: picking the active
tab object for its label, the initials avatar in `MemberListRow`, and the
`department · role · joinedAt` meta line.

## Dummy data

There is no API client. `data.ts` holds the placeholder content from the
desktop mockup; the controller imports it and hands it to the view as props.
When the members API exists, this file is what gets replaced by an `api.ts`
in the departments style — the controller/view contracts should not need to
change shape, only the source of the values.

| Export              | Contents                                                                                     |
| ------------------- | -------------------------------------------------------------------------------------------- |
| `totalMembersCount` | `128` — used by the first stat card, the “All members” tab count, and the pagination summary |
| `dummyMembers`      | The 7 mockup rows (Maya Chen … Olivia Brooks), all `status: "active"`                        |
| `memberStats`       | The 3 summary cards (total / new this month / invitations pending)                           |
| `memberTabs`        | All members 128 · Invitations 7 · Join requests 4 · Archived (no count)                      |
| `departmentOptions` | “All departments” + Executive, Engineering, Finance, Design, Events, Partnerships            |
| `roleOptions`       | “All roles” + President / Admin, Department Leader, Treasurer, Member                        |
| `statusOptions`     | “Active members” (default), “All statuses”                                                   |
| `pageNumbers`       | `[1, 2]` — the dummy pagination pages                                                        |

`joinedAt` values are preformatted display strings (for example
`"Aug 24, 2025"`) for this UI-only step; a future API mapping should convert
the backend date to this shape (or change the type) in one place.

## Screen reference

### Members (`/:club_id/members`)

**What it shows:**

- Header: “People make the club.” title, the subtitle “Manage membership,
  assign roles, and help every maker find their team.”, and two buttons on
  the right — **Export directory** (secondary, download icon) and
  **Invite members** (primary, plus icon).
- Three stat cards (`MemberStatCard`): **Total members** 128 (“Across
  6 departments”), **New this month** 12 (“↑ 4 more than September”, shown in
  the success tone), **Invitations pending** 7 (“Last invitation sent
  2 hours ago”).
- Tabs (`role="tablist"`): **All members** 128 · **Invitations** 7 ·
  **Join requests** 4 · **Archived**. The active tab is underlined in the
  primary colour.
- On the **All members** tab:
  - Toolbar: a search input (placeholder “Search name or university email”,
    with a magnifier icon inside the field) and three filter selects —
    **All departments**, **All roles**, **Active members**.
  - Directory card: on desktop, the shared `Table` with columns **Member**
    (name over email), **Department**, **Role**, **Joined**, **Status**
    (Active pill) and a `…` actions column; below `md`, a list of
    `MemberListRow`s instead (initials avatar, name over email, a
    `department · role · joined` meta line, status pill, `…`).
  - Pagination strip at the card bottom: “Showing 1–7 of 128 members” and
    **Previous** / 1 / 2 / **Next**; Previous is disabled on page 1 and Next
    on the last page.
- On any other tab: a placeholder panel in the same card area — the tab name
  as heading and “This section will be built in a later step.” No rows are
  invented for those tabs.
- Footer: the note “Only administrators can change club-wide roles and
  membership.” and a **Manage role permissions** button.

**Interactions (all `console.log` only, prefix `[members]`):**

- Typing in search, changing any filter, switching tabs, or changing page
  updates the corresponding control state and logs the new value; the rows
  do not change.
- **Export directory**, **Invite members**, **Manage role permissions**, and
  each row's `…` button log their intent (the row button logs the member's
  name and id). No menus, dialogs, downloads, or navigation happen yet.

## Responsive behaviour

One screen, one content set; layout adapts by breakpoint:

| Element    | Below `sm`                                                                    | `sm` (640px) and up                | `md` (768px) and up                     | `lg` (1024px) and up                                     |
| ---------- | ----------------------------------------------------------------------------- | ---------------------------------- | --------------------------------------- | -------------------------------------------------------- |
| Header     | Title, then buttons stacked full-width                                        | Buttons side by side (`sm:w-auto`) | —                                       | —                                                        |
| Stats      | 1 column                                                                      | 3 columns                          | —                                       | —                                                        |
| Tabs       | Horizontally scrollable (`overflow-x-auto`)                                   | —                                  | —                                       | —                                                        |
| Toolbar    | Search full width; filters two per row (`w-[calc(50%-0.25rem)]`), third wraps | Filters fixed `w-44`               | —                                       | Search (max-width) and filters on one row, space-between |
| Directory  | List rows (`MemberListRow`)                                                   | —                                  | Table (`MemberTable`) replaces the list | —                                                        |
| Pagination | Summary and controls wrap                                                     | —                                  | —                                       | —                                                        |
| Footer     | Note, then full-width button                                                  | One row, button `sm:w-auto`        | —                                       | —                                                        |

Both the table and the list are always in the DOM; CSS `hidden`/`md:hidden`
shows exactly one of them (the hidden one is also hidden from assistive
technology). The directory card is a bordered `section` containing the table,
the list, and the pagination strip; the shared `Table`'s own border coincides
with the card border, so the pagination divider reads as the card's footer.

## Navigation

```text
sidebar "Members" (Admin) ───────▶ /<club_id>/members
sidebar "Members" (Leader) ──────▶ /<club_id>/members   (same screen, no redirect)
```

- One sidebar entry, **Members** at order 20, for both roles.
- Nothing on the screen navigates yet: row actions, **Invite members**,
  **Export directory**, and **Manage role permissions** are log-only, and
  there is no member-profile route.

## Controller contracts

```ts
interface MembersController {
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
```

`MembersViewProps` in `views/MembersView.tsx` mirrors this contract with
`on*` handler names; `pages/MembersPage.tsx` maps between the two explicitly.

## Data types

`types.ts` defines the UI shapes; filter options reuse the shared
`SelectOption` type (`{ value, label, disabled? }`):

```ts
type MemberStatus = "active";

interface Member {
  id: string;
  fullName: string;
  email: string;
  department: string;
  role: string;
  joinedAt: string; // preformatted display string for now
  status: MemberStatus;
}

type MemberTabId = "all" | "invitations" | "join-requests" | "archived";

interface MemberTab {
  id: MemberTabId;
  label: string;
  count?: number;
}

type MemberStatIcon = "members" | "newThisMonth" | "invitations";

interface MemberStat {
  id: string;
  label: string;
  value: number;
  detail: string;
  detailTone?: "success";
  icon: MemberStatIcon;
}
```

## Styling and theme

- Layout/styling uses Tailwind utilities.
- Colors/radii/shadows use semantic tokens from
  `frontend/src/shared/ui/styles/tokens.css` (`bg-ui-*`, `text-ui-*`,
  `border-ui-*`, `rounded-ui-*`, `shadow-ui-*`, `bg-ui-tone-*-bg`,
  `text-ui-tone-*-fg`). No raw colour values anywhere in the feature.
- Shared UI components used as-is: `Button` (header/footer actions), `Input`
  (search) and `Select` (filters) with visually hidden (`sr-only`) labels,
  and `Table` (desktop directory, visibly hidden caption “Club members”).
- `MemberStatusBadge` is local because the shared `StatusBadge` only knows
  event/task statuses; it reuses the shared `ui-badge` classes and tone
  tokens instead of changing `shared/ui`.
- The `…` row button and the pagination buttons are plain `<button>`s with
  Tailwind token classes so their compact padding/hover colours are exact;
  everything larger uses the shared `Button`.
- Icons (download, plus, search, stat icons, ellipsis) are small inline SVGs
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
- The pagination summary is `aria-live="polite"`, the current page has
  `aria-current="page"`, and Previous/Next are real `disabled` buttons at
  the ends.
- Decorative icons and the initials avatar are `aria-hidden="true"`;
  truncation of long names/emails on mobile keeps the full text in the DOM.
- Focus outlines come from the global `:focus-visible` rule and the shared
  components.

## Current limitations

- **No backend wiring**: no `api.ts`, no fetch, no auth/token handling. All
  content is the dummy data in `data.ts`; search, filters, tabs, and
  pagination change control state (and log) but never change the rows shown.
- **Non–All-members tabs are placeholders**: Invitations, Join requests, and
  Archived show “This section will be built in a later step.” and have no
  content of their own yet.
- **No actions behind the buttons**: Export directory, Invite members,
  Manage role permissions, and the row `…` buttons only `console.log`. There
  is no action menu, invite form, permissions screen, or member profile.
- **No role differentiation**: both roles see the identical screen, including
  Invite/Export/Manage role permissions. Hiding or guarding those controls
  per role is future work (and must also be enforced by the backend).
- Only the `active` member status exists; `MemberStatus` will grow when the
  API returns other states. The dummy `joinedAt` strings are copied from the
  mockup verbatim.
- Tabs are all tabbable (no roving tabindex), and both the table and the
  mobile list render in the DOM (one is CSS-hidden) — fine for dummy data,
  worth revisiting when real pagination exists.
- There is no frontend test suite for this feature; verification is the
  build plus the manual checks below.

## Verifying the feature

Build and type-check:

```bash
cd frontend
npm run build
```

Manual checks (DevTools console open):

1. Sign in as an Admin, open the sidebar **Members** entry (or
   `/<club_id>/members`); confirm the header, 3 stat cards, tabs, toolbar,
   7-row table with Active pills, pagination strip, and footer note render.
2. Sign in as a Department Leader and confirm the same sidebar entry and
   screen (no redirect).
3. Type in the search box and change each filter; confirm the controls keep
   their values and `[members]` logs appear, while the rows stay unchanged.
4. Click **Export directory**, **Invite members**, **Manage role
   permissions**, and a row's `…`; confirm the matching `[members]` logs.
5. Switch to **Invitations** / **Join requests** / **Archived**; confirm the
   placeholder panel, then back to **All members**.
6. Click page 2 / **Next** / **Previous**; confirm the highlighted page moves
   and the buttons disable at the ends.
7. Resize below `md` (or device toolbar ~390px): stats stack, header buttons
   go full width, filters wrap two per row, and the directory becomes list
   rows with initials avatars instead of the table.
8. Toggle the dark theme and confirm all colours follow the tokens
   (no hardcoded hex anywhere in `features/members/`).
