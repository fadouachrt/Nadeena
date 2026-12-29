"""P2-02 tests: allowed and forbidden transitions + role checks.

Run from backend/:  pytest
"""
from types import SimpleNamespace
from uuid import uuid4

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.auth.utils import get_current_user
from app.shared import get_db
from app.main import app
from app.routers.event_lifecycle import validate_action
from backend_tests.helpers import make_admin, make_club, make_leader

CLUB = make_club().id
DEPT_A = uuid4()
DEPT_B = uuid4()


def admin():
    return make_admin(CLUB)


def leader(dept):
    return make_leader(CLUB, dept)


# ---------- allowed ----------
@pytest.mark.parametrize(
    "action, current, expected",
    [
        ("approve", "suggested", "approved"),
        ("reject", "suggested", "rejected"),
        ("start", "approved", "in_progress"),
        ("finish", "in_progress", "finished"),
        ("cancel", "approved", "cancelled"),
        ("cancel", "in_progress", "cancelled"),
    ],
)
def test_admin_allowed_transitions(action, current, expected):
    assert validate_action(action, current, admin(), str(DEPT_A)) == expected


def test_organizing_leader_can_start_finish_cancel():
    user = leader(DEPT_A)
    assert validate_action("start", "approved", user, str(DEPT_A)) == "in_progress"
    assert validate_action("finish", "in_progress", user, str(DEPT_A)) == "finished"
    assert validate_action("cancel", "approved", user, str(DEPT_A)) == "cancelled"


# ---------- forbidden: role ----------
@pytest.mark.parametrize("action", ["approve", "reject"])
def test_leader_cannot_approve_or_reject_even_own_event(action):
    with pytest.raises(HTTPException) as e:
        validate_action(action, "suggested", leader(DEPT_A), str(DEPT_A))
    assert e.value.status_code == 403


@pytest.mark.parametrize(
    "action, current", [("start", "approved"), ("finish", "in_progress"), ("cancel", "approved")]
)
def test_other_department_leader_is_forbidden(action, current):
    with pytest.raises(HTTPException) as e:
        validate_action(action, current, leader(DEPT_B), str(DEPT_A))
    assert e.value.status_code == 403


# ---------- forbidden: invalid transitions ----------
@pytest.mark.parametrize(
    "action, current",
    [
        ("approve", "approved"),
        ("approve", "rejected"),
        ("reject", "approved"),
        ("start", "suggested"),
        ("start", "in_progress"),
        ("finish", "approved"),
        ("finish", "finished"),
        ("cancel", "suggested"),
        ("cancel", "finished"),
        ("cancel", "rejected"),
        ("cancel", "cancelled"),
    ],
)
def test_forbidden_transitions(action, current):
    with pytest.raises(HTTPException) as e:
        validate_action(action, current, admin(), str(DEPT_A))
    assert e.value.status_code == 409


# ---------- HTTP route integration ----------
class _FakeLifecycleQuery:
    def __init__(self, rows):
        self.rows = rows
        self._filters = []
        self._updates = None

    def select(self, *_):
        return self

    def update(self, changes):
        self._updates = changes
        return self

    def eq(self, key, value):
        self._filters.append((key, str(value)))
        return self

    def execute(self):
        matched = [
            r for r in self.rows
            if all(str(r.get(k)) == v for k, v in self._filters)
        ]
        if self._updates is not None:
            for r in matched:
                r.update(self._updates)
            return SimpleNamespace(data=[dict(r) for r in matched])
        return SimpleNamespace(data=[dict(r) for r in matched])


class _FakeLifecycleDB:
    def __init__(self, events):
        self.events = events

    def table(self, name):
        assert name == "events"
        return _FakeLifecycleQuery(self.events)


def test_lifecycle_routes_are_mounted_and_walk_full_flow():
    event_id = str(uuid4())
    db = _FakeLifecycleDB([
        {
            "id": event_id,
            "club_id": str(CLUB),
            "department_id": str(DEPT_A),
            "status": "suggested",
            "requested_budget": "100.00",
        }
    ])
    adm = admin()
    org_leader = leader(DEPT_A)

    try:
        app.dependency_overrides[get_db] = lambda: db
        client = TestClient(app)

        app.dependency_overrides[get_current_user] = lambda: adm
        r1 = client.post(f"/clubs/{CLUB}/events/{event_id}/approve")
        assert r1.status_code == 200
        assert r1.json()["status"] == "approved"
        assert r1.json()["reviewed_by_account_id"] == str(adm.account_id)

        app.dependency_overrides[get_current_user] = lambda: org_leader
        r2 = client.post(f"/clubs/{CLUB}/events/{event_id}/start")
        assert r2.status_code == 200
        assert r2.json()["status"] == "in_progress"

        r3 = client.post(f"/clubs/{CLUB}/events/{event_id}/finish")
        assert r3.status_code == 200
        assert r3.json()["status"] == "finished"
    finally:
        app.dependency_overrides.clear()


def test_lifecycle_hides_other_department_suggested_event_with_404():
    event_id = str(uuid4())
    db = _FakeLifecycleDB([
        {
            "id": event_id,
            "club_id": str(CLUB),
            "department_id": str(DEPT_A),
            "status": "suggested",
        }
    ])
    try:
        app.dependency_overrides[get_db] = lambda: db
        app.dependency_overrides[get_current_user] = lambda: leader(DEPT_B)
        res = TestClient(app).post(f"/clubs/{CLUB}/events/{event_id}/start")
        assert res.status_code == 404
    finally:
        app.dependency_overrides.clear()
