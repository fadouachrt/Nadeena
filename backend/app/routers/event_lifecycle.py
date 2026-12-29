"""P2-02 - Event lifecycle: approve, reject, start, finish, cancel.

Depends on P2-01 (events.py). Only an Admin approves or rejects.
Start / finish / cancel: Admin or the organizing department's Leader.
"""

from uuid import UUID

from app.auth.utils import CurrentUser, get_current_user
from fastapi import APIRouter, Depends, HTTPException
from supabase import Client

from app.routers.events import PUBLIC_STATUSES, check_club_access, clean
from app.shared import get_db

router = APIRouter(prefix="/clubs/{club_id}/events/{event_id}", tags=["lifecycle"])

# action -> (allowed current statuses, new status, admin only?)
ACTIONS = {
    "approve": ({"suggested"}, "approved", True),
    "reject": ({"suggested"}, "rejected", True),
    "start": ({"approved"}, "in_progress", False),
    "finish": ({"in_progress"}, "finished", False),
    "cancel": ({"approved", "in_progress"}, "cancelled", False),
}


def validate_action(
    action: str, current_status: str, user: CurrentUser, event_department_id: str
) -> str:
    """Return the new status, or raise 403 (role) / 409 (invalid transition)."""
    allowed_from, new_status, admin_only = ACTIONS[action]
    is_admin = user.role == "admin"
    is_organizer = (
        user.role == "department_leader"
        and user.department_id is not None
        and str(user.department_id) == str(event_department_id)
    )
    if admin_only and not is_admin:
        raise HTTPException(403, f"Only an Admin can {action} an event")
    if not (is_admin or is_organizer):
        raise HTTPException(403, "Only an Admin or the organizing Leader can do this")
    if current_status not in allowed_from:
        raise HTTPException(409, f"Cannot {action} an event that is '{current_status}'")
    return new_status


def apply_action(action: str, club_id: UUID, event_id: UUID, user: CurrentUser, db: Client):
    check_club_access(club_id, user)
    res = (
        db.table("events").select("*").eq("club_id", str(club_id)).eq("id", str(event_id)).execute()
    )
    if not res.data:
        raise HTTPException(404, "Event not found")
    event = res.data[0]

    # A Leader must not learn that another department's non-public event exists
    if (
        user.role == "department_leader"
        and (user.department_id is None or event["department_id"] != str(user.department_id))
        and event["status"] not in PUBLIC_STATUSES
    ):
        raise HTTPException(404, "Event not found")

    new_status = validate_action(action, event["status"], user, event["department_id"])

    changes = {"status": new_status}
    if action in ("approve", "reject"):
        changes["reviewed_by_account_id"] = str(user.account_id)

    # .eq("status", old) guards against two people changing it at the same time
    updated = (
        db.table("events")
        .update(changes)
        .eq("id", str(event_id))
        .eq("club_id", str(club_id))
        .eq("status", event["status"])
        .execute()
        .data
    )
    if not updated:
        raise HTTPException(409, "The event was changed by someone else, try again")
    return clean(updated[0], user)


@router.post("/approve")
def approve(
    club_id: UUID,
    event_id: UUID,
    user: CurrentUser = Depends(get_current_user),
    db: Client = Depends(get_db),
):
    return apply_action("approve", club_id, event_id, user, db)


@router.post("/reject")
def reject(
    club_id: UUID,
    event_id: UUID,
    user: CurrentUser = Depends(get_current_user),
    db: Client = Depends(get_db),
):
    return apply_action("reject", club_id, event_id, user, db)


@router.post("/start")
def start(
    club_id: UUID,
    event_id: UUID,
    user: CurrentUser = Depends(get_current_user),
    db: Client = Depends(get_db),
):
    return apply_action("start", club_id, event_id, user, db)


@router.post("/finish")
def finish(
    club_id: UUID,
    event_id: UUID,
    user: CurrentUser = Depends(get_current_user),
    db: Client = Depends(get_db),
):
    return apply_action("finish", club_id, event_id, user, db)


@router.post("/cancel")
def cancel(
    club_id: UUID,
    event_id: UUID,
    user: CurrentUser = Depends(get_current_user),
    db: Client = Depends(get_db),
):
    return apply_action("cancel", club_id, event_id, user, db)
