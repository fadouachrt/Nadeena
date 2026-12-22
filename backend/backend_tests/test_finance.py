from datetime import date
from types import SimpleNamespace
from uuid import uuid4

import pytest
from fastapi import HTTPException

from app.routers.finance import (
    ExpenseCreate,
    IncomeCreate,
    create_expense,
    create_income,
    get_finance_summary,
    list_expenses,
)
from backend_tests.helpers import make_admin, make_club, make_leader

CLUB = make_club().id
OTHER_CLUB = make_club().id
DEPARTMENT = uuid4()
OTHER_DEPARTMENT = uuid4()


class FakeQuery:
    def __init__(self, rows, insert_rows):
        self.rows = list(rows)
        self.insert_rows = insert_rows
        self.insert_row = None

    def select(self, *_):
        return self

    def eq(self, key, value):
        self.rows = [row for row in self.rows if str(row.get(key)) == str(value)]
        return self

    def gte(self, key, value):
        self.rows = [row for row in self.rows if str(row.get(key)) >= str(value)]
        return self

    def lte(self, key, value):
        self.rows = [row for row in self.rows if str(row.get(key)) <= str(value)]
        return self

    def order(self, *_args, **_kwargs):
        return self

    def insert(self, row):
        self.insert_row = row
        return self

    def execute(self):
        if self.insert_row is not None:
            self.insert_rows.append(self.insert_row)
            return SimpleNamespace(data=[self.insert_row])
        return SimpleNamespace(data=self.rows)


class FakeDB:
    def __init__(self, **tables):
        self.tables = tables
        self.inserted = []
        self.rpc_call = None
        self.rpc_data = []

    def table(self, name):
        return FakeQuery(self.tables.get(name, []), self.inserted)

    def rpc(self, name, params):
        self.rpc_call = (name, params)
        return SimpleNamespace(execute=lambda: SimpleNamespace(data=self.rpc_data))


def test_leader_can_create_expense_only_for_own_department():
    db = FakeDB(departments=[{"id": str(DEPARTMENT), "club_id": str(CLUB)}])
    user = make_leader(CLUB, DEPARTMENT)
    body = ExpenseCreate(
        department_id=DEPARTMENT,
        title="Printing",
        amount="12.50",
        incurred_at=date(2026, 12, 1),
    )

    result = create_expense(CLUB, body, user, db)

    assert result["department_id"] == str(DEPARTMENT)
    assert result["recorded_by_account_id"] == str(user.account_id)

    with pytest.raises(HTTPException) as error:
        create_expense(
            CLUB,
            body.model_copy(update={"department_id": OTHER_DEPARTMENT}),
            make_leader(CLUB, DEPARTMENT),
            db,
        )
    assert error.value.status_code == 403


def test_foreign_club_is_blocked_before_finance_query():
    db = FakeDB()
    body = ExpenseCreate(department_id=DEPARTMENT, title="Printing", amount="12.50")

    with pytest.raises(HTTPException) as error:
        create_expense(CLUB, body, make_admin(OTHER_CLUB), db)
    assert error.value.status_code == 403
    assert db.inserted == []


def test_admin_only_can_create_income():
    db = FakeDB()
    body = IncomeCreate(source="donation", title="Gift", amount="25.00")

    with pytest.raises(HTTPException) as error:
        create_income(CLUB, body, make_leader(CLUB, DEPARTMENT), db)
    assert error.value.status_code == 403
    assert db.inserted == []


def test_admin_can_create_income_and_event_sets_department():
    event_id = uuid4()
    user = make_admin(CLUB)
    db = FakeDB(
        events=[
            {
                "id": str(event_id),
                "club_id": str(CLUB),
                "department_id": str(DEPARTMENT),
            }
        ],
        departments=[{"id": str(DEPARTMENT), "club_id": str(CLUB)}],
    )
    body = IncomeCreate(
        event_id=event_id,
        source="event_revenue",
        title="Ticket sales",
        amount="125.00",
    )

    result = create_income(CLUB, body, user, db)

    assert result["department_id"] == str(DEPARTMENT)
    assert result["recorded_by_account_id"] == str(user.account_id)


def test_leader_expense_list_is_scoped_to_own_department():
    db = FakeDB(
        expenses=[
            {"id": "own", "club_id": str(CLUB), "department_id": str(DEPARTMENT)},
            {"id": "other", "club_id": str(CLUB), "department_id": str(OTHER_DEPARTMENT)},
        ]
    )

    rows = list_expenses(
        CLUB,
        date_from=None,
        date_to=None,
        user=make_leader(CLUB, DEPARTMENT),
        db=db,
    )

    assert [row["id"] for row in rows] == ["own"]


def test_leader_cannot_request_another_departments_expenses():
    with pytest.raises(HTTPException) as error:
        list_expenses(
            CLUB,
            department_id=OTHER_DEPARTMENT,
            date_from=None,
            date_to=None,
            user=make_leader(CLUB, DEPARTMENT),
            db=FakeDB(),
        )
    assert error.value.status_code == 403


def test_admin_summary_requests_club_totals():
    db = FakeDB()
    db.rpc_data = [
        {
            "allocated_funding": 36000,
            "event_budget": 7500,
            "income": 35750,
            "spent": 2290,
            "profit": 33460,
        }
    ]

    summary = get_finance_summary(CLUB, make_admin(CLUB), db)

    assert summary.profit == 33460
    assert db.rpc_call == (
        "finance_summary",
        {"p_club_id": str(CLUB), "p_department_id": None},
    )


def test_leader_summary_requests_only_own_department():
    db = FakeDB()
    db.rpc_data = [
        {
            "allocated_funding": None,
            "event_budget": 1800,
            "income": 1250,
            "spent": 950,
            "profit": 300,
        }
    ]

    summary = get_finance_summary(CLUB, make_leader(CLUB, DEPARTMENT), db)

    assert summary.allocated_funding is None
    assert db.rpc_call == (
        "finance_summary",
        {"p_club_id": str(CLUB), "p_department_id": str(DEPARTMENT)},
    )
