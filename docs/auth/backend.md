# Authentication — Backend

The backend currently implements **registration only**: creating a new club and
its first Admin account. Login, password reset, and invitations are not part of
this scope yet.

## Where the code lives

| Path                                 | Purpose                                       |
| ------------------------------------ | --------------------------------------------- |
| `backend/app/auth/schemas.py`        | Request/response models and password rules    |
| `backend/app/auth/models.py`         | Domain model `CreatedClub`                    |
| `backend/app/auth/errors.py`         | `AuthServiceError`                            |
| `backend/app/auth/registration.py`   | `RegistrationService` business logic          |
| `backend/app/auth/repository.py`     | `RegistrationRepository` — all Supabase calls |
| `backend/app/routers/auth.py`        | HTTP endpoint (`/auth`)                       |
| `backend/app/main.py`                | Mounts the auth router                        |
| `backend/backend_tests/test_auth.py` | Registration tests                            |

## Layers

```
schemas -> RegistrationService -> RegistrationRepository -> Supabase
```

- `RegistrationService` only orchestrates the registration steps.
- `RegistrationRepository` hides the Supabase Auth admin API, the RPC call,
  raw response data, and Supabase error mapping.
- The router builds the repository and service; no Supabase code leaks into the
  business layer.

## Endpoint

### `POST /auth/register`

Public endpoint: no token is required. It creates the club and the first Admin.

Request body:

```json
{
  "club_name": "Atlas University Club",
  "club_description": "Student activities club.",
  "position": "president",
  "full_name": "Ines Berrada",
  "email": "ines@university.edu",
  "password": "StrongPass1!"
}
```

- `position` is one of `president`, `vice_president`, `general_secretary`.
- `club_description` is optional.
- The password must have at least 8 characters, one uppercase letter, one
  number, and one symbol.

Success is `201 Created`:

```json
{
  "user_id": "…",
  "club_id": "…",
  "account_id": "…",
  "roster_member_id": "…",
  "role": "admin",
  "position": "president",
  "email": "ines@university.edu",
  "full_name": "Ines Berrada"
}
```

## How registration works

`RegistrationService.register()` does two things through the repository:

1. `create_auth_user(...)` creates the credential in Supabase Auth.
2. `create_club_admin(...)` calls the database function
   `register_club_admin(...)`, which inserts the club, the `users` profile, the
   `accounts` row, and the linked `roster_members` row in one transaction.

If step 2 fails, the service calls `delete_auth_user(...)`, so a failed
registration does not leave an orphan login.

## Errors

| Status | When                                                              |
| ------ | ----------------------------------------------------------------- |
| `409`  | The email already belongs to an account                           |
| `400`  | Supabase Auth rejected the new credential                         |
| `422`  | Request body is invalid (email, password, position, empty fields) |
| `500`  | The club/account database step failed (auth user is rolled back)  |

## Running the tests

From `backend/`:

```bash
python -m pytest -q
```

The auth tests use a fake repository for the service and a fake Supabase client
for the repository, so no real project or network connection is needed. They
cover success, duplicate email, rollback, request validation, raw response
mapping, and the mounted `/auth/register` route.
