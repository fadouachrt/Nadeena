"""Request and response shapes for the authentication API."""

import re
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.auth.account_context import Role

# Same choices as the `club_position` enum that an Admin may hold.
AdminPosition = Literal["president", "vice_president", "general_secretary"]

# Every position stored in `accounts.position` for a logged-in manager.
ClubPosition = Literal[
    "president",
    "vice_president",
    "general_secretary",
    "department_leader",
    "co_manager",
]

# Basic email shape check; Supabase Auth performs the final validation.
EMAIL_PATTERN = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"


def validate_password_strength(value: str) -> str:
    """Enforce the password checklist shared by registration and password reset.

    The rules are: at least one uppercase letter, one number, and one symbol.
    The minimum length is enforced by the Pydantic field on each request.

    Example:
        validate_password_strength("StrongPass1!")  # returns "StrongPass1!"
        validate_password_strength("weakpass")      # raises ValueError
    """
    if not re.search(r"[A-Z]", value):
        raise ValueError("Password must contain an uppercase letter")
    if not re.search(r"\d", value):
        raise ValueError("Password must contain a number")
    if not re.search(r"[^A-Za-z0-9]", value):
        raise ValueError("Password must contain a symbol")
    return value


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

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "club_name": "Atlas University Club",
                    "club_description": "Student activities club.",
                    "position": "president",
                    "full_name": "Ines Berrada",
                    "email": "ines@university.edu",
                    "password": "StrongPass1!",
                }
            ]
        }
    )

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
        return validate_password_strength(value)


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


class LoginRequest(BaseModel):
    """Public body of POST /auth/login.

    Example:
        LoginRequest(email="ines@university.edu", password="StrongPass1!")
    """

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "email": "ines@university.edu",
                    "password": "StrongPass1!",
                }
            ]
        }
    )

    email: str = Field(min_length=3, max_length=255, pattern=EMAIL_PATTERN)
    password: str = Field(min_length=1, max_length=72)


class ForgotPasswordRequest(BaseModel):
    """Public body of POST /auth/forgot-password.

    Example:
        ForgotPasswordRequest(email="ines@university.edu")
    """

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "email": "ines@university.edu",
                }
            ]
        }
    )

    email: str = Field(min_length=3, max_length=255, pattern=EMAIL_PATTERN)


class ResetPasswordRequest(BaseModel):
    """Public body of POST /auth/reset-password.

    The access token comes from the Supabase recovery link. The password uses
    the same rules as registration.

    Example:
        ResetPasswordRequest(
            access_token="eyJhbGciOi...",
            password="NewStrongPass1!",
        )
    """

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "access_token": (
                        "paste-the-access-token-from-the-recovery-link"
                    ),
                    "password": "NewStrongPass1!",
                }
            ]
        }
    )

    access_token: str = Field(min_length=1, max_length=4096)
    password: str = Field(min_length=8, max_length=72)

    @field_validator("password")
    @classmethod
    def check_password_strength(cls, value: str) -> str:
        """Apply the same password rules as registration."""
        return validate_password_strength(value)


class MessageResponse(BaseModel):
    """Small confirmation body used by the password recovery endpoints."""

    message: str


class AuthSession(BaseModel):
    """Supabase tokens the browser needs to keep the user signed in."""

    access_token: str
    refresh_token: str
    token_type: str
    expires_in: int
    expires_at: int | None


class LoginResponse(BaseModel):
    """Account details and tokens returned after a successful login."""

    user_id: UUID
    account_id: UUID
    club_id: UUID
    role: Role
    position: ClubPosition
    department_id: UUID | None
    full_name: str
    email: str
    session: AuthSession
