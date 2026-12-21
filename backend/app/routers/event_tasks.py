"""P2-06 - Tasks API: create, assign roster members, change task status.

Depends on P2-01 (events.py). Only an Admin or the organizing Leader
(leader of the event's department) can use these endpoints.
"""
from typing import Literal, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator
from supabase import Client

from app.routers.events import (
    PUBLIC_STATUSES,
    CurrentUser,
    check_club_access,
    get_current_user,
    get_db,
)

router = APIRouter(prefix="/clubs/{club_id}/events/{event_id}/tasks", tags=["tasks"])

# Assumption: no new tasks on events that are rejected or cancelled
CLOSED_EVENT_STATUSES = ("rejected", "cancelled")


# ---------- schemas ----------
class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: Optional[str] = None

    @field_validator("title")
    @classmethod
    def check_title(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("title must not be empty")
        return cleaned


class AssignBody(BaseModel):
    member_id: UUID


class StatusBody(BaseModel):
    status: Literal["not_started", "in_progress", "done"]


# ---------- helpers ----------
def can_manage_tasks(user: CurrentUser, event_department_id: str) -> bool:
    return user.role == "admin" or (
        user.role == "department_leader"
        and user.department_id is not None
        and str(user.department_id) == str(event_department_id)
    )


def load_event_for_management(
    club_id: UUID, event_id: UUID, user: CurrentUser, db: Client
) -> dict:
    check_club_access(club_id, user)
    res = (
        db.table("events")
        .select("*")
        .eq("club_id", str(club_id))
        .eq("id", str(event_id))
        .execute()
    )
    if not res.data:
        raise HTTPException(404, "Event not found")
    event = res.data[0]

    if not can_manage_tasks(user, event["department_id"]):
        # do not reveal another department's non-public events
        if event["status"] not in PUBLIC_STATUSES:
            raise HTTPException(404, "Event not found")
        raise HTTPException(403, "Only an Admin or the organizing Leader can manage tasks")
    return event


def load_task(club_id: UUID, event_id: UUID, task_id: UUID, db: Client) -> dict:
    res = (
        db.table("event_tasks")
        .select("*")
        .eq("club_id", str(club_id))
        .eq("event_id", str(event_id))
        .eq("id", str(task_id))
        .execute()
    )
    if not res.data:
        raise HTTPException(404, "Task not found")
    return res.data[0]


def ensure_member_in_club(club_id: UUID, member_id: UUID, db: Client) -> None:
    res = (
        db.table("roster_members")
        .select("id")
        .eq("club_id", str(club_id))
        .eq("id", str(member_id))
        .execute()
    )
    if not res.data:
        raise HTTPException(400, "This member does not belong to this club")


# ---------- endpoints ----------
@router.post("", status_code=201)
def create_task(
    club_id: UUID,
    event_id: UUID,
    body: TaskCreate,
    user: CurrentUser = Depends(get_current_user),
    db: Client = Depends(get_db),
):
    event = load_event_for_management(club_id, event_id, user, db)
    if event["status"] in CLOSED_EVENT_STATUSES:
        raise HTTPException(409, f"Cannot add tasks to a '{event['status']}' event")

    row = {
        "club_id": str(club_id),
        "event_id": str(event_id),
        "title": body.title,
        "description": body.description,
        "status": "not_started",
    }
    created = db.table("event_tasks").insert(row).execute().data[0]
    return {**created, "assignee_ids": []}


@router.get("")
def list_tasks(
    club_id: UUID,
    event_id: UUID,
    user: CurrentUser = Depends(get_current_user),
    db: Client = Depends(get_db),
):
    load_event_for_management(club_id, event_id, user, db)
    tasks = (
        db.table("event_tasks")
        .select("*")
        .eq("club_id", str(club_id))
        .eq("event_id", str(event_id))
        .order("created_at")
        .execute()
        .data
    )
    if not tasks:
        return []

    ids = [t["id"] for t in tasks]
    links = (
        db.table("task_assignments")
        .select("task_id, member_id")
        .eq("club_id", str(club_id))
        .in_("task_id", ids)
        .execute()
        .data
    )
    for t in tasks:
        t["assignee_ids"] = [
            link["member_id"] for link in links if link["task_id"] == t["id"]
        ]
    return tasks


@router.post("/{task_id}/assignees", status_code=201)
def assign_member(
    club_id: UUID,
    event_id: UUID,
    task_id: UUID,
    body: AssignBody,
    user: CurrentUser = Depends(get_current_user),
    db: Client = Depends(get_db),
):
    event = load_event_for_management(club_id, event_id, user, db)
    if event["status"] in CLOSED_EVENT_STATUSES:
        raise HTTPException(409, f"Cannot modify tasks on a '{event['status']}' event")
    load_task(club_id, event_id, task_id, db)
    ensure_member_in_club(club_id, body.member_id, db)

    existing = (
        db.table("task_assignments")
        .select("task_id")
        .eq("task_id", str(task_id))
        .eq("member_id", str(body.member_id))
        .execute()
        .data
    )
    if existing:
        raise HTTPException(409, "This member is already assigned to the task")

    row = {
        "task_id": str(task_id),
        "member_id": str(body.member_id),
        "club_id": str(club_id),
    }
    return db.table("task_assignments").insert(row).execute().data[0]


@router.patch("/{task_id}/status")
def change_task_status(
    club_id: UUID,
    event_id: UUID,
    task_id: UUID,
    body: StatusBody,
    user: CurrentUser = Depends(get_current_user),
    db: Client = Depends(get_db),
):
    event = load_event_for_management(club_id, event_id, user, db)
    if event["status"] in CLOSED_EVENT_STATUSES:
        raise HTTPException(409, f"Cannot modify tasks on a '{event['status']}' event")
    task = load_task(club_id, event_id, task_id, db)
    if task["status"] == body.status:
        return task

    return (
        db.table("event_tasks")
        .update({"status": body.status})
        .eq("id", str(task_id))
        .eq("club_id", str(club_id))
        .execute()
        .data[0]
    )