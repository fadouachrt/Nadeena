"""Request and response shapes for the members directory API."""

from datetime import date
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict

MemberRole = Literal["admin", "department_leader", "member"]


class MemberResponse(BaseModel):
    """Member fields returned by the directory endpoints."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "id": "3f5d0d36-1c3a-4f5e-9b8a-2d4c6e8a0b12",
                    "club_id": "7a1c2e4d-5b6a-4c3d-8e9f-0a1b2c3d4e5f",
                    "department_id": "9b8a7c6d-5e4f-4a3b-2c1d-0e9f8a7b6c5d",
                    "department_name": "Engineering",
                    "account_id": None,
                    "full_name": "Alex Morgan",
                    "email": "alex.morgan@alder.edu",
                    "role": "member",
                    "position": None,
                    "joined_at": "2026-09-04",
                }
            ]
        }
    )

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


class MemberListResponse(BaseModel):
    """One page of members, with the total number of matching members."""

    items: list[MemberResponse]
    total: int
    limit: int
    offset: int
