"""Internal domain models for the members feature.

These are validated repository results, not API request bodies. Keeping them
separate from ``schemas.py`` means the service layer never handles raw
Supabase rows, department lookups, or account lookups.
"""

from datetime import date
from typing import Literal
from uuid import UUID

from pydantic import BaseModel

MemberRole = Literal["admin", "department_leader", "member"]


class MemberRecord(BaseModel):
    """One club member, enriched with department and account information.

    ``role`` is the effective role: the linked account's role, or ``"member"``
    for a roster member without an account (as in the ``member_roles`` view).
    """

    id: UUID
    club_id: UUID
    department_id: UUID | None
    department_name: str | None
    account_id: UUID | None
    full_name: str
    email: str | None
    role: MemberRole
    position: str | None
    joined_at: date
