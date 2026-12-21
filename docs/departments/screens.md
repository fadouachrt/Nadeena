# Departments screens (`features/departments`)

The `frontend/src/features/departments` feature contains the **Departments** page
for club admins. It is **UI-only** for now: the page renders dummy data and the
controller handlers only `console.log(...)` (no API calls, no mutations).

The layout is based on the Figma exports in this folder:
`Page content.svg` (desktop) and `Page content mobile.svg` (mobile).

- [Quick start](#quick-start)
- [At a glance](#at-a-glance)
- [Folder map](#folder-map)
- [How the screen is mounted](#how-the-screen-is-mounted)
- [Architecture: Page -> Controller -> View](#architecture-page--controller--view)
- [Screen reference](#screen-reference)
- [Navigation](#navigation)
- [Controller contract](#controller-contract)
- [Dummy data](#dummy-data)
- [Styling and theme](#styling-and-theme)
- [Current limitations](#current-limitations)
- [Verifying the feature](#verifying-the-feature)

## Quick start

```bash
cd frontend
npm run dev
```

Sign in as an **Admin**, then open the **Departments** item in the sidebar, or go
to:

```text
http://localhost:5173/<club_id>/departments
```

Example with the dev session shape: `http://localhost:5173/club-1/departments`.

## At a glance

| Screen             | Route                       | Page container                    | View                            | Controller                                        | Roles      | Nav                      |
| ------------------ | --------------------------- | --------------------------------- | ------------------------------- | ------------------------------------------------- | ---------- | ------------------------ |
| Departments        | `/:club_id/departments`     | `pages/DepartmentsPage.tsx`       | `views/DepartmentsView.tsx`     | `controllers/useDepartmentsController.ts`          | Admin only | `Departments` (order 25) |
| Departments index  | `/departments`              | `pages/DepartmentsPage.tsx`       | `views/DepartmentsView.tsx`     | `controllers/useDepartmentsController.ts`          | Admin only | none (alias)             |
| Department detail  | `/departments/:department_id` | `pages/DepartmentDetailPage.tsx` | `views/DepartmentDetailView.tsx` | `controllers/useDepartmentDetailController.ts`     | Admin only | none (opened from a card) |

## Folder map

```text
frontend/src/features/departments/
├── routes.tsx                          routes + sidebar nav registration
├── types.ts                            UI types for dummy department data
├── components/
│   ├── DepartmentCard.tsx              presentational department card
│   ├── DepartmentEventRow.tsx          one event on the detail page
│   ├── DepartmentMemberRow.tsx         one member on the detail page
│   └── DepartmentStat.tsx              detail-page stat tile
├── controllers/
│   ├── useDepartmentsController.ts     dummy data + handlers
│   └── useDepartmentDetailController.ts
│                                       dummy detail data + handlers
├── pages/
│   ├── DepartmentsPage.tsx             connects list controller to view
│   └── DepartmentDetailPage.tsx        connects detail controller to view
└── views/
    ├── DepartmentsView.tsx             departments list UI
    └── DepartmentDetailView.tsx        department detail UI
```

## How the screen is mounted

The feature registers its route in `features/departments/routes.tsx` using
`defineRoutes([...])`. The app shell auto-discovers feature routes via
`import.meta.glob` in `app/routes/collectRoutes.ts`, so there is no central route
list to edit.

The routes are:

```ts
{
  id: "departments",
  path: "/:club_id/departments",
  title: "Departments",
  roles: ["admin"],
  nav: { label: "Departments", order: 25 },
  component: lazy(() => import("./pages/DepartmentsPage")),
},
{
  id: "departments-index",
  path: "/departments",
  title: "Departments",
  roles: ["admin"],
  component: lazy(() => import("./pages/DepartmentsPage")),
},
{
  id: "department-detail",
  path: "/departments/:department_id",
  title: "Department",
  roles: ["admin"],
  component: lazy(() => import("./pages/DepartmentDetailPage")),
}
```

Notes:

- `roles: ["admin"]` means the page is intended for Admins only and the nav item
  is shown only to Admin accounts by `buildNav`.
- `/:club_id` uses the same param name as the shell (`buildPath` fills it from
  the signed-in account).
- `/departments` is a short alias for the list. It has no `nav`, so it does not
  add a second sidebar item.
- `/departments/:department_id` is the detail page opened by a card. The id is
  read with `useParams()` in the detail controller.
- Routes use the default `"app"` layout, so pages render inside the sidebar and
  top bar.

## Architecture: Page -> Controller -> View

The feature follows the same container/presentational split as auth:

```text
DepartmentsPage.tsx
      │
      ├── useDepartmentsController()  owns list data + handlers, navigates on View
      │
      └── <DepartmentsView ... />     renders UI only

DepartmentDetailPage.tsx
      │
      ├── useDepartmentDetailController()
      │                               reads :department_id, owns dummy detail data
      │
      └── <DepartmentDetailView ... /> renders UI only
```

### Page container

`pages/DepartmentsPage.tsx` calls the controller and passes its state/handlers to
the view. It contains no UI logic.

### Controller

`controllers/useDepartmentsController.ts` owns:

- dummy department data (local constant);
- the search query state;
- filtered departments (UI-only local filtering);
- handlers:
  - `handleQueryChange` -> logs and updates local query state
  - `handleCreateDepartment` -> `console.log("departments:create")`
  - `handleViewDepartment` -> logs, then navigates to `/departments/<id>`

`controllers/useDepartmentDetailController.ts` owns:

- the `department_id` route param;
- lookup in `DUMMY_DEPARTMENT_DETAILS`;
- handlers that log:
  - back to the list (also navigates to `/departments`);
  - add event / see all events / view one event;
  - view members / view one member.

### View

`views/DepartmentsView.tsx` and `components/DepartmentCard.tsx` are
presentational:

- render header, search field, count, cards, and empty state;
- call handler props;
- contain no API calls and no business logic.

`views/DepartmentDetailView.tsx` and its small components are also
presentational:

- render hero, stats, events, about panel, and member list;
- render a “Department not found” state for unknown ids;
- call handler props only.

## Screen reference

### Departments (`/:club_id/departments`)

**What it shows (dummy UI):**

- Page header: “Departments” title + short description.
- Primary action: **Create department** button (logs only).
- Search input: filters the visible dummy cards by name/description/leader (UI-only).
- Result count (“Showing N departments”).
- Responsive cards grid:
  - mobile: 1 column
  - desktop (`md+`): 2 columns
- Each card shows:
  - department name
  - description
  - leader name
  - members count
  - **View department** button (logs only)
  - a small color dot (data-driven department color)

**Interactions (all console.log):**

- Typing in search logs `departments:query`.
- Clicking “Create department” logs `DepartmentsView:create:click` and
  `departments:create`.
- Clicking “View department” logs `departments:view` and opens
  `/departments/<id>`.

### Department detail (`/departments/:department_id`)

**What it shows (dummy UI):**

- Hero with the department color, name, description, and focus-area chips.
- Actions: **Add event**, **View members**, and **All departments** (back).
- Stats: members, events, and focus areas.
- Events panel with event title, date, location, and `StatusBadge`.
- About panel with leader, meeting schedule, and contact email.
- Members panel with a short member list and “View all”.
- An unknown id shows a “Department not found” panel.

**Interactions (all console.log except navigation back):**

- **All departments** logs and navigates to `/departments`.
- **Add event**, **See all events**, **View** (event), **View members**, and
  **View** (member) log with the relevant id.

Try: `/departments/dept-1`, `/departments/dept-2`, `/departments/dept-3`,
`/departments/dept-4`.

## Navigation

The sidebar entry is registered by the route (`nav.label = "Departments"`). It
appears for Admin users and resolves to `/<club_id>/departments`.

The detail page has no `nav` entry. It is reached from a department card, which
navigates to `/departments/<id>`. The short `/departments` alias is used by the
back action.

All routes are normal in-app pages (not `layout: "bare"`), so they render inside
`AppLayout` with the sidebar and top bar.

## Controller contract

```ts
interface DepartmentsController {
  departments: Department[];
  query: string;
  handleQueryChange: (value: string) => void;
  handleCreateDepartment: () => void;
  handleViewDepartment: (departmentId: string) => void;
}

interface DepartmentDetailController {
  departmentId: string | undefined;
  department: DepartmentDetail | null;
  handleBackToDepartments: () => void;
  handleAddEvent: () => void;
  handleViewAllEvents: () => void;
  handleViewEvent: (eventId: string) => void;
  handleViewMembers: () => void;
  handleViewMember: (memberId: string) => void;
}
```

The contracts are intentionally small because the screens are UI-only.

## Dummy data

Dummy data lives in `controllers/useDepartmentsController.ts` as
`DUMMY_DEPARTMENTS`. Each item matches:

```ts
interface Department {
  id: string;
  name: string;
  description: string;
  color: string; // data-driven accent (real app: departments.calendar_color)
  leaderName: string;
  membersCount: number;
}
```

Detail dummy data lives in
`controllers/useDepartmentDetailController.ts` as `DUMMY_DEPARTMENT_DETAILS`.
It extends `Department` with:

```ts
interface DepartmentDetail extends Department {
  email: string;
  meetingSchedule: string;
  focusAreas: string[];
  events: DepartmentEvent[];
  members: DepartmentMember[];
}
```

Event statuses use the shared `EventStatus` enum through `StatusBadge`.

This is temporary and will be replaced by real API data later.

## Styling and theme

- Layout/styling uses Tailwind utilities.
- Colors/radii/shadows use semantic tokens from
  `frontend/src/shared/ui/styles/tokens.css` (`bg-ui-*`, `text-ui-*`,
  `border-ui-*`, `rounded-ui-*`, `shadow-ui-*`).
- Shared UI components are used where appropriate (`Button`, `Input`,
  `StatusBadge`).
- Department accent color is data-driven (`style={{ backgroundColor: ... }}` for
  accent strips/dots only); it is not a UI theme token.
- The page roots do not add outer gutters: `AppLayout.app-content` already owns
  page padding. Feature components only add internal padding.

## Current limitations

- UI only: no backend/API calls.
- Action handlers only `console.log(...)`; navigation is SPA-only.
- “Create department” and “Add event” do not open real flows yet.
- Search is local filtering over dummy data.
- Events and members are short dummy lists, not full directories.
- Department fields shown are a UI placeholder subset; real schema fields may differ.

## Verifying the feature

```bash
cd frontend
npm run build
```

Manual checks:

1. Sign in as an Admin.
2. Confirm “Departments” appears in the sidebar (between Members and Events).
3. Open `/club-1/departments` (or your club id) and confirm the page renders inside the app shell.
4. Confirm the 4 dummy department cards render with name, description, leader, and member count.
5. Click **Create department** and confirm console logs appear.
6. Click **View department** on a card and confirm the detail page opens at
   `/departments/<id>` and the console logs include the department id.
7. Type in the search box and confirm the list filters and logs `departments:query`.
8. Resize to mobile width and confirm cards stack in one column.
9. Open `/departments/dept-1` through `/departments/dept-4` and confirm each
   detail page renders its own events and members.
10. Open `/departments/unknown` and confirm the “Department not found” panel.
11. Click **Add event**, **See all events**, event **View**, **View members**,
    and member **View**; confirm the console logs.
12. Click **All departments** and confirm it returns to `/departments`.
13. Sign in as a Department Leader and confirm the Departments nav item is not shown (admin-only route).
