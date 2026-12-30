# Authentication — Backend

The backend implements **registration, login, password recovery, and club
invites**. Registration creates a new club and its first Admin account. Login
signs an existing manager in and returns their club account plus Supabase
tokens. Password recovery emails a Supabase reset link and applies the new
password after the recovery token is validated. A club Admin can create a
single-use invite link; the invitee follows it to preview the club, then
redeems it by creating a new account or re-entering the password of an
existing auth account, which joins them to the club in the role the invite
was created for.

## Where the code lives

| Path                                      | Purpose                                              |
| ----------------------------------------- | ---------------------------------------------------- |
| `backend/app/auth/schemas.py`             | Request/response models and password rules           |
| `backend/app/auth/models.py`              | Domain models (`CreatedClub`, `LoginResult`, invite results) |
| `backend/app/auth/errors.py`              | `AuthServiceError`                                   |
| `backend/app/auth/service.py`             | `AuthService` business methods                       |
| `backend/app/auth/repository.py`          | `AuthRepository` Supabase calls                      |
| `backend/app/routers/auth.py`             | HTTP endpoints (`/auth`, incl. invite preview/redeem) |
| `backend/app/routers/invites.py`          | Invite creation (`/clubs/{club_id}/invites`, Admin only) |
| `backend/app/main.py`                     | Mounts the auth router                               |
| `backend/backend_tests/test_auth.py`      | Simple tests that need no database                   |
| `backend/backend_tests/test_auth_live.py` | Real local Supabase registration, login, reset tests |

## Layers

```
schemas -> AuthService -> AuthRepository -> Supabase
```

- `AuthService` only orchestrates business steps.
- `AuthRepository` hides Supabase Auth calls, table/RPC calls, raw response
  data, and Supabase error mapping.
- The router builds the repository and service; no Supabase code leaks into the
  business layer.

### Two Supabase clients

`get_db()` returns the shared service-role client used for table operations,
token validation, and the admin password update.

`get_auth_db()` returns a **separate** client used for actions that start from
the public auth API, such as password reset emails. This keeps any auth-client
session state away from the shared service-role client.

`get_auth_db()` uses `SUPABASE_ANON_KEY` when configured and falls back to
`SUPABASE_SERVICE_KEY` for compatibility. It is created with
`flow_type="implicit"`. The Supabase SDK defaults to PKCE, which would make the
recovery email redirect with a `?code=` that can only be exchanged using a
verifier stored in the backend process. Implicit flow instead redirects with
`#access_token=...`, which matches `POST /auth/reset-password` and works in the
browser.

### Password reset redirect

`FRONTEND_URL` (default `http://localhost:5173`) is used to build the Supabase
`redirect_to` value: `${FRONTEND_URL}/reset-password`. Supabase must allow that
URL in the project's auth redirect settings.

## Endpoints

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

### `POST /auth/login`

Public endpoint: no token is required. It validates the email and password with
Supabase Auth, then loads the user's single club account.

Request body:

```json
{
  "email": "ines@university.edu",
  "password": "StrongPass1!"
}
```

Success is `200 OK`:

```json
{
  "user_id": "…",
  "account_id": "…",
  "club_id": "…",
  "role": "admin",
  "position": "president",
  "department_id": null,
  "full_name": "Ines Berrada",
  "email": "ines@university.edu",
  "session": {
    "access_token": "…",
    "refresh_token": "…",
    "token_type": "bearer",
    "expires_in": 3600,
    "expires_at": 1780000000
  }
}
```

Login currently assumes one club account per user:

- exactly one account: login succeeds;
- no account: `403`;
- more than one account: `409` until club selection is supported.

### `POST /clubs/{club_id}/invites`

Admin-only endpoint: the caller must be an Admin of the club in the URL
(their bearer token resolves it). It creates a single-use invite for an
existing club and returns the one-time shareable link. Listing pending
invites and revoking them are the two endpoints below.

Request body:

```json
{
  "target_role": "admin",
  "target_position": "general_secretary",
  "expires_in_hours": 168
}
```

- `target_role` is `admin` or `department_leader`; the position must match
  the role, and `department_id` is required for department-leader targets
  and forbidden for admin targets (matching the `club_invites` table check).
- `expires_in_hours` defaults to `168` (7 days) and is capped at `720`
  (30 days).
- The link token is stored only as its SHA-256 hash; the raw token appears
  once, inside `invite_url`. `invite_code` is a short reference value, not
  a redeem credential.

Success is `201 Created`:

```json
{
  "invite_id": "…",
  "club_id": "…",
  "invite_url": "http://localhost:5173/join?token=…",
  "invite_code": "ABC234XYZ789",
  "target_role": "admin",
  "target_position": "general_secretary",
  "department_id": null,
  "expires_at": "2026-09-01T12:00:00Z"
}
```

### `GET /clubs/{club_id}/invites`

Admin-only endpoint (same caller rule as create). Lists the club's
**pending** invites — not yet redeemed and not expired — newest first, at
most 100. The shareable link cannot be re-shown (only its hash is stored);
each item is identified by its `invite_code`.

Success is `200 OK`:

```json
[
  {
    "invite_id": "…",
    "invite_code": "ABC234XYZ789",
    "target_role": "department_leader",
    "target_position": "co_manager",
    "department_id": "…",
    "department_name": "Media",
    "created_by_account_id": "…",
    "created_by_name": "Ines Berrada",
    "created_at": "2026-08-25T12:00:00Z",
    "expires_at": "2026-09-01T12:00:00Z"
  }
]
```

### `DELETE /clubs/{club_id}/invites/{invite_id}`

Admin-only endpoint (same caller rule as create). Revokes a pending invite
by expiring it immediately; its link then reads as expired and redeeming it
fails with `410`. Revoking an invite that is already used or expired fails
with `409`; an invite id outside this club fails with `404`.

Success is `204 No Content`.

### `GET /auth/invites/preview/{invite_token}`

Public endpoint: no token is required. It describes the invite for the
join landing page without consuming it. Expired and used invites still
return `200` with their derived `status` (`active`, `used`, or `expired`);
an unknown token returns `404`.

Success is `200 OK`:

```json
{
  "club_name": "Atlas University Club",
  "target_role": "department_leader",
  "target_position": "co_manager",
  "department_name": "Media",
  "expires_at": "2026-09-01T12:00:00Z",
  "status": "active"
}
```

### `POST /auth/invites/redeem`

Public endpoint: no token header is required. The invite token in the body
identifies the club and the target role; the email/password either create
a new auth account or prove ownership of an existing one. The role,
position, and department always come from the invite row — they are not
redeem request fields. A user may belong to only one club, so redeeming
while already in a club fails with `409` and does not consume the invite.

Request body:

```json
{
  "invite_token": "…",
  "full_name": "Omar Haddad",
  "email": "omar@university.edu",
  "password": "StrongPass1!"
}
```

Success is `201 Created` (no session tokens, like registration — the
invitee logs in normally afterwards):

```json
{
  "user_id": "…",
  "club_id": "…",
  "account_id": "…",
  "roster_member_id": "…",
  "role": "department_leader",
  "position": "co_manager",
  "email": "omar@university.edu",
  "full_name": "Omar Haddad"
}
```

### `POST /auth/forgot-password`

Public endpoint: no token is required. It asks Supabase Auth to email a recovery
link. The response is always generic, so callers cannot discover which emails are
registered.

Request body:

```json
{
  "email": "ines@university.edu"
}
```

Success is `200 OK`:

```json
{
  "message": "If an account exists for this email, a reset link has been sent."
}
```

### `POST /auth/reset-password`

Public endpoint: no token header is required. The body carries the access token
from the Supabase recovery link and the new password.

Request body:

```json
{
  "access_token": "eyJhbGciOi…",
  "password": "NewStrongPass1!"
}
```

The password follows the same rules as registration: at least 8 characters, one
uppercase letter, one number, and one symbol.

Success is `200 OK`:

```json
{
  "message": "Password updated."
}
```

## How registration works

`AuthService.register()` does two things through the registration repository:

1. `create_auth_user(...)` creates the credential in Supabase Auth.
2. `create_club_admin(...)` calls the database function
   `register_club_admin(...)`, which inserts the club, the `users` profile, the
   `accounts` row, and the linked `roster_members` row in one transaction.

If step 2 fails, the service calls `delete_auth_user(...)`, so a failed
registration does not leave an orphan login.

## How login works

`AuthService.login()` calls `LoginRepository.authenticate(...)`, which:

1. signs in with Supabase Auth on the isolated auth client;
2. loads the matching `accounts` row;
3. loads `users.full_name`;
4. loads `roster_members.department_id` for that account;
5. returns a typed `LoginResult`.

## How invites work

`AuthService.create_invite()` generates a high-entropy token, stores only
its SHA-256 hash in `club_invites.invite_token` (with a short non-secret
`invite_code`), and returns `${FRONTEND_URL}/join?token=<raw>` once. The
admin shares that link out of band. Because only the token hash is stored,
the link cannot be shown again afterwards: `list_pending_invites()` returns
pending invites (unused and unexpired, newest first) by their `invite_code`
reference, and `revoke_invite()` stops a pending link by expiring it
immediately (the update re-checks the pending predicate, so it races safely
with a redeem). A lost link whose invite is still pending can be revoked
from the list; otherwise a new invite replaces it.

`AuthService.preview_invite()` hashes the incoming token, loads the invite
with its club and department names, and derives `active`/`used`/`expired`
from `used_at`/`expires_at`. Previewing never consumes the invite.

`AuthService.redeem_invite()` runs in three steps:

1. Re-validate the invite (unknown → `404`, expired/used → `410`) before
   creating anything.
2. `create_or_authenticate_user(...)` tries to create the Supabase Auth
   user; only the "email already exists" outcome falls back to a password
   sign-in on the isolated auth client, so a wrong password (`401`) never
   attaches an existing identity to the invite.
3. The `redeem_club_invite(...)` database function (migration `011`) runs
   one transaction: it locks the invite row and re-checks it, rejects users
   who already have a club account (`409`, one club per user), creates the
   `users` profile if absent, inserts the `accounts` and linked
   `roster_members` rows from the invite's own role/position/department,
   and marks the invite used. If this step fails, a just-created auth user
   is deleted again, mirroring registration; an existing user is untouched
   and the invite stays active.

## How password recovery works

`AuthService.forgot_password()` calls
`AuthRepository.send_password_reset_email(...)`, which invokes Supabase Auth with
`redirect_to = ${FRONTEND_URL}/reset-password`. Supabase sends the email and, when
the user opens the link, redirects to the frontend with the access token in the
URL fragment, for example
`http://localhost:5173/reset-password#access_token=...&type=recovery`. The
frontend reset screen reads that token, clears it from the address bar, and puts
it in the `access_token` field of the reset request body.

`AuthService.reset_password()` then calls
`AuthRepository.reset_password(access_token, password)`, which:

1. validates the access token with `db.auth.get_user(access_token)`;
2. updates the password with `db.auth.admin.update_user_by_id(user.id, ...)`.

The token is short-lived and only proves ownership of the email address; no
custom reset token is stored by the backend.

## Errors

Registration:

| Status | When                                                              |
| ------ | ----------------------------------------------------------------- |
| `409`  | The email already belongs to an account                           |
| `400`  | Supabase Auth rejected the new credential                         |
| `422`  | Request body is invalid (email, password, position, empty fields) |
| `500`  | The club/account database step failed (auth user is rolled back)  |

Login:

| Status | When                                              |
| ------ | ------------------------------------------------- |
| `401`  | Email/password are invalid                        |
| `403`  | The email is not confirmed or has no club account |
| `409`  | The user belongs to more than one club account    |
| `422`  | Request body is invalid (email or empty password) |
| `500`  | The account/profile database lookup failed        |

Invites:

| Status | When                                                              |
| ------ | ----------------------------------------------------------------- |
| `201`  | Invite created, or redeemed and the invitee joined the club       |
| `400`  | Supabase Auth rejected a new credential at redeem                   |
| `401`  | The email belongs to an existing account but the password is wrong  |
| `403`  | Invite creation by a non-admin, or by a non-member                  |
| `404`  | The invite token matches no invite (preview or redeem), or the invite id is not in this club (revoke) |
| `409`  | The redeeming user already belongs to a club, or the invite being revoked is no longer pending |
| `410`  | The invite has expired or was already used (redeem only)            |
| `422`  | Invalid role/position/department/expiry combo, department outside the club, or weak redeem password |
| `500`  | The invite insert, lookup, or redeem transaction failed             |

Password recovery:

| Status | When                                                     |
| ------ | -------------------------------------------------------- |
| `400`  | The reset access token is invalid or has expired         |
| `422`  | Invalid email or weak new password                       |
| `429`  | Supabase Auth rate-limited the reset request             |
| `500`  | Supabase could not send the email or update the password |

## Running the tests

Simple tests need no database or environment variables:

```bash
cd backend
python -m pytest -q backend_tests/test_auth.py
```

Real local Supabase tests are skipped unless `SUPABASE_URL` points at localhost.

```bash
supabase start
supabase db reset
supabase status -o env
```

Copy the `API_URL`, `SERVICE_ROLE_KEY`, and `ANON_KEY` values into the backend
environment:

```bash
export SUPABASE_URL=http://127.0.0.1:54321
export SUPABASE_SERVICE_KEY="<SERVICE_ROLE_KEY>"
export SUPABASE_ANON_KEY="<ANON_KEY>"
cd backend
python -m pytest -q
```

The live tests create a real admin through `AuthService.register()`, log in
through the HTTP endpoint with `AuthService`/`AuthRepository`, verify invalid
credentials and users without club accounts, reset a password with a real access
token, verify invalid reset tokens, exercise invite preview/redeem for new and
existing users (including wrong-password, expired, used, and already-in-a-club
cases), list pending invites and revoke one, and a department-leader invite, and then delete the test club and auth
users. They never run against a non-local Supabase URL.
