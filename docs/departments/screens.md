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

| Screen      | Route                   | Page container              | View                        | Controller                                | Roles      | Nav                      |
| ----------- | ----------------------- | --------------------------- | --------------------------- | ----------------------------------------- | ---------- | ------------------------ |
| Departments | `/:club_id/departments` | `pages/DepartmentsPage.tsx` | `views/DepartmentsView.tsx` | `controllers/useDepartmentsController.ts` | Admin only | `Departments` (order 25) |

## Folder map

```text
frontend/src/features/departments/
├── routes.tsx                          route + sidebar nav registration
├── types.ts                            UI type for dummy department data
├── components/
│   └── DepartmentCard.tsx              presentational department card
├── controllers/
│   └── useDepartmentsController.ts     dummy data + console.log handlers
├── pages/
│   └── DepartmentsPage.tsx             connects controller to view
└── views/
    └── DepartmentsView.tsx             departments UI (Tailwind + shared UI)
```

## How the screen is mounted

The feature registers its route in `features/departments/routes.tsx` using
`defineRoutes([...])`. The app shell auto-discovers feature routes via
`import.meta.glob` in `app/routes/collectRoutes.ts`, so there is no central route
list to edit.

The route is:

```ts
{
  id: "departments",
  path: "/:club_id/departments",
  title: "Departments",
  roles: ["admin"],
  nav: { label: "Departments", order: 25 },
  component: lazy(() => import("./pages/DepartmentsPage")),
}
```

Notes:

- `roles: ["admin"]` means the page is intended for Admins only and the nav item
  is shown only to Admin accounts by `buildNav`.
- `/:club_id` uses the same param name as the shell (`buildPath` fills it from
  the signed-in account).
- The route uses the default `"app"` layout, so it renders inside the sidebar and
  top bar.

## Architecture: Page -> Controller -> View

The feature follows the same container/presentational split as auth:

```text
DepartmentsPage.tsx
      │
      ├── useDepartmentsController()  owns dummy data + handlers (console.log)
      │
      └── <DepartmentsView ... />     renders UI only
```

### Page container

`pages/DepartmentsPage.tsx` calls the controller and passes its state/handlers to
the view. It contains no UI logic.

### Controller

`controllers/useDepartmentsController.ts` owns:

- dummy department data (local constant);
- the search query state;
- filtered departments (UI-only local filtering);
- handlers that only log:
  - `handleQueryChange` -> `console.log("departments:query", value)`
  - `handleCreateDepartment` -> `console.log("departments:create")`
  - `handleViewDepartment` -> `console.log("departments:view", departmentId)`

### View

`views/DepartmentsView.tsx` and `components/DepartmentCard.tsx` are
presentational:

- render header, search field, count, cards, and empty state;
- call handler props;
- contain no API calls and no business logic.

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
- Clicking “View department” logs `DepartmentCard:view:click` and
  `departments:view`.

## Navigation

The sidebar entry is registered by the route (`nav.label = "Departments"`). It
appears for Admin users and resolves to `/<club_id>/departments`.

This is a normal in-app page (not `layout: "bare"`), so it renders inside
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
```

The contract is intentionally small because the screen is UI-only.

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

This is temporary and will be replaced by real API data later.

## Styling and theme

- Layout/styling uses Tailwind utilities.
- Colors/radii/shadows use semantic tokens from
  `frontend/src/shared/ui/styles/tokens.css` (`bg-ui-*`, `text-ui-*`,
  `border-ui-*`, `rounded-ui-*`, `shadow-ui-*`).
- Shared UI components are used where appropriate (`Button`, `Input`).
- Department accent color is data-driven (`style={{ backgroundColor: ... }}` for
  the small dot only); it is not a UI theme token.

## Current limitations

- UI only: no backend/API calls.
- Controller handlers only `console.log(...)`.
- “Create department” and “View department” do not open real flows/pages yet.
- Search is local filtering over dummy data.
- No create/edit/delete/detail department screens yet.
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
6. Click **View department** on a card and confirm console logs include the department id.
7. Type in the search box and confirm the list filters and logs `departments:query`.
8. Resize to mobile width and confirm cards stack in one column.
9. Sign in as a Department Leader and confirm the Departments nav item is not shown (admin-only route).
