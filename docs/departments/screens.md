# Departments screens (`features/departments`)

The `frontend/src/features/departments` feature contains the **Departments**
list and detail pages. Admins see the full list and manage departments (search,
create, edit, delete) through the backend CRUD API in
`docs/departments/backend.md`. A Department Leader sees a **Departments**
sidebar entry that goes straight to their own department's read-only detail
page; opening `/<club_id>/departments` redirects there as well.

The original layout is based on the Figma exports in this folder:
`Page content.svg` (desktop) and `Page content mobile.svg` (mobile).

- [Quick start](#quick-start)
- [At a glance](#at-a-glance)
- [Folder map](#folder-map)
- [How the screens are mounted](#how-the-screens-are-mounted)
- [Architecture: Page → Controller → View](#architecture-page--controller--view)
- [API client](#api-client)
- [Screen reference](#screen-reference)
  - [Departments (`/:club_id/departments`)](#departments-club_iddepartments)
  - [Department detail (`/:club_id/departments/:department_id`)](#department-detail-club_iddepartmentsdepartment_id)
  - [Create / edit modal](#create--edit-modal)
  - [Delete confirmation](#delete-confirmation)
- [Navigation](#navigation)
- [Controller contracts](#controller-contracts)
- [Data types](#data-types)
- [Styling and theme](#styling-and-theme)
- [Accessibility](#accessibility)
- [Current limitations](#current-limitations)
- [Verifying the feature](#verifying-the-feature)

## Quick start

With the backend and local Supabase running:

```bash
cd frontend
npm run dev
```

Sign in as an **Admin**, then open the **Departments** item in the sidebar, or
go to:

```text
http://localhost:5173/<club_id>/departments
```

`<club_id>` is the UUID of the signed-in account's club (it comes from
`AuthProvider`, not from `getDevAccount()`). A Department Leader can open the
same URL directly and is redirected to
`/<club_id>/departments/<their department_id>` (read-only).

## At a glance

| Screen            | Route                                  | Page container                   | View                             | Controller                                     | Roles                          | Nav                                      |
| ----------------- | -------------------------------------- | -------------------------------- | -------------------------------- | ---------------------------------------------- | ------------------------------ | ---------------------------------------- |
| Departments       | `/:club_id/departments`                | `pages/DepartmentsPage.tsx`      | `views/DepartmentsView.tsx`      | `controllers/useDepartmentsController.ts`      | Admin, Leader (redirected)     | `Departments` (order 25, Admin only)      |
| Department detail | `/:club_id/departments/:department_id` | `pages/DepartmentDetailPage.tsx` | `views/DepartmentDetailView.tsx` | `controllers/useDepartmentDetailController.ts` | Admin, own Leader (read-only)  | `Departments` (order 25, Leader only)      |
| Departments alias | `/departments`                         | `pages/DepartmentsPage.tsx`      | `views/DepartmentsView.tsx`      | `controllers/useDepartmentsController.ts`      | Admin, Leader (redirected)     | none (alias)                             |
| Detail alias      | `/departments/:department_id`          | `pages/DepartmentDetailPage.tsx` | `views/DepartmentDetailView.tsx` | `controllers/useDepartmentDetailController.ts` | Admin, own Leader (read-only)  | none (alias)                             |

## Folder map

```text
frontend/src/features/departments/
├── routes.tsx                          routes + sidebar nav registration
├── types.ts                            UI types for departments and forms
├── api.ts                              HTTP calls, error class, row mapping
├── components/
│   ├── DepartmentCard.tsx              presentational department card + actions
│   ├── DepartmentFormModal.tsx         create / edit department form dialog
│   ├── DepartmentEventRow.tsx          kept for future event wiring
│   ├── DepartmentMembersCard.tsx       read-only members preview on the detail page
│   └── DepartmentStat.tsx              detail-page stat tile
├── controllers/
│   ├── useDepartmentsController.ts     list, search, create/edit/delete state
│   ├── useDepartmentDetailController.ts
│   │                                   load one department, edit/delete
│   └── useDepartmentMembersController.ts
│                                       members preview (first 10) for the detail page
├── pages/
│   ├── DepartmentsPage.tsx             connects list controller, view, dialogs
│   └── DepartmentDetailPage.tsx        connects detail + members controllers, view, dialogs
└── views/
    ├── DepartmentsView.tsx             departments list UI
    └── DepartmentDetailView.tsx        department detail UI
```

There is no `index.ts` barrel; imports are direct and explicit.

## How the screens are mounted

The app shell auto-discovers feature routes via `import.meta.glob` in
`app/routes/collectRoutes.ts`, so there is no central route list to edit.

`routes.tsx` registers (with `ROLES = ["admin", "department_leader"]`):

```ts
{
  id: "departments",
  path: "/:club_id/departments",
  title: "Departments",
  roles: ROLES,
  nav: { label: "Departments", order: 25, roles: ["admin"] },
  component: lazy(() => import("./pages/DepartmentsPage")),
},
{
  id: "department-detail",
  path: "/:club_id/departments/:department_id",
  title: "Department",
  roles: ROLES,
  nav: { label: "Departments", order: 25, roles: ["department_leader"] },
  component: lazy(() => import("./pages/DepartmentDetailPage")),
}
```

Plus two aliases without `nav`: `/departments` and `/departments/:department_id`.

Notes:

- `roles` allows both roles to render these pages. The backend enforces admin
  access on list/mutations and own-department access on `GET /{department_id}`
  with `403`.
- `nav.roles` gives each role one **Departments** sidebar entry at order 25:
  Admins go to `/<club_id>/departments`, while Leaders go directly to
  `/<club_id>/departments/<their department_id>` (no sidebar entry if the Leader
  has no department assigned).
- `buildNav` fills `:club_id` and `:department_id` from the signed-in account.
- Cards navigate to the club-scoped detail route
  `/<club_id>/departments/<department_id>`.
- The short `/departments/:department_id` alias falls back to
  `useAuth().user.club_id` for the API call so existing links keep working.
- All four routes use the default `"app"` layout (sidebar + top bar).

## Architecture: Page → Controller → View

```text
DepartmentsPage.tsx
      │
      ├── useDepartmentsController()  API calls, debounced search, dialog state
      ├── <DepartmentsView ... />     presentational list/hero/toolbar/grid
      ├── <DepartmentFormModal ... /> create / edit dialog
      └── <Modal ... />               delete confirmation

DepartmentDetailPage.tsx
      │
      ├── useDepartmentDetailController()  GET/PATCH/DELETE one department
      ├── <DepartmentDetailView ... />     presentational detail screen
      ├── <DepartmentFormModal ... />      edit dialog
      └── <Modal ... />                    delete confirmation
```

### Page container

`pages/DepartmentsPage.tsx` and `pages/DepartmentDetailPage.tsx` call their
controller and pass state/handlers to the view and dialogs. They do not call
the API directly.

### Controller

`useDepartmentsController.ts` owns:

- `departments`, `query`, `loading`, `error` (with `debouncedQuery` and
  `reloadKey` internally);
- modal state: `formOpen`, `editingDepartment`, `isSubmitting`, `formError`,
  `deletingDepartment`, `isDeleting`;
- search debounce (`250 ms`) and cancellation of stale responses;
- leader handling: if `user.role === "department_leader"`, it never calls the
  admin-only list endpoint. Instead it replaces the history entry with
  `/<club_id>/departments/<user.department_id>` (or shows
  "No department is assigned to your account." when no department is linked);
- API calls and toasts:
  - `listDepartments(clubId, debouncedQuery)` on mount, search change, or retry;
  - `createDepartment` / `updateDepartment` → success toast + reload (creating
    clears the search query so the new card is visible);
  - `deleteDepartment` → success toast + reload, or an error toast showing the
    backend `409` message when the department is still referenced;
  - `handleViewDepartment` → navigates to
    `/${clubId}/departments/${departmentId}`.

`useDepartmentDetailController.ts` owns:

- `department`, `loading`, `notFound`, `error`, `canManage`;
- modal state: `formOpen`, `isSubmitting`, `formError`, `deleteOpen`,
  `isDeleting`;
- leader handling: `canManage` is true only for Admins. A Leader requesting a
  different `department_id` is replaced with their own detail URL; all edit and
  delete handlers are no-ops for Leaders, and the back button goes to their
  dashboard (`getHomePath(user)`) instead of looping back to the list;
- `getDepartment(clubId, department_id)` on mount or retry (`404` maps to
  `notFound`), `updateDepartment` on edit, `deleteDepartment` on delete
  (navigates back to `/${clubId}/departments` after success).

### View

`DepartmentsView.tsx`, `DepartmentCard.tsx`, `DepartmentDetailView.tsx`, and
`DepartmentStat.tsx` are presentational: they render state passed by the
controller and call handler props. `DepartmentFormModal.tsx` owns only local
form values and client validation; submission goes to the controller.

## API client

`api.ts` is the only file that calls `fetch`:

- Base URL: `import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000"`.
- Token: `loadStoredAuth()?.session.access_token` from `app/session.ts`, sent as
  `Authorization: Bearer <token>`. If there is no token, it throws
  `DepartmentApiError(401, "Your session has expired. Please sign in again.")`.
- Errors: FastAPI `{ detail: "text" }` or `{ detail: [{ msg }] }` becomes a
  `DepartmentApiError` with `status` and `message`. Network failures become
  `DepartmentApiError(0, "Cannot reach the server. Check your connection.")`.
- Row mapping: `toDepartment(row)` maps `description ?? ""`,
  `calendar_color → color`, and `created_at → createdAt`.

| Function                                | Request                                                     |
| --------------------------------------- | ----------------------------------------------------------- |
| `listDepartments(clubId, search?)`      | `GET /clubs/{club_id}/departments?search=...`               |
| `getDepartment(clubId, departmentId)`   | `GET /clubs/{club_id}/departments/{department_id}`          |
| `createDepartment(clubId, payload)`     | `POST /clubs/{club_id}/departments`                         |
| `updateDepartment(clubId, id, payload)` | `PATCH /clubs/{club_id}/departments/{department_id}`        |
| `deleteDepartment(clubId, id)`          | `DELETE /clubs/{club_id}/departments/{department_id}` (204) |

`search` is only added to the query string when the trimmed term is non-empty
and is capped at 150 characters to match the backend schema.

## Screen reference

### Departments (`/:club_id/departments`)

**What it shows:**

- Page header: “Departments” title, short description, **Departments** count
  pill, and **Create department** button.
- Search input (`maxLength={150}`) with placeholder “Search by department or
  leader name”, plus a “Showing N departments” count.
- Loading state (`role="status"`), error panel with **Try again**, empty state
  with **Create department**, or a responsive card grid (1 column on mobile,
  2 from `md`).
- Each card shows the department's accent strip/dot (`calendar_color`),
  initials, name, description (or “No description yet.”), hex color, creation
  date, and **Edit**, **Delete**, **View department** actions.

**Interactions:**

- **Admin**: typing in search updates the query state; after a 250 ms debounce
  the controller calls `GET /clubs/{club_id}/departments?search=<term>`.
- **Admin**: **Create department** opens `DepartmentFormModal` in create mode;
  **Edit** opens it prefilled with that department; **Delete** opens a
  confirmation dialog with that department's name.
- **View department** navigates to `/<club_id>/departments/<id>`.
- **Try again** increments `reloadKey` to re-run the current request.
- **Department Leader**: opening this URL immediately redirects to
  `/<club_id>/departments/<their department_id>` (replace, no `403` and no list
  request); if no department is linked, an error message is shown.

### Department detail (`/:club_id/departments/:department_id`)

**What it shows:**

- Loading state, error panel with **Try again** and a role-dependent back
  button, or a “Department not found” panel for a `404`.
- Hero with the department color accent, “Department overview” badge, name,
  description, and a back link (**All departments** for Admins,
  **Back to dashboard** for Leaders).
- For Admins: **Edit department** and **Delete department** buttons. For
  Leaders: a **Read-only view** badge instead.
- Stat tiles for calendar color (hex + swatch) and creation date.
- A **Members** card (`DepartmentMembersCard`) previewing the first 10
  members of the department (name, role, joined date; alphabetical, the
  members API order) with a “Showing 10 of N” count — loaded by a separate
  preview controller (`useDepartmentMembersController`, via the members
  feature's `listMembers` with `department_id` + `limit=10`) so its
  loading/error states stay inside the card. When there are more than 10,
  a **View all members** button goes to
  `/<club_id>/members?department_id=<id>`, which the members page applies
  as its initial department filter. An empty department shows
  “No members yet.”
- A note that department events will appear once that API is connected.

**Interactions:**

- **All departments** (Admin) navigates to `/<club_id>/departments`;
  **Back to dashboard** (Leader) navigates to `getHomePath(user)`.
- A Leader opening another department's URL is redirected to their own detail
  page.
- **Edit department** opens `DepartmentFormModal` in edit mode and updates the
  displayed department on success.
- **Delete department** opens the delete confirmation; on success the controller
  shows a toast and navigates back to the list.
- **View all members** (preview card footer, only when the department has
  more than 10 members) navigates to the department-filtered members page.
  The preview has no per-member actions (read-only summary).

### Create / edit modal

`components/DepartmentFormModal.tsx` renders a shared `Modal` with a form:

| Field            | Control                     | Validation                                        |
| ---------------- | --------------------------- | ------------------------------------------------- |
| `name`           | `Input`, required           | Non-blank, max 100 characters                     |
| `description`    | `<textarea>` inside `Field` | Optional; trimmed, empty becomes `null`           |
| `calendar_color` | `<input type="color">`      | `#RRGGBB`; normalized to uppercase before sending |

- The modal footer buttons use `form="department-form"` to submit the form.
- Client validation blocks invalid submissions before any request is sent.
- `400`, `409`, and `422` responses (for example duplicate department name) are
  shown inside the dialog via `formError`; other failures show an error toast.
- On create, the payload is `{ name, description, calendar_color }` to
  `POST /clubs/{club_id}/departments`. On edit, the same payload goes to
  `PATCH /clubs/{club_id}/departments/{department_id}`.

### Delete confirmation

Both pages use the shared `Modal` with a **Cancel** and a danger **Delete
department** button. The dialog explains that a department still used by
events, invites, or expenses cannot be deleted; if the backend returns `409`,
the exact backend message is surfaced in an error toast.

## Navigation

```text
sidebar "Departments" (Admin)  ──▶ /<club_id>/departments
                                        │ View department
                                        ▼
sidebar "Departments" (Leader) ──▶ /<club_id>/departments/<own_id> (read-only)
Leader opening the list URL ──────▶ /<club_id>/departments/<own_id> (redirect)
                                        │ All departments (Admin) / Back to dashboard (Leader)
                                        └──────────▶ /<club_id>/departments  or  getHomePath(user)
```

- Navigation uses `useNavigate()` from `app/router/useRouter` (SPA navigation).
- Both roles see a **Departments** sidebar entry at order 25: `nav.roles:
  ["admin"]` on the list route and `nav.roles: ["department_leader"]` on the
  detail route, whose `:department_id` is filled from the leader's account.
- Short aliases `/departments` and `/departments/:department_id` keep older
  links working; these controllers take the club id from `useAuth()` when the
  URL has no `:club_id`.

## Controller contracts

```ts
interface DepartmentsController {
  departments: Department[];
  query: string;
  loading: boolean;
  error: string;
  formOpen: boolean;
  editingDepartment: Department | null;
  isSubmitting: boolean;
  formError: string;
  deletingDepartment: Department | null;
  isDeleting: boolean;
  handleQueryChange: (value: string) => void;
  handleRetry: () => void;
  handleCreateDepartment: () => void;
  handleEditDepartment: (department: Department) => void;
  handleCloseForm: () => void;
  handleSubmitForm: (payload: DepartmentPayload) => void;
  handleDeleteDepartment: (department: Department) => void;
  handleCloseDelete: () => void;
  handleConfirmDelete: () => void;
  handleViewDepartment: (departmentId: string) => void;
}

interface DepartmentDetailController {
  departmentId: string | undefined;
  department: Department | null;
  loading: boolean;
  notFound: boolean;
  error: string;
  canManage: boolean;
  formOpen: boolean;
  isSubmitting: boolean;
  formError: string;
  deleteOpen: boolean;
  isDeleting: boolean;
  handleBackToDepartments: () => void;
  handleRetry: () => void;
  handleEditDepartment: () => void;
  handleCloseForm: () => void;
  handleSubmitForm: (payload: DepartmentPayload) => void;
  handleDeleteDepartment: () => void;
  handleCloseDelete: () => void;
  handleConfirmDelete: () => void;
}
```

## Data types

`types.ts` defines the UI shapes; `api.ts` defines the backend row and payload
shapes:

```ts
// types.ts
interface Department {
  id: string;
  name: string;
  description: string;
  color: string; // departments.calendar_color
  createdAt: string; // departments.created_at (ISO string)
}

interface DepartmentFormValues {
  name: string;
  description: string;
  calendar_color: string;
}

// api.ts
interface DepartmentRow {
  id: string;
  club_id: string;
  name: string;
  description: string | null;
  calendar_color: string;
  created_at: string;
}

interface DepartmentPayload {
  name: string;
  description: string | null;
  calendar_color: string;
}
```

`DepartmentEvent` remains in `types.ts` for `DepartmentEventRow.tsx`, which
is not rendered until the events API is wired. The members preview reuses
the members feature's `Member` type (via its `api.ts`) instead of a
departments-local member shape.

## Styling and theme

- Layout/styling uses Tailwind utilities.
- Colors/radii/shadows use semantic tokens from
  `frontend/src/shared/ui/styles/tokens.css` (`bg-ui-*`, `text-ui-*`,
  `border-ui-*`, `rounded-ui-*`, `shadow-ui-*`), including `text-ui-danger` for
  destructive actions.
- Shared UI components: `Button`, `Input`, `Field`, `Modal`, `Table` (members preview), `useToast`.
- Department accent color is data-driven (`style={{ backgroundColor: ... }}`
  for accent strips/dots/swatches only); it is not a UI theme token.
- Page roots do not add outer gutters: `AppLayout.app-content` owns page
  padding. Feature components only add internal padding.

## Accessibility

- Every form control has a visible label via `Input` or `Field`; hints and
  errors are wired with `aria-describedby` and `aria-invalid` through
  `getFieldIds`.
- Dialogs use the native `<dialog>` in `Modal`, giving keyboard focus trapping
  and Esc-to-close; the close button has an `aria-label`.
- Loading and error states use `role="status"` and `role="alert"`; the result
  count is `aria-live="polite"`.
- Icon-only SVGs are `aria-hidden="true"`, and action buttons on cards have
  `aria-label`s that include the department name.
- `Button` sets `aria-busy` and disables clicks while a mutation is in flight.

## Current limitations

- Events on the detail screen are not connected yet; `DepartmentEventRow`
  remains in `components/` for later wiring. The members preview is
  connected (read-only, first 10, alphabetical) and links to the full
  members directory.
- The backend exposes department/leader names only for search; it does not
  return leader names or member counts, so the cards show the color and
  creation date instead.
- Token refresh is not implemented. An expired access token causes API `401`
  responses; the user must sign in again.
- Client-side role filtering hides the nav from Department Leaders, but full
  role-based route guarding is still a later task; the backend enforces admin
  access on list/mutations and own-department access on detail reads.
- There is no frontend test suite for this feature; verification is the build
  plus the manual checks below.

## Verifying the feature

Build and type-check:

```bash
cd frontend
npm run build
```

Backend checks:

```bash
cd backend
.venv/bin/python -m pytest -q backend_tests/test_departments.py
```

Manual checks (with backend and local Supabase running):

1. Sign in as an Admin and open `/<club_id>/departments`; confirm the sidebar
   item and real department cards load.
2. Type in the search box and confirm the request includes `?search=...` and
   matches department names and leader names.
3. Click **Create department**, submit invalid input, and confirm client-side
   validation blocks the request.
4. Create a department and confirm a `POST`, success toast, and the new card.
5. Create a second department with the same name and confirm the `409` message
   appears inside the modal.
6. Click **View department** on a card and confirm the club-scoped detail URL
   and real data load.
7. Edit the department from the detail page and from a card; confirm `PATCH`
   and the updated values.
8. Try to delete a department referenced by an event, invite, or expense and
   confirm the `409` message appears in an error toast.
9. Delete an unreferenced department and confirm `204`, a success toast, and
   navigation back to the list (or the card disappearing).
10. Open an unknown department id and confirm the “Department not found” panel.
11. Stop the backend and confirm the friendly error panel with **Try again**.
12. Sign in as a Department Leader and confirm the **Departments** sidebar entry
    is shown and opens `/<club_id>/departments/<own department_id>` with
    read-only content (no edit/delete buttons, no `403`). Open
    `/<club_id>/departments` directly and confirm it redirects to the same
    page, and that opening another department's id redirects back to your own.
13. On a department detail page, confirm the **Members** card shows the
    first 10 members (name/role/joined), “Showing 10 of N” when N > 10,
    and **View all members**, which lands on the members page already
    filtered to this department. Stop the backend and reload: the
    department error panel appears as before; with the backend up but
    members failing, only the card shows its inline error + **Try again**.
