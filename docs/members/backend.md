# Members — Backend

The backend implements the **club-scoped members directory** as read-only
endpoints: an Admin lists every member of the club, while a Department
Leader only ever sees the members of their own department. The server does
the slicing (`limit`/`offset`) and reports the matching total, so the
frontend can render pagination directly.

This is one step at a time: there are no mutations (create/update/delete/
invite) and no summary/statistics endpoint yet — invitations and the
frontend's other tabs are separate later tasks (see
[Current limitations](#current-limitations)).

The design mirrors `backend/app/departments`: Pydantic schemas, a domain
record model, a typed service error, a Supabase repository, a service layer,
and an HTTP router. Authentication/permission dependencies live in
`backend/app/auth`.

## Where the code lives

| Path                                        | Purpose                                                      |
| ------------------------------------------- | ------------------------------------------------------------ |
| `backend/app/members/schemas.py`            | `MemberResponse`, `MemberListResponse`                       |
| `backend/app/members/models.py`             | Validated `MemberRecord` (enriched roster row)               |
| `backend/app/members/errors.py`             | `MemberServiceError`                                         |
| `backend/app/members/repository.py`         | `MemberRepository` Supabase queries and error mapping        |
| `backend/app/members/service.py`            | `MemberService` visibility/slicing rules and response mapping |
| `backend/app/routers/members.py`            | HTTP endpoints (`/clubs/{club_id}/members`)                  |
| `backend/app/auth/utils.py`                 | `SupabaseBearer`, `get_current_user`, `get_auth_db`          |
| `backend/app/auth/permissions.py`           | `require_club_member`                                        |
| `backend/app/shared.py`                     | Shared service-role `get_db()`                               |
| `backend/app/main.py`                       | Mounts the members router                                    |
| `backend/backend_tests/test_members.py`     | Schemas, service scoping/slicing, router, permissions, OpenAPI |

## Layers

```text
schemas -> MemberService -> MemberRepository -> Supabase
```

- `MemberService` owns the visibility rules (Admin sees the club, a
  Department Leader only their department), the leader-without-department
  rule, and conversion from `MemberRecord` to `MemberResponse`. It never
  sees a raw Supabase response.
- `MemberRepository` owns the `roster_members` queries (club scope,
  department/search/role filters, count + `range` slicing, ordering by
  `full_name`), batch enrichment of department names and account
  role/position, row validation, and Postgres error mapping. No business
  rules live here.
- The router builds the service from `get_db()`, resolves `CurrentUser`,
  calls `require_club_member`, and maps `MemberServiceError` to
  `HTTPException`.

There is no `backend/app/members/deps.py`: auth context comes from
`app.auth.utils.get_current_user()` and the club check from
`app.auth.permissions.require_club_member`. The leader scoping itself is a
service rule, not a permission helper, because the list endpoint must
*silently restrict* results instead of rejecting the request.

## Authentication and authorization

Every members endpoint takes:

- `club_id: UUID` from the path;
- `Authorization: Bearer <session.access_token>` from `POST /auth/login`.

`get_current_user()` validates the token with `db.auth.get_user(token)`,
loads the matching `accounts` row for `(user_id, club_id)`, and resolves
`department_id` from `roster_members` to build a `CurrentUser`. The OpenAPI
scheme is declared as `SupabaseBearer` (`type: http`, `scheme: bearer`,
`bearerFormat: JWT`), so `/docs` shows the **Authorize** button. Swagger
expects the raw JWT from `session.access_token`, not the whole login JSON.

Both endpoints call `require_club_member(club_id, user)`, which checks that
the account belongs to the club in the URL. Visibility is then applied by
the service:

| Caller                              | List / summary counts                    | `GET /{member_id}`                                  |
| ----------------------------------- | ------------------------------------------ | --------------------------------------------------- |
| Admin of the club                   | Every member of the club; optional `department_id` filter applies | Any member of the club |
| Department Leader                   | Only members whose `department_id` is their own — a requested `department_id` for another department is overridden, never widens the scope | Own department's members only; anyone else is `404` |
| Department Leader with no department | Empty list (`total: 0`)                   | `404` for every id                                  |

| Status | When                                                           |
| ------ | -------------------------------------------------------------- |
| `401`  | Authorization header missing, invalid, or expired              |
| `403`  | Account is not a member of `club_id`                           |
| `404`  | Member does not exist in the club, or is outside the Leader's department |
| `422`  | Invalid `club_id`/`member_id` UUID, `role`, `limit`, or `offset` |

## Endpoints

Base path: `/clubs/{club_id}/members`.

| Method | Path              | Status | Purpose                                          |
| ------ | ----------------- | ------ | ------------------------------------------------ |
| `GET`  | `""`              | `200`  | List visible members, sliced by `limit`/`offset` |
| `GET`  | `/{member_id}`    | `200`  | Load one visible member                          |

Every operation is documented and secured with `SupabaseBearer` in
`/openapi.json`.

### `GET /clubs/{club_id}/members`

Optional query parameters (combinable):

| Name            | Type             | Notes                                                                 |
| --------------- | ---------------- | --------------------------------------------------------------------- |
| `search`        | `string \| null` | 1–150 characters; matches `full_name` **or** `email` (`ILIKE %term%`) |
| `department_id` | `UUID \| null`   | Restrict to one department (Admins; Leaders are always force-scoped to their own) |
| `role`          | `string \| null` | Effective role: `admin`, `department_leader`, or `member`           |
| `limit`         | `int`            | Page size, 1–100, default `20`                                      |
| `offset`        | `int`            | Rows to skip, ≥ 0, default `0`                                      |

- Ordering is by `full_name`, so offset slicing is stable across pages.
- The repository runs the same filters as a `count="exact"` query for
  `total` and a `.range(offset, offset + limit - 1)` query for the page.
- An `offset` beyond the last row returns `items: []` with the real `total`.
- A blank/whitespace `search` (if passed directly to the service/repository)
  falls back to no search filter.
- `role=member` keeps roster members **without** a linked account;
  `role=admin`/`department_leader` keeps members whose linked account has
  that role (resolved from `accounts` in the same club).

Success (`200`) returns `MemberListResponse`:

```json
{
  "items": [
    {
      "id": "…",
      "club_id": "…",
      "department_id": "…",
      "department_name": "Engineering",
      "account_id": null,
      "full_name": "Alex Morgan",
      "email": "alex.morgan@alder.edu",
      "role": "member",
      "position": null,
      "joined_at": "2026-09-04"
    }
  ],
  "total": 128,
  "limit": 20,
  "offset": 0
}
```

`role` is the effective role (the linked account's role, or `"member"` when
there is no account) and `position` is the linked account's `club_position`
or `null` — the same derivation as the `member_roles` view. There is no
`status` field: the database has no status column, and all roster rows are
current members.

### `GET /clubs/{club_id}/members/{member_id}`

Returns one `MemberResponse` (same shape as an `items` entry), scoped to
`club_id` and to the caller's visibility, or `404` when the member does not
exist in that scope. A Department Leader requesting a member of another
department gets the same `404` as for a missing id, so the response does
not reveal that the member exists.

## Errors

`MemberRepository` maps Supabase failures to `MemberServiceError`, and the
router turns it into `HTTPException(status_code, detail)`:

| Status | Detail                  | Cause                                                        |
| ------ | ----------------------- | ------------------------------------------------------------ |
| `404`  | `Member not found`      | `GET` for an unknown id, another club's member, or a member outside the Leader's department |
| `422`  | FastAPI validation detail | Invalid UUID, unknown `role`, `limit` outside 1–100, negative `offset`, bad `search` length |
| `500`  | Operation-specific message | Supabase failure or malformed row data (`Could not list members` / `Could not load the member`) |

## Database

The feature reads `roster_members` from
`supabase/migrations/003_create_users_accounts_and_roster.sql`, enriched
from `accounts` and `departments`:

| Table            | Columns used                                                        | Notes |
| ---------------- | ------------------------------------------------------------------- | ----- |
| `roster_members` | `id`, `club_id`, `department_id`, `account_id`, `full_name`, `email`, `joined_at` | The member rows. `department_id`/`account_id`/`email` may be `null` |
| `accounts`       | `id`, `club_id`, `role`, `position`                                | Only managers have accounts; supplies the effective role/position |
| `departments`    | `id`, `name`                                                       | Supplies `department_name` |

`joined_at` is a `DATE` returned as-is (ISO `YYYY-MM-DD`); display
formatting is the frontend's job. No migration is needed for this feature,
and `club_invites` is intentionally not read yet (invitations are a
separate task).

## Current limitations

- **Read-only**: no create/update/delete, no invite flow, no role or
  department assignment, no archiving (there is no status column). Manager
  roster integrity triggers in migration 003 apply to future write work.
- **No summary endpoint**: the frontend shows only a **Total members** card,
  fed by an unfiltered (visibility-scoped) `limit=1` list request whose
  `total` is the scoped member count. "New this month" needs a later summary
  task; invitations pending additionally depends on the `club_invites` task.
- **Join requests** have no table yet and are not represented at all (the
  frontend tab was removed; there is also no archived concept — no status
  column exists).
- Search uses an unescaped `ILIKE %term%` (same as departments): `%`/`_`
  in the term act as wildcards. Commas/parentheses are stripped because
  they would break the `or_` filter syntax.
- Pagination is offset-based; under concurrent inserts/deletes a row could
  repeat or be skipped between pages. Acceptable for a club directory; a
  cursor scheme could replace it later without changing the envelope's
  `items`/`total`.
- Client-side role checks are not a security boundary: every rule above is
  enforced here on the server from the token-derived `CurrentUser`, and
  the service-role client bypasses Row Level Security, so routers must
  never skip `require_club_member` or the service scoping.

## Running the tests

The member tests need no live database:

```bash
cd backend
.venv/bin/python -m pytest -q backend_tests/test_members.py
```

Lint check:

```bash
cd backend
.venv/bin/ruff check app/members app/routers/members.py backend_tests/test_members.py
```

For the whole suite, note that `backend_tests/test_auth_live.py` requires a
running local Supabase instance; when it is unreachable, run:

```bash
cd backend
.venv/bin/python -m pytest -q backend_tests -k 'not live'
```
