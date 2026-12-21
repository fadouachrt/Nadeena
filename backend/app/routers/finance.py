"""P4-07/P4-08 - Department-scoped finance records and dashboard summary."""
from datetime import date
from decimal import Decimal
from typing import Literal, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from supabase import Client

from app.auth.deps import CurrentUser, get_current_user
from app.shared import get_db
from app.routers.events import check_club_access

router = APIRouter(prefix="/clubs/{club_id}/finances", tags=["finances"])

IncomeSource = Literal[
    "university_funding",
    "sponsorship",
    "event_revenue",
    "donation",
    "other",
]


class ExpenseCreate(BaseModel):
    department_id: UUID
    event_id: Optional[UUID] = None
    title: str = Field(min_length=1, max_length=200)
    amount: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    incurred_at: date = Field(default_factory=date.today)
    notes: Optional[str] = None


class IncomeCreate(BaseModel):
    department_id: Optional[UUID] = None
    event_id: Optional[UUID] = None
    source: IncomeSource
    title: str = Field(min_length=1, max_length=200)
    amount: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    received_at: date = Field(default_factory=date.today)
    notes: Optional[str] = None


class FinanceSummary(BaseModel):
    allocated_funding: Optional[Decimal]
    event_budget: Decimal
    income: Decimal
    spent: Decimal
    profit: Decimal


def _check_access(club_id: UUID, user: CurrentUser) -> None:
    check_club_access(club_id, user)
    if user.role not in ("admin", "department_leader"):
        raise HTTPException(403, "Finance access is restricted to club managers")
    if user.role == "department_leader" and user.department_id is None:
        raise HTTPException(403, "A department is required for finance access")


def _validate_date_range(date_from: Optional[date], date_to: Optional[date]) -> None:
    if date_from is not None and date_to is not None and date_from > date_to:
        raise HTTPException(422, "'from' must be on or before 'to'")


def _apply_date_filters(query, column: str, date_from: Optional[date], date_to: Optional[date]):
    _validate_date_range(date_from, date_to)
    if date_from is not None:
        query = query.gte(column, date_from.isoformat())
    if date_to is not None:
        query = query.lte(column, date_to.isoformat())
    return query


def _ensure_department(club_id: UUID, department_id: UUID, db: Client) -> None:
    department = (
        db.table("departments")
        .select("id")
        .eq("club_id", str(club_id))
        .eq("id", str(department_id))
        .execute()
        .data
    )
    if not department:
        raise HTTPException(400, "Department does not belong to this club")


def _get_event_department(
    club_id: UUID, event_id: UUID, db: Client
) -> Optional[UUID]:
    events = (
        db.table("events")
        .select("department_id")
        .eq("club_id", str(club_id))
        .eq("id", str(event_id))
        .execute()
        .data
    )
    if not events:
        raise HTTPException(400, "Event does not belong to this club")
    department_id = events[0]["department_id"]
    if department_id is None:
        return None
    return department_id if isinstance(department_id, UUID) else UUID(str(department_id))


@router.post("/expenses", status_code=201)
def create_expense(
    club_id: UUID,
    body: ExpenseCreate,
    user: CurrentUser = Depends(get_current_user),
    db: Client = Depends(get_db),
):
    _check_access(club_id, user)
    if user.role == "department_leader" and body.department_id != user.department_id:
        raise HTTPException(403, "Leaders can create expenses only for their department")
    _ensure_department(club_id, body.department_id, db)
    if body.event_id is not None:
        event_department = _get_event_department(club_id, body.event_id, db)
        if event_department is not None and event_department != body.department_id:
            raise HTTPException(400, "Expense department must match the event department")

    row = {
        "club_id": str(club_id),
        "department_id": str(body.department_id),
        "event_id": str(body.event_id) if body.event_id else None,
        "recorded_by_account_id": str(user.account_id),
        "title": body.title,
        "amount": str(body.amount),
        "incurred_at": body.incurred_at.isoformat(),
        "notes": body.notes,
    }
    return db.table("expenses").insert(row).execute().data[0]


@router.get("/expenses")
def list_expenses(
    club_id: UUID,
    department_id: Optional[UUID] = None,
    date_from: Optional[date] = Query(default=None, alias="from"),
    date_to: Optional[date] = Query(default=None, alias="to"),
    user: CurrentUser = Depends(get_current_user),
    db: Client = Depends(get_db),
):
    _check_access(club_id, user)
    if user.role == "department_leader":
        if department_id is not None and department_id != user.department_id:
            raise HTTPException(403, "Leaders can view expenses only for their department")
        department_id = user.department_id

    query = db.table("expenses").select("*").eq("club_id", str(club_id))
    if department_id is not None:
        query = query.eq("department_id", str(department_id))
    query = _apply_date_filters(query, "incurred_at", date_from, date_to)
    return query.order("incurred_at", desc=True).execute().data


@router.post("/incomes", status_code=201)
def create_income(
    club_id: UUID,
    body: IncomeCreate,
    user: CurrentUser = Depends(get_current_user),
    db: Client = Depends(get_db),
):
    _check_access(club_id, user)
    if user.role != "admin":
        raise HTTPException(403, "Only an Admin can record income")

    department_id = body.department_id
    if body.event_id is not None:
        event_department = _get_event_department(club_id, body.event_id, db)
        if (
            department_id is not None
            and event_department is not None
            and event_department != department_id
        ):
            raise HTTPException(400, "Income department must match the event department")
        if department_id is None:
            department_id = event_department
    if department_id is not None:
        _ensure_department(club_id, department_id, db)

    row = {
        "club_id": str(club_id),
        "department_id": str(department_id) if department_id else None,
        "event_id": str(body.event_id) if body.event_id else None,
        "recorded_by_account_id": str(user.account_id),
        "source": body.source,
        "title": body.title,
        "amount": str(body.amount),
        "received_at": body.received_at.isoformat(),
        "notes": body.notes,
    }
    return db.table("incomes").insert(row).execute().data[0]


@router.get("/incomes")
def list_incomes(
    club_id: UUID,
    department_id: Optional[UUID] = None,
    date_from: Optional[date] = Query(default=None, alias="from"),
    date_to: Optional[date] = Query(default=None, alias="to"),
    user: CurrentUser = Depends(get_current_user),
    db: Client = Depends(get_db),
):
    _check_access(club_id, user)
    if user.role == "department_leader":
        if department_id is not None and department_id != user.department_id:
            raise HTTPException(403, "Leaders can view income only for their department")
        department_id = user.department_id

    query = db.table("incomes").select("*").eq("club_id", str(club_id))
    if department_id is not None:
        query = query.eq("department_id", str(department_id))
    query = _apply_date_filters(query, "received_at", date_from, date_to)
    return query.order("received_at", desc=True).execute().data


@router.get("/summary", response_model=FinanceSummary)
def get_finance_summary(
    club_id: UUID,
    user: CurrentUser = Depends(get_current_user),
    db: Client = Depends(get_db),
):
    _check_access(club_id, user)
    department_id = user.department_id if user.role == "department_leader" else None
    result = db.rpc(
        "finance_summary",
        {
            "p_club_id": str(club_id),
            "p_department_id": str(department_id) if department_id else None,
        },
    ).execute().data
    if not result:
        raise HTTPException(500, "Finance summary returned no result")
    return FinanceSummary(**result[0])
