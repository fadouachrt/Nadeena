"""P2-02 tests: allowed and forbidden transitions + role checks.

Run from backend/:  pytest
"""
from uuid import uuid4

import pytest
from fastapi import HTTPException

from app.routers.event_lifecycle import validate_action
from app.routers.events import CurrentUser

CLUB = uuid4()
DEPT_A = uuid4()
DEPT_B = uuid4()


def admin():
    return CurrentUser(account_id=uuid4(), club_id=CLUB, role="admin", department_id=None)


def leader(dept):
    return CurrentUser(account_id=uuid4(), club_id=CLUB, role="department_leader", department_id=dept)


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


@pytest.mark.parametrize("action, current", [("start", "approved"), ("finish", "in_progress"), ("cancel", "approved")])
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