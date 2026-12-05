"""P2-06 tests: permissions, other-club member, status values.

Run from backend/:  python -m pytest
"""
from types import SimpleNamespace
from uuid import uuid4

import pytest
from fastapi import HTTPException
from pydantic import ValidationError

from app.routers.event_tasks import (
    StatusBody,
    can_manage_tasks,
    ensure_member_in_club,
    load_event_for_management,
)
from app.routers.events import CurrentUser

CLUB = uuid4()
OTHER_CLUB = uuid4()
DEPT_A = uuid4()
DEPT_B = uuid4()


def admin():
    return CurrentUser(account_id=uuid4(), club_id=CLUB, role="admin", department_id=None)


def leader(dept):
    return CurrentUser(account_id=uuid4(), club_id=CLUB, role="department_leader", department_id=dept)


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
    return {"id": str(uuid4()), "club_id": str(CLUB), "department_id": str(DEPT_A), "status": status}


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
        StatusBody(status=status)"""P2-06 tests: permissions, other-club member, status values.

Run from backend/:  python -m pytest
"""
from types import SimpleNamespace
from uuid import uuid4

import pytest
from fastapi import HTTPException
from pydantic import ValidationError

from app.routers.event_tasks import (
    StatusBody,
    can_manage_tasks,
    ensure_member_in_club,
    load_event_for_management,
)
from app.routers.events import CurrentUser

CLUB = uuid4()
OTHER_CLUB = uuid4()
DEPT_A = uuid4()
DEPT_B = uuid4()


def admin():
    return CurrentUser(account_id=uuid4(), club_id=CLUB, role="admin", department_id=None)


def leader(dept):
    return CurrentUser(account_id=uuid4(), club_id=CLUB, role="department_leader", department_id=dept)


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
    return {"id": str(uuid4()), "club_id": str(CLUB), "department_id": str(DEPT_A), "status": status}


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