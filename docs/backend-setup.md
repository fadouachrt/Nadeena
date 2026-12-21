# Backend, database, and staging setup

## Local environment

Install Python 3.12 or newer and the Supabase CLI. Copy `.env.example` as a
reference for the backend environment, then set `SUPABASE_URL`,
`SUPABASE_SERVICE_KEY`, and `CORS_ORIGINS` in the process environment. The
service key is server-only; never put it in a `VITE_` variable or commit it.

Install backend dependencies and run the API from `backend/`:

```powershell
python -m pip install -r requirements-dev.txt
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

In another terminal, run the frontend from `frontend/`:

```powershell
npm ci
npm run dev
```

Set `VITE_API_URL` in `frontend/.env.local` when the API is not at
`http://127.0.0.1:8000`. `CORS_ORIGINS` is a comma-separated allow-list of
browser origins; the default is the Vite development origin.

## Initialize a clean local database

### How to install supabase (steps from Yasser):

- I did from the project root the following command `npm --prefix frontend install --save-dev supabase`, this whould install the supabase as a developpement dependecy in this project and keep the device clean from forgotten files that you may not need(Be careful it may cost you **3GB internet**). You may the find the dependecy already exists
- now, everything is ready. run `./frontend/node_modules/.bin/supabase start`. It shall work

_END OF SECTION How to install supabase_

The Supabase CLI reads the ordered SQL files in `supabase/migrations/` and
loads `supabase/seed.sql` after them. Start the local Supabase services and
replay everything into an empty local database with:

```powershell
supabase start
supabase db reset
```

`supabase db reset` drops and recreates the local database, so do not use it
against a database containing data you need to keep. For a linked staging
project, review pending migrations before applying them with `supabase db push`.

## Tests and checks

From the repository root:

```powershell
python -m pip install -r backend/requirements-dev.txt
ruff check backend
```

Run backend tests from `backend/`:

```powershell
Set-Location backend
python -m pytest -q
```

Auth integration tests need a running local Supabase instance. Start it, reset
the database, and export the local values from `supabase status -o env`:

```powershell
supabase start
supabase db reset
$env:SUPABASE_URL = "http://127.0.0.1:54321"
$env:SUPABASE_SERVICE_KEY = "<SERVICE_ROLE_KEY>"
$env:SUPABASE_ANON_KEY = "<ANON_KEY>"
Set-Location backend
python -m pytest -q
```

The live auth tests create and then delete temporary clubs and auth users. They
skip automatically unless `SUPABASE_URL` points at localhost, so the CI backend
job and normal `pytest` runs do not need Supabase.

The GitHub Actions workflow also applies every migration and seed to a fresh
PostgreSQL 16 service and checks the expected seeded finance summary.

## Staging

Deploy the FastAPI application with `uvicorn app.main:app --host 0.0.0.0
--port $PORT`, and serve the frontend's `dist/` output with SPA fallback to
`index.html`. Configure the following values in the hosting providers' secret
and environment-variable settings:

- Backend: `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `CORS_ORIGINS`, and `PORT`.
- Frontend build: `VITE_API_URL` set to the public backend URL.

The service key must only be available to the backend. A real staging URL still
requires the team to select a hosting provider, provision a Supabase staging
project, configure provider secrets, and validate the deployed app.

The browser end-to-end finance flow also depends on P1-02 real login (the
current frontend token provider is a stub) and P3-06 dashboard integration.

## GitHub repository settings

The CI workflow creates `backend`, `migrations`, and `frontend` check results
for pull requests. A repository admin still needs to grant team access, add
the P1-P4 labels, and protect `main` by requiring a pull request, one approval,
and those checks. These settings cannot be established by repository files
alone.

## Finance summary definitions

`GET /clubs/{club_id}/finances/summary` returns:

- `allocated_funding`: sum of club funding allocations (Admin only; `null` for
  Department Leaders because allocations are club-wide).
- `event_budget`: requested budgets for approved, in-progress, and finished
  events. Suggested, rejected, and cancelled events are excluded.
- `income`: recorded income, scoped to the Leader's department or the whole
  club for an Admin.
- `spent`: recorded expenses with the same scope.
- `profit`: recorded income minus recorded expenses.

The current demo seed should yield club totals of 36,000 allocated funding,
7,500 event budget, 35,750 income, 2,290 spent, and 33,460 profit. The Media
department should yield 1,800 event budget, 1,250 income, 950 spent, and 300
profit.

## Finance API permissions

- `POST /clubs/{club_id}/finances/expenses`: Admins may record expenses for a
  club department; Leaders may record them only for their own department.
- `GET /clubs/{club_id}/finances/expenses`: Admins can view all expenses or
  filter by department; Leaders are restricted to their own department.
- `POST /clubs/{club_id}/finances/incomes`: Admin-only; event-linked income
  inherits the event's department when one exists.
- `GET /clubs/{club_id}/finances/incomes`: Admins can view all income or filter
  by department; Leaders see only their own department's income.
- `GET /clubs/{club_id}/finances/summary`: Admin-wide or Leader department
  summary, as described above.
