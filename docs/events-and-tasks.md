# Events and Task Management (P2)

## Overview
Person 2 owns the club event lifecycle (`suggested` → `approved` / `rejected` → `in_progress` → `finished` / `cancelled`) and the task board attached to each event (`not_started` → `in_progress` → `done`).

---

## Backend API

All routes are mounted in `backend/app/main.py` under `/clubs/{club_id}/events`:

| Method & Path | Who can call | Behavior |
|---|---|---|
| `POST /clubs/{club_id}/events` | Department Leader (own department only) | Suggests a new event (`status = "suggested"`). Rejects empty/whitespace titles, `end_time <= start_time`, negative budgets, or cross-department/cross-club requests. |
| `GET /clubs/{club_id}/events` | Admin or Department Leader | Lists club events with department `name` and `calendar_color`. Optional query params: `from`, `to` (ISO datetimes, `from <= to`), `status`. Leaders see all statuses for their own department and only `approved`, `in_progress`, `finished` for other departments; `requested_budget` is hidden for other departments. |
| `GET /clubs/{club_id}/events/{event_id}` | Admin or Department Leader | Returns event details with department metadata. Non-public events (`suggested`, `rejected`, `cancelled`) of other departments return `404`. |
| `POST /clubs/{club_id}/events/{event_id}/approve` | Admin only | Transitions `suggested` → `approved`, records `reviewed_by_account_id`. |
| `POST /clubs/{club_id}/events/{event_id}/reject` | Admin only | Transitions `suggested` → `rejected`, records `reviewed_by_account_id`. |
| `POST /clubs/{club_id}/events/{event_id}/start` | Admin or organizing Leader | Transitions `approved` → `in_progress`. |
| `POST /clubs/{club_id}/events/{event_id}/finish` | Admin or organizing Leader | Transitions `in_progress` → `finished`. |
| `POST /clubs/{club_id}/events/{event_id}/cancel` | Admin or organizing Leader | Transitions `approved` or `in_progress` → `cancelled`. |
| `POST /clubs/{club_id}/events/{event_id}/tasks` | Admin or organizing Leader | Creates a task (`status = "not_started"`). Blocked (`409`) on `rejected` or `cancelled` events. |
| `GET /clubs/{club_id}/events/{event_id}/tasks` | Admin or organizing Leader | Lists event tasks with `assignee_ids`. Returns `404` for another department's non-public event and `403` for another department's public event. |
| `POST /clubs/{club_id}/events/{event_id}/tasks/{task_id}/assignees` | Admin or organizing Leader | Assigns a club `roster_members` record (`400` if member is not in the club, `409` if already assigned or event is `rejected`/`cancelled`). |
| `PATCH /clubs/{club_id}/events/{event_id}/tasks/{task_id}/status` | Admin or organizing Leader | Updates task status (`not_started`, `in_progress`, `done`). Blocked (`409`) on `rejected` or `cancelled` events. |

---

## Frontend Pages (`frontend/src/features/events/`)

- `/:club_id/events` (`EventsListPage.tsx`): Date range, status filter, scope filter (`My department` / `All visible club events` for Leaders), department color indicator, loading/empty/error + retry states.
- `/:club_id/events/suggest` (`SuggestEventPage.tsx`): Department Leader form to suggest an event with client-side & server-side validation.
- `/:club_id/events/review` (`ReviewEventsPage.tsx`): Admin queue of `suggested` events with Approve and Reject (confirmation modal).
- `/:club_id/events/:event_id` (`EventWorkspacePage.tsx`): Event header with lifecycle action buttons (`Approve`/`Reject`, `Start event`, `Finish event`, `Cancel event`), plus 3-column task board (`Not started`, `In progress`, `Done`), task creation modal, and member assignment.

---

## Demo Data & Reproducible Demo Path (P2-F06)

Seeded demo club in `supabase/seed.sql`:
- **Club**: `Nadeena Student Club` (`10000000-0000-4000-8000-000000000001`)
- **Departments**: `Events` (`#F97316`), `Media` (`#8B5CF6`), `Sponsorship` (`#10B981`), `Logistics` (`#3B82F6`)
- **Roster members**: `Sara Benali`, `Youssef Amrani`, `Lina Haddad`, etc.

### End-to-End Demo Steps (`suggestion → approval → task assignment → completion`)
1. **Suggest (Department Leader)**: Open `/:club_id/events/suggest`, enter title, dates, and requested budget, and submit. Verify status is `Suggested`.
2. **Approve (Admin)**: Switch to Admin (`?as=admin` in dev), open `/:club_id/events/review`, click **Approve** on the suggested event. Verify it moves to `Approved` and appears in `/:club_id/events`.
3. **Start & Assign Tasks (Admin or organizing Leader)**: Open the event workspace `/:club_id/events/:event_id`, click **Start event** (`In progress`), click **Add task**, create a task, and assign an eligible club roster member.
4. **Complete Tasks & Finish Event**: Move the task status from **Not started** → **In progress** → **Done**, then click **Finish event** to transition the event to `Finished`.

---

## Cross-Test Findings (P2-F06 — P4 Finance Workflow)

Cross-tested `backend/app/routers/finance.py` and `backend/backend_tests/test_finance.py`:
- **Verified passing (8/8 tests in `test_finance.py`)**:
  - Department Leaders can create/list expenses only for their own department (`403` for other departments, `403` for foreign clubs).
  - Only Admins can create income (`403` for Leaders); event-linked income/expenses validate that the event belongs to the club and department.
  - Finance summary (`GET /clubs/{club_id}/finances/summary`) returns club totals for Admins and department-scoped totals for Leaders.
- **No blocker/critical/high defects found** in the tested finance endpoints. Note: `finance.py` shares `check_club_access` from `app.routers.events` cleanly.
