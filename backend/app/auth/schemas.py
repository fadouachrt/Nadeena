"""Request and response shapes for the authentication API."""

import re
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

# Same choices as the `club_position` enum that an Admin may hold.
AdminPosition = Literal["president", "vice_president", "general_secretary"]

# Basic email shape check; Supabase Auth performs the final validation.
EMAIL_PATTERN = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"


class RegisterRequest(BaseModel):
    """Public body of POST /auth/register.
    Example:

        RegisterRequest(
            club_name="Atlas University Club",
            club_description="Student activities club.",
            position="president",
            full_name="Ines Berrada",
            email="ines@university.edu",
            password="StrongPass1!",
        )
    """

    club_name: str = Field(min_length=1, max_length=150)
    club_description: str | None = Field(default=None, max_length=2000)
    position: AdminPosition = "president"
    full_name: str = Field(min_length=1, max_length=150)
    email: str = Field(min_length=3, max_length=255, pattern=EMAIL_PATTERN)
    password: str = Field(min_length=8, max_length=72)

    @field_validator("password")
    @classmethod
    def check_password_strength(cls, value: str) -> str:
        """Match the password checklist shown on the registration screen."""
        if not re.search(r"[A-Z]", value):
            raise ValueError("Password must contain an uppercase letter")
        if not re.search(r"\d", value):
            raise ValueError("Password must contain a number")
        if not re.search(r"[^A-Za-z0-9]", value):
            raise ValueError("Password must contain a symbol")
        return value


class RegisterResponse(BaseModel):
    """Result of creating a new club and its first Admin account."""

    user_id: UUID
    club_id: UUID
    account_id: UUID
    roster_member_id: UUID
    role: Literal["admin"]
    position: AdminPosition
    email: str
    full_name: str
