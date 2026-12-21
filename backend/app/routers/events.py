"""P2-01 - Events API: suggest, list by date range, get one.

Stack: FastAPI + Supabase (supabase-py).
Wire `get_db` and `get_current_user` to the real ones from P1-01 / P4-03.
"""
from datetime import datetime
from decimal import Decimal
from typing import Literal, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field, field_validator, model_validator
from supabase import Client

router = APIRouter(prefix="/clubs/{club_id}/events", tags=["events"])

PUBLIC_STATUSES = ["approved", "in_progress", "finished"]
EventStatus = Literal[
    "suggested",
    "approved",
    "rejected",
    "in_progress",
    "finished",
    "cancelled",
]


# Re-exported on purpose: event_lifecycle.py and event_tasks.py import them from here
from app.deps import CurrentUser, get_current_user, get_db  # noqa: E402,F401


# ---------- schemas ----------
class EventSuggest(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: Optional[str] = None
    start_time: datetime
    end_time: datetime
    requested_budget: Decimal = Field(default=Decimal("0.00"), ge=0)
    department_id: UUID

    @field_validator("title")
    @classmethod
    def check_title(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("title must not be empty")
        return cleaned

    @model_validator(mode="after")
    def check_times(self):
        if self.end_time <= self.start_time:
            raise ValueError("end_time must be after start_time")
        return self


# ---------- helpers ----------
def check_club_access(club_id: UUID, user: CurrentUser) -> None:
    # The service key bypasses Supabase RLS, so the API must enforce this.
    if user.club_id != club_id:
        raise HTTPException(403, "Not a member of this club")


def can_see_finances(event: dict, user: CurrentUser) -> bool:
    return user.role == "admin" or (
        user.role == "department_leader"
        and user.department_id is not None
        and str(user.department_id) == str(event.get("department_id"))
    )


def clean(event: dict, user: CurrentUser) -> dict:
    """Hide financial fields from users who are neither Admin nor organizing Leader."""
    if not can_see_finances(event, user):
        event = {k: v for k, v in event.items() if k != "requested_budget"}
    return event


def with_department(event: dict) -> dict:
    """Turn the joined 'departments' object into department_name / department_color."""
    dept = event.pop("departments", None) or {}
    event["department_name"] = dept.get("name")
    event["department_color"] = dept.get("calendar_color")
    return event


# ---------- endpoints ----------
@router.post("", status_code=201)
def suggest_event(
    club_id: UUID,
    body: EventSuggest,
    user: CurrentUser = Depends(get_current_user),
    db: Client = Depends(get_db),
):
    check_club_access(club_id, user)
    if user.role != "department_leader":
        raise HTTPException(403, "Only Department Leaders suggest events")
    if body.department_id != user.department_id:
        raise HTTPException(403, "You can only suggest for your own department")

    row = {
        "club_id": str(club_id),
        "department_id": str(body.department_id),
        "suggested_by_account_id": str(user.account_id),
        "title": body.title,
        "description": body.description,
        "start_time": body.start_time.isoformat(),
        "end_time": body.end_time.isoformat(),
        "requested_budget": str(body.requested_budget),
        "status": "suggested",
    }
    created = db.table("events").insert(row).execute().data[0]
    return clean(created, user)


@router.get("")
def list_events(
    club_id: UUID,
    date_from: Optional[datetime] = Query(default=None, alias="from"),
    date_to: Optional[datetime] = Query(default=None, alias="to"),
    status: Optional[EventStatus] = Query(default=None),
    user: CurrentUser = Depends(get_current_user),
    db: Client = Depends(get_db),
):
    check_club_access(club_id, user)
    if date_from is not None and date_to is not None and date_from > date_to:
        raise HTTPException(422, "'from' must be before or equal to 'to'")

    q = (
        db.table("events")
        .select("*, departments(name, calendar_color)")
        .eq("club_id", str(club_id))
    )
    if date_to is not None:
        q = q.lte("start_time", date_to.isoformat())    # overlaps the range
    if date_from is not None:
        q = q.gte("end_time", date_from.isoformat())
    if status is not None:
        q = q.eq("status", status)
    q = q.order("start_time")

    if user.role == "department_leader":
        if user.department_id is None:
            q = q.in_("status", PUBLIC_STATUSES)
        else:
            # own department: every status; other departments: public statuses only
            q = q.or_(
                f"department_id.eq.{user.department_id},"
                f"status.in.({','.join(PUBLIC_STATUSES)})"
            )
    return [with_department(clean(e, user)) for e in q.execute().data]


@router.get("/{event_id}")
def get_event(
    club_id: UUID,
    event_id: UUID,
    user: CurrentUser = Depends(get_current_user),
    db: Client = Depends(get_db),
):
    check_club_access(club_id, user)
    res = (
        db.table("events")
        .select("*, departments(name, calendar_color)")
        .eq("club_id", str(club_id))
        .eq("id", str(event_id))
        .execute()
    )
    if not res.data:
        raise HTTPException(404, "Event not found")
    event = res.data[0]

    # Non-public events (suggested/rejected/cancelled) are visible only to their department and Admins
    if (
        user.role == "department_leader"
        and (user.department_id is None or event["department_id"] != str(user.department_id))
        and event["status"] not in PUBLIC_STATUSES
    ):
        raise HTTPException(404, "Event not found")
    return with_department(clean(event, user))