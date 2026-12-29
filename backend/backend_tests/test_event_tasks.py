"""P2-06 tests: permissions, other-club member, status values.

Run from backend/:  python -m pytest
"""

from types import SimpleNamespace
from uuid import uuid4

import pytest
from app.auth.utils import CurrentUser
from fastapi import HTTPException
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.auth.utils import get_current_user
from app.shared import get_db
from app.main import app
from app.routers.event_tasks import (
    StatusBody,
    TaskCreate,
    can_manage_tasks,
    ensure_member_in_club,
    load_event_for_management,
)
from backend_tests.helpers import make_admin, make_club, make_leader

CLUB = make_club().id
OTHER_CLUB = make_club().id
DEPT_A = uuid4()
DEPT_B = uuid4()


def admin():
    return make_admin(CLUB)


def leader(dept):
    return make_leader(CLUB, dept)


# ---------- tiny fake of the Supabase client ----------
class FakeQuery:
    def __init__(self, rows):
        self.rows = list(rows)

    def select(self, *_):
        return self

    def eq(self, key, value):
        self.rows = [r for r in self.rows if str(r[key]) == str(value)]
        return self

    def execute(self):
        return SimpleNamespace(data=self.rows)


class FakeDB:
    def __init__(self, **tables):
        self.tables = tables

    def table(self, name):
        return FakeQuery(self.tables.get(name, []))


# ---------- permissions ----------
def test_admin_can_manage_any_department():
    assert can_manage_tasks(admin(), str(DEPT_A))


def test_organizing_leader_can_manage():
    assert can_manage_tasks(leader(DEPT_A), str(DEPT_A))


def test_other_department_leader_cannot_manage():
    assert not can_manage_tasks(leader(DEPT_B), str(DEPT_A))


def _event(status):
    return {
        "id": str(uuid4()),
        "club_id": str(CLUB),
        "department_id": str(DEPT_A),
        "status": status,
    }


def test_other_leader_gets_403_on_approved_event():
    event = _event("approved")
    db = FakeDB(events=[event])
    with pytest.raises(HTTPException) as e:
        load_event_for_management(CLUB, event["id"], leader(DEPT_B), db)
    assert e.value.status_code == 403


def test_other_leader_gets_404_on_suggested_event():
    event = _event("suggested")
    db = FakeDB(events=[event])
    with pytest.raises(HTTPException) as e:
        load_event_for_management(CLUB, event["id"], leader(DEPT_B), db)
    assert e.value.status_code == 404


def test_user_from_another_club_is_blocked():
    event = _event("approved")
    db = FakeDB(events=[event])
    outsider = CurrentUser(account_id=uuid4(), club_id=OTHER_CLUB, role="admin", department_id=None)
    with pytest.raises(HTTPException) as e:
        load_event_for_management(CLUB, event["id"], outsider, db)
    assert e.value.status_code == 403


# ---------- club isolation for assignments ----------
def test_cannot_assign_member_from_another_club():
    foreign_member = {"id": str(uuid4()), "club_id": str(OTHER_CLUB)}
    db = FakeDB(roster_members=[foreign_member])
    with pytest.raises(HTTPException) as e:
        ensure_member_in_club(CLUB, foreign_member["id"], db)
    assert e.value.status_code == 400


def test_can_assign_member_from_same_club():
    member = {"id": str(uuid4()), "club_id": str(CLUB)}
    db = FakeDB(roster_members=[member])
    ensure_member_in_club(CLUB, member["id"], db)  # no error


# ---------- status values ----------
@pytest.mark.parametrize("status", ["not_started", "in_progress", "done"])
def test_valid_status(status):
    assert StatusBody(status=status).status == status


@pytest.mark.parametrize("status", ["finished", "todo", ""])
def test_invalid_status_rejected(status):
    with pytest.raises(ValidationError):
        StatusBody(status=status)


def test_task_create_rejects_whitespace_title():
    with pytest.raises(ValidationError):
        TaskCreate(title="   ")


# ---------- HTTP task workflow & edge cases ----------
class _TaskFakeQuery:
    def __init__(self, rows):
        self._source = rows
        self._filters = []
        self._in_filters = []
        self._insert_row = None
        self._updates = None

    def select(self, *_):
        return self

    def insert(self, row):
        self._insert_row = dict(row)
        self._insert_row.setdefault("id", str(uuid4()))
        self._insert_row.setdefault("created_at", "2026-05-01T10:00:00+00:00")
        return self

    def update(self, changes):
        self._updates = dict(changes)
        return self

    def eq(self, key, value):
        self._filters.append((key, str(value)))
        return self

    def in_(self, key, values):
        self._in_filters.append((key, {str(v) for v in values}))
        return self

    def order(self, *_):
        return self

    def execute(self):
        if self._insert_row is not None:
            self._source.append(self._insert_row)
            return SimpleNamespace(data=[dict(self._insert_row)])
        matched = [
            r
            for r in self._source
            if all(str(r.get(k)) == v for k, v in self._filters)
            and all(str(r.get(k)) in vs for k, vs in self._in_filters)
        ]
        if self._updates is not None:
            for r in matched:
                r.update(self._updates)
            return SimpleNamespace(data=[dict(r) for r in matched])
        return SimpleNamespace(data=[dict(r) for r in matched])


class _TaskFakeDB:
    def __init__(self, events=None, event_tasks=None, task_assignments=None, roster_members=None):
        self.tables = {
            "events": events or [],
            "event_tasks": event_tasks or [],
            "task_assignments": task_assignments or [],
            "roster_members": roster_members or [],
        }

    def table(self, name):
        return _TaskFakeQuery(self.tables[name])


def test_task_lifecycle_create_assign_duplicate_and_status_progression():
    event_id = str(uuid4())
    member_id = str(uuid4())
    db = _TaskFakeDB(
        events=[{"id": event_id, "club_id": str(CLUB), "department_id": str(DEPT_A), "status": "approved"}],
        roster_members=[{"id": member_id, "club_id": str(CLUB), "full_name": "Meriem"}],
    )
    try:
        app.dependency_overrides[get_db] = lambda: db
        app.dependency_overrides[get_current_user] = lambda: leader(DEPT_A)
        client = TestClient(app)

        created = client.post(
            f"/clubs/{CLUB}/events/{event_id}/tasks",
            json={"title": "  Book venue  ", "description": "Main hall"},
        )
        assert created.status_code == 201
        task = created.json()
        assert task["title"] == "Book venue"
        assert task["status"] == "not_started"
        assert task["assignee_ids"] == []

        assigned = client.post(
            f"/clubs/{CLUB}/events/{event_id}/tasks/{task['id']}/assignees",
            json={"member_id": member_id},
        )
        assert assigned.status_code == 201

        dup = client.post(
            f"/clubs/{CLUB}/events/{event_id}/tasks/{task['id']}/assignees",
            json={"member_id": member_id},
        )
        assert dup.status_code == 409

        for next_status in ("in_progress", "done"):
            patch = client.patch(
                f"/clubs/{CLUB}/events/{event_id}/tasks/{task['id']}/status",
                json={"status": next_status},
            )
            assert patch.status_code == 200
            assert patch.json()["status"] == next_status

        listed = client.get(f"/clubs/{CLUB}/events/{event_id}/tasks")
        assert listed.status_code == 200
        assert listed.json()[0]["assignee_ids"] == [member_id]
        assert listed.json()[0]["status"] == "done"
    finally:
        app.dependency_overrides.clear()


def test_cannot_create_or_modify_tasks_on_cancelled_event():
    event_id = str(uuid4())
    task_id = str(uuid4())
    member_id = str(uuid4())
    db = _TaskFakeDB(
        events=[{"id": event_id, "club_id": str(CLUB), "department_id": str(DEPT_A), "status": "cancelled"}],
        event_tasks=[{"id": task_id, "club_id": str(CLUB), "event_id": event_id, "title": "Setup", "status": "not_started"}],
        roster_members=[{"id": member_id, "club_id": str(CLUB)}],
    )
    try:
        app.dependency_overrides[get_db] = lambda: db
        app.dependency_overrides[get_current_user] = lambda: admin()
        client = TestClient(app)

        assert client.post(f"/clubs/{CLUB}/events/{event_id}/tasks", json={"title": "New"}).status_code == 409
        assert client.post(
            f"/clubs/{CLUB}/events/{event_id}/tasks/{task_id}/assignees",
            json={"member_id": member_id},
        ).status_code == 409
        assert client.patch(
            f"/clubs/{CLUB}/events/{event_id}/tasks/{task_id}/status",
            json={"status": "done"},
        ).status_code == 409
    finally:
        app.dependency_overrides.clear()
