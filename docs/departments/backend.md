# Departments — Backend

The backend implements **club-scoped department CRUD** with search by
department name or department leader name. Admins manage all departments of the
club; a Department Leader can read only their own department.

The design mirrors `backend/app/auth`: Pydantic schemas, a domain record model,
a typed service error, a Supabase repository, a service layer, and an HTTP
router. Authentication/permission dependencies live in `backend/app/auth`.

## Where the code lives

| Path                                        | Purpose                                                      |
| ------------------------------------------- | ------------------------------------------------------------ |
| `backend/app/departments/schemas.py`        | `DepartmentCreate`, `DepartmentUpdate`, `DepartmentResponse` |
| `backend/app/departments/models.py`         | Validated `DepartmentRecord` from the table                  |
| `backend/app/departments/errors.py`         | `DepartmentServiceError`                                     |
| `backend/app/departments/repository.py`     | `DepartmentRepository` Supabase queries and error mapping    |
| `backend/app/departments/service.py`        | `DepartmentService` business rules and response mapping      |
| `backend/app/routers/departments.py`        | HTTP endpoints (`/clubs/{club_id}/departments`)              |
| `backend/app/auth/utils.py`                 | `SupabaseBearer`, `get_current_user`, `get_auth_db`          |
| `backend/app/auth/permissions.py`           | `require_club_member`, `require_admin`, `require_department_access` |
| `backend/app/shared.py`                     | Shared service-role `get_db()`                               |
| `backend/app/main.py`                       | Mounts the departments router                                |
| `backend/backend_tests/test_departments.py` | Schemas, service rules, permissions, routes, OpenAPI         |

## Layers

```text
schemas -> DepartmentService -> DepartmentRepository -> Supabase
```

- `DepartmentService` owns not-found rules, empty-update rejection, and
  conversion from `DepartmentRecord` to `DepartmentResponse`. It never sees a
  raw Supabase response.
- `DepartmentRepository` owns the `departments` table queries, row validation,
  search queries against `accounts` and `roster_members`, and Postgres error
  mapping. No business rules live here.
- The router builds the service from `get_db()`, resolves `CurrentUser`, calls
  `require_admin` (or `require_department_access` on `GET /{department_id}`),
  and maps `DepartmentServiceError` to `HTTPException`.

There is no `backend/app/departments/deps.py`: auth context comes from
`app.auth.utils.get_current_user()` and role checks from
`app.auth.permissions` (`require_admin`, `require_department_access`).

## Authentication and authorization

Every department endpoint takes:

- `club_id: UUID` from the path;
- `Authorization: Bearer <session.access_token>` from `POST /auth/login`.

`get_current_user()` validates the token with `db.auth.get_user(token)`, loads
the matching `accounts` row for `(user_id, club_id)`, and resolves
`department_id` from `roster_members` to build a `CurrentUser`. The OpenAPI
scheme is declared as `SupabaseBearer` (`type: http`, `scheme: bearer`,
`bearerFormat: JWT`), so `/docs` shows the **Authorize** button. Swagger expects
the raw JWT from `session.access_token`, not the whole login JSON.

For create, list/search, update, and delete, `require_admin(club_id, user)`
checks membership in the club and `role == "admin"`; a Department Leader or a
member of another club gets `403`. For `GET /{department_id}`,
`require_department_access(club_id, department_id, user)` allows an Admin of the
club or a Department Leader whose `department_id` matches the requested id; any
other leader gets `403 "You can only view your own department"`.

| Status | When                                                           |
| ------ | -------------------------------------------------------------- |
| `401`  | Authorization header missing, invalid, or expired              |
| `403`  | Not an Admin of `club_id`, or Leader requesting a different department |
| `422`  | Invalid `club_id`/`department_id` UUID or body                 |

## Endpoints

Base path: `/clubs/{club_id}/departments`.

| Method   | Path               | Status | Purpose                             |
| -------- | ------------------ | ------ | ----------------------------------- |
| `POST`   | `""`               | `201`  | Create a department                 |
| `GET`    | `""`               | `200`  | List departments, optionally search |
| `GET`    | `/{department_id}` | `200`  | Load one department (Admin or its Leader) |
| `PATCH`  | `/{department_id}` | `200`  | Update supplied fields              |
| `DELETE` | `/{department_id}` | `204`  | Delete an unreferenced department   |

Every operation is documented and secured with `SupabaseBearer` in
`/openapi.json`.

### `POST /clubs/{club_id}/departments`

Request body (`DepartmentCreate`):

```json
{
  "name": "External Relations",
  "description": "Builds partnerships with guests and sponsors.",
  "calendar_color": "#5355D9"
}
```

- `name`: required, 1–100 characters after trimming; blank/whitespace-only is
  rejected.
- `description`: optional string or `null`.
- `calendar_color`: optional, defaults to `#3B82F6`; must match `#RRGGBB` and is
  normalized to uppercase.

Success (`201`) returns `DepartmentResponse`:

```json
{
  "id": "…",
  "club_id": "…",
  "name": "External Relations",
  "description": "Builds partnerships with guests and sponsors.",
  "calendar_color": "#5355D9",
  "created_at": "2026-12-22T10:00:00Z"
}
```

### `GET /clubs/{club_id}/departments`

Optional query parameter:

| Name     | Type             | Notes                                                    |
| -------- | ---------------- | -------------------------------------------------------- |
| `search` | `string \| null` | 1–150 characters; matches department name or leader name |

- No `search`: all departments in the club, ordered by `name`.
- With `search`: departments whose `departments.name` matches
  `ILIKE %query%`, unioned with departments whose leader's
  `roster_members.full_name` matches `ILIKE %query%`. Leaders are resolved via
  `accounts.role = 'department_leader'` in the same club; results are deduped
  and ordered by `name`.
- A blank/whitespace term (if passed directly to the repository/service) falls
  back to the full `list(club_id)`.

### `GET /clubs/{club_id}/departments/{department_id}`

Returns one `DepartmentResponse` scoped to `club_id`, or `404` when it does not
exist in that club. An Admin can load any department in their club; a Department
Leader can load only their own (`CurrentUser.department_id`) and gets `403`
for another id.

### `PATCH /clubs/{club_id}/departments/{department_id}`

Body (`DepartmentUpdate`): any subset of `name`, `description`,
`calendar_color`. Omitted fields stay unchanged; an explicit `null`
`description` clears it. `name` and `calendar_color` cannot be explicitly
`null`.

```json
{
  "name": "External Partnerships",
  "calendar_color": "#2E9B6F"
}
```

An empty body (`{}`) is rejected with `400 "No department fields were supplied"`.
A missing department returns `404`.

### `DELETE /clubs/{club_id}/departments/{department_id}`

Returns `204` on success. Deletion is **not cascading**: foreign keys from
events, invites, and expenses use `ON DELETE RESTRICT`, so the repository maps
Postgres `23503` to:

```json
{ "detail": "Department is still used by events, invites, or expenses" }
```

with status `409`. A missing department returns `404`.

## Errors

`DepartmentRepository` maps Postgres errors to `DepartmentServiceError`, and
the router turns it into `HTTPException(status_code, detail)`:

| Status | Detail                                                     | Cause                                                        |
| ------ | ---------------------------------------------------------- | ------------------------------------------------------------ |
| `400`  | `No department fields were supplied`                       | Empty `PATCH` body                                           |
| `404`  | `Department not found`                                     | `GET`/`PATCH`/`DELETE` for an unknown id in the club         |
| `409`  | `A department with this name already exists`               | Postgres `23505` unique violation on insert/update           |
| `409`  | `Department is still used by events, invites, or expenses` | Postgres `23503` foreign key restriction on delete           |
| `422`  | FastAPI validation detail                                  | Invalid UUID, blank name, bad hex color, bad `search` length |
| `500`  | Operation-specific message                                 | Supabase failure or malformed row data                       |

## Database

The feature uses the `departments` table from
`supabase/migrations/002_create_clubs_and_departements.sql`:

| Column           | Type           | Notes                               |
| ---------------- | -------------- | ----------------------------------- |
| `id`             | `UUID`         | Primary key                         |
| `club_id`        | `UUID`         | FK to `clubs` (`ON DELETE CASCADE`) |
| `name`           | `VARCHAR(100)` | Unique per club                     |
| `description`    | `TEXT`         | Nullable                            |
| `calendar_color` | `CHAR(7)`      | Default `#3B82F6`                   |
| `created_at`     | `TIMESTAMPTZ`  | Default `NOW()`                     |

Search additionally reads `accounts` (`role`, `id`) and `roster_members`
(`account_id`, `department_id`, `full_name`).

## Running the tests

The department tests need no live database:

```bash
cd backend
.venv/bin/python -m pytest -q backend_tests/test_departments.py
```

Lint check:

```bash
cd backend
.venv/bin/ruff check app/departments app/auth/utils.py app/auth/permissions.py app/routers/departments.py
```

For the whole suite, note that `backend_tests/test_auth_live.py` requires a
running local Supabase instance; when it is unreachable, run:

```bash
cd backend
.venv/bin/python -m pytest -q backend_tests -k 'not live'
```
