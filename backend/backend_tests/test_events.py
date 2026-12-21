"""P2-F01 / P2-F04 tests: event suggestion, listing, details, finance hiding, and club/department isolation."""
from datetime import datetime, timezone
from types import SimpleNamespace
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.deps import get_current_user, get_db
from app.main import app
from app.routers.events import EventSuggest, can_see_finances, clean
from backend_tests.helpers import make_admin, make_club, make_leader, make_user

CLUB = make_club().id
OTHER_CLUB = make_club().id
DEPT_A = uuid4()
DEPT_B = uuid4()


class FakeEventsQuery:
    def __init__(self, rows):
        self.rows = [dict(r) for r in rows]
        self._insert_row = None

    def select(self, *_):
        return self

    def insert(self, row):
        self._insert_row = dict(row)
        self._insert_row.setdefault("id", str(uuid4()))
        return self

    def eq(self, key, value):
        self.rows = [r for r in self.rows if str(r.get(key)) == str(value)]
        return self

    def in_(self, key, values):
        allowed = {str(v) for v in values}
        self.rows = [r for r in self.rows if str(r.get(key)) in allowed]
        return self

    def lte(self, key, value):
        self.rows = [r for r in self.rows if str(r.get(key)) <= str(value)]
        return self

    def gte(self, key, value):
        self.rows = [r for r in self.rows if str(r.get(key)) >= str(value)]
        return self

    def or_(self, expr):
        # Supports "department_id.eq.<id>,status.in.(a,b,c)"
        parts = expr.split(",status.in.")
        dept_id = parts[0].split(".eq.")[1]
        statuses = set(parts[1].strip("()").split(","))
        self.rows = [
            r
            for r in self.rows
            if str(r.get("department_id")) == dept_id or r.get("status") in statuses
        ]
        return self

    def order(self, key):
        self.rows.sort(key=lambda r: str(r.get(key, "")))
        return self

    def execute(self):
        if self._insert_row is not None:
            return SimpleNamespace(data=[self._insert_row])
        return SimpleNamespace(data=self.rows)


class FakeEventsDB:
    def __init__(self, events=None):
        self.events = events or []

    def table(self, name):
        assert name == "events"
        return FakeEventsQuery(self.events)


def _event_row(department_id, status="suggested", **extra):
    row = {
        "id": str(uuid4()),
        "club_id": str(CLUB),
        "department_id": str(department_id),
        "title": "Robotics Fair",
        "description": "Annual showcase",
        "start_time": "2026-05-10T10:00:00+00:00",
        "end_time": "2026-05-10T16:00:00+00:00",
        "status": status,
        "requested_budget": "250.00",
        "departments": {"name": "Tech", "calendar_color": "#3B82F6"},
    }
    row.update(extra)
    return row


def _client(user, db):
    app.dependency_overrides[get_current_user] = lambda: user
    app.dependency_overrides[get_db] = lambda: db
    return TestClient(app)


# ---------- schema validation ----------
def test_suggest_rejects_whitespace_title():
    with pytest.raises(ValidationError):
        EventSuggest(
            title="   ",
            start_time=datetime(2026, 5, 1, 10, 0, tzinfo=timezone.utc),
            end_time=datetime(2026, 5, 1, 12, 0, tzinfo=timezone.utc),
            department_id=DEPT_A,
        )


def test_suggest_rejects_end_before_start():
    with pytest.raises(ValidationError):
        EventSuggest(
            title="Hackathon",
            start_time=datetime(2026, 5, 1, 12, 0, tzinfo=timezone.utc),
            end_time=datetime(2026, 5, 1, 10, 0, tzinfo=timezone.utc),
            department_id=DEPT_A,
        )


def test_suggest_strips_title():
    body = EventSuggest(
        title="  Hackathon  ",
        start_time=datetime(2026, 5, 1, 10, 0, tzinfo=timezone.utc),
        end_time=datetime(2026, 5, 1, 12, 0, tzinfo=timezone.utc),
        department_id=DEPT_A,
    )
    assert body.title == "Hackathon"


# ---------- finance visibility ----------
def test_clean_hides_budget_from_other_department_leader():
    ev = _event_row(DEPT_A, status="approved")
    other_leader = make_leader(CLUB, DEPT_B)
    assert not can_see_finances(ev, other_leader)
    assert "requested_budget" not in clean(ev, other_leader)


def test_clean_hides_budget_when_leader_has_no_department():
    ev = _event_row(DEPT_A, status="approved")
    leader_no_dept = make_user(CLUB, "department_leader", department_id=None)
    assert not can_see_finances(ev, leader_no_dept)
    assert "requested_budget" not in clean(ev, leader_no_dept)


# ---------- HTTP endpoints ----------
def test_leader_can_suggest_for_own_department():
    db = FakeEventsDB()
    client = _client(make_leader(CLUB, DEPT_A), db)
    try:
        res = client.post(
            f"/clubs/{CLUB}/events",
            json={
                "title": "Workshop",
                "description": "Intro",
                "start_time": "2026-05-10T10:00:00Z",
                "end_time": "2026-05-10T12:00:00Z",
                "requested_budget": 100,
                "department_id": str(DEPT_A),
            },
        )
        assert res.status_code == 201
        data = res.json()
        assert data["status"] == "suggested"
        assert data["requested_budget"] == "100"
    finally:
        app.dependency_overrides.clear()


def test_leader_cannot_suggest_for_another_department():
    client = _client(make_leader(CLUB, DEPT_A), FakeEventsDB())
    try:
        res = client.post(
            f"/clubs/{CLUB}/events",
            json={
                "title": "Workshop",
                "start_time": "2026-05-10T10:00:00Z",
                "end_time": "2026-05-10T12:00:00Z",
                "requested_budget": 0,
                "department_id": str(DEPT_B),
            },
        )
        assert res.status_code == 403
    finally:
        app.dependency_overrides.clear()


def test_admin_cannot_suggest_event():
    client = _client(make_admin(CLUB), FakeEventsDB())
    try:
        res = client.post(
            f"/clubs/{CLUB}/events",
            json={
                "title": "Workshop",
                "start_time": "2026-05-10T10:00:00Z",
                "end_time": "2026-05-10T12:00:00Z",
                "requested_budget": 0,
                "department_id": str(DEPT_A),
            },
        )
        assert res.status_code == 403
    finally:
        app.dependency_overrides.clear()


def test_list_events_scopes_visibility_and_budget_for_leader():
    own_suggested = _event_row(DEPT_A, status="suggested", title="Own Suggested")
    other_suggested = _event_row(DEPT_B, status="suggested", title="Other Suggested")
    other_approved = _event_row(DEPT_B, status="approved", title="Other Approved")
    db = FakeEventsDB([own_suggested, other_suggested, other_approved])

    client = _client(make_leader(CLUB, DEPT_A), db)
    try:
        res = client.get(f"/clubs/{CLUB}/events")
        assert res.status_code == 200
        rows = res.json()
        titles = {r["title"]: r for r in rows}
        assert "Own Suggested" in titles
        assert "Other Approved" in titles
        assert "Other Suggested" not in titles
        assert "requested_budget" in titles["Own Suggested"]
        assert "requested_budget" not in titles["Other Approved"]
        assert titles["Own Suggested"]["department_name"] == "Tech"
    finally:
        app.dependency_overrides.clear()


def test_list_events_rejects_inverted_date_range():
    client = _client(make_admin(CLUB), FakeEventsDB())
    try:
        res = client.get(
            f"/clubs/{CLUB}/events",
            params={"from": "2026-06-01T00:00:00Z", "to": "2026-05-01T00:00:00Z"},
        )
        assert res.status_code == 422
    finally:
        app.dependency_overrides.clear()


def test_get_event_hides_other_department_non_public_event():
    other_cancelled = _event_row(DEPT_B, status="cancelled")
    client = _client(make_leader(CLUB, DEPT_A), FakeEventsDB([other_cancelled]))
    try:
        res = client.get(f"/clubs/{CLUB}/events/{other_cancelled['id']}")
        assert res.status_code == 404
    finally:
        app.dependency_overrides.clear()


def test_get_event_blocks_foreign_club():
    ev = _event_row(DEPT_A, status="approved")
    client = _client(make_admin(OTHER_CLUB), FakeEventsDB([ev]))
    try:
        res = client.get(f"/clubs/{CLUB}/events/{ev['id']}")
        assert res.status_code == 403
    finally:
        app.dependency_overrides.clear()
