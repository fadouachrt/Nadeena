"""Request and response shapes for the authentication API."""

import re
from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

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
                    "access_token": ("paste-the-access-token-from-the-recovery-link"),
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


# Mirrors the role/position pairs allowed by the `club_invites` table check:
# admins never belong to a department, department managers always do.
ADMIN_POSITIONS: tuple[str, ...] = ("president", "vice_president", "general_secretary")
DEPARTMENT_LEADER_POSITIONS: tuple[str, ...] = ("department_leader", "co_manager")

# Invite lifetime bounds: 7 days by default, at most 30 days.
DEFAULT_INVITE_EXPIRES_IN_HOURS = 168
MAX_INVITE_EXPIRES_IN_HOURS = 720

InviteStatus = Literal["active", "used", "expired"]


class CreateInviteRequest(BaseModel):
    """Body of POST /clubs/{club_id}/invites (Admin only).

    The role and position describe the account the invitee will receive;
    they are fixed here by the inviting admin and cannot be changed at
    redeem time.

        CreateInviteRequest(
            target_role="admin",
            target_position="general_secretary",
        )
    """

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "target_role": "admin",
                    "target_position": "general_secretary",
                },
                {
                    "target_role": "department_leader",
                    "target_position": "co_manager",
                    "department_id": "00000000-0000-0000-0000-000000000000",
                    "expires_in_hours": 72,
                },
            ]
        }
    )

    target_role: Role
    target_position: ClubPosition
    department_id: UUID | None = None
    expires_in_hours: int = Field(
        default=DEFAULT_INVITE_EXPIRES_IN_HOURS, ge=1, le=MAX_INVITE_EXPIRES_IN_HOURS
    )

    @model_validator(mode="after")
    def check_role_position_department(self) -> "CreateInviteRequest":
        """Match the invite table check: admin roles have no department,
        department-leader roles must name one."""
        if self.target_role == "admin":
            if self.target_position not in ADMIN_POSITIONS:
                raise ValueError("Admin invites must use an admin position")
            if self.department_id is not None:
                raise ValueError("Admin invites cannot have a department")
        else:
            if self.target_position not in DEPARTMENT_LEADER_POSITIONS:
                raise ValueError("Department leader invites must use a department position")
            if self.department_id is None:
                raise ValueError("Department leader invites must have a department")
        return self


class CreateInviteResponse(BaseModel):
    """Result of creating an invite: the one-time link to share with the invitee."""

    invite_id: UUID
    club_id: UUID
    invite_url: str
    invite_code: str
    target_role: Role
    target_position: ClubPosition
    department_id: UUID | None
    expires_at: datetime


class InvitationListItemResponse(BaseModel):
    """One pending invite in GET /clubs/{club_id}/invites.

    The shareable link cannot be shown again (only its hash is stored);
    `invite_code` is the reference an admin can recognize the invite by.
    """

    invite_id: UUID
    invite_code: str
    target_role: Role
    target_position: ClubPosition
    department_id: UUID | None
    department_name: str | None
    created_by_account_id: UUID | None
    created_by_name: str | None
    created_at: datetime
    expires_at: datetime


class InvitePreviewResponse(BaseModel):
    """What the invite landing page shows before the joiner signs up or logs in."""

    club_name: str
    target_role: Role
    target_position: ClubPosition
    department_name: str | None
    expires_at: datetime
    status: InviteStatus


class RedeemInviteRequest(BaseModel):
    """Body of POST /auth/invites/redeem.

    The token identifies the invite; the email/password either create a new
    auth account or prove ownership of an existing one. Role, position and
    department deliberately are not fields here: they always come from the
    invite row.

        RedeemInviteRequest(
            invite_token="paste-the-token-from-the-invite-link",
            full_name="Omar Haddad",
            email="omar@university.edu",
            password="StrongPass1!",
        )
    """

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "invite_token": "paste-the-token-from-the-invite-link",
                    "full_name": "Omar Haddad",
                    "email": "omar@university.edu",
                    "password": "StrongPass1!",
                }
            ]
        }
    )

    invite_token: str = Field(min_length=1, max_length=512)
    full_name: str = Field(min_length=1, max_length=150)
    email: str = Field(min_length=3, max_length=255, pattern=EMAIL_PATTERN)
    password: str = Field(min_length=8, max_length=72)

    @field_validator("password")
    @classmethod
    def check_password_strength(cls, value: str) -> str:
        """Apply the same password rules as registration."""
        return validate_password_strength(value)


class RedeemInviteResponse(BaseModel):
    """Result of redeeming an invite: the invitee's new club account.

    Like registration, no session tokens are returned; the client sends the
    user to the normal login screen afterwards.
    """

    user_id: UUID
    club_id: UUID
    account_id: UUID
    roster_member_id: UUID
    role: Role
    position: ClubPosition
    email: str
    full_name: str
