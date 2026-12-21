from dataclasses import dataclass
from typing import Literal
from uuid import UUID, uuid4

from backend.app.departments.deps import CurrentUser

Role = Literal["admin", "department_leader"]


@dataclass(frozen=True)
class TestClub:
    id: UUID


def make_club() -> TestClub:
    return TestClub(id=uuid4())


def make_user(
    club_id: UUID,
    role: Role,
    department_id: UUID | None = None,
) -> CurrentUser:
    return CurrentUser(
        account_id=uuid4(),
        club_id=club_id,
        role=role,
        department_id=department_id,
    )


def make_admin(club_id: UUID) -> CurrentUser:
    return make_user(club_id, role="admin")


def make_leader(club_id: UUID, department_id: UUID) -> CurrentUser:
    return make_user(
        club_id,
        role="department_leader",
        department_id=department_id,
    )
