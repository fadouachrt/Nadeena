"""Domain models shared by the auth services and repositories."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel

from app.auth.account_context import Role
from app.auth.schemas import ClubPosition


class CreatedClub(BaseModel):
    """Result of the `register_club_admin` database function.

    These are the four rows created together for a brand-new club: the user
    profile, the club, the Admin account, and the linked roster member.
    """

    user_id: UUID
    club_id: UUID
    account_id: UUID
    roster_member_id: UUID


class LoginResult(BaseModel):
    """Authenticated user, their single club account, and Supabase tokens.

    The repository returns this typed result so the service does not need to
    understand raw Supabase auth responses or table rows.
    """

    user_id: UUID
    account_id: UUID
    club_id: UUID
    role: Role
    position: ClubPosition
    department_id: UUID | None
    full_name: str
    email: str
    access_token: str
    refresh_token: str
    token_type: str
    expires_in: int
    expires_at: int | None


class CreatedInvite(BaseModel):
    """A newly created invite, including the raw token for the shareable link.

    Only the token's hash is stored in `club_invites.invite_token`; the raw
    value exists solely here so the service can build the one-time URL.
    """

    invite_id: UUID
    club_id: UUID
    invite_token: str
    invite_code: str
    target_role: Role
    target_position: ClubPosition
    department_id: UUID | None
    expires_at: datetime


class InviteLookup(BaseModel):
    """An invite row joined with its club and department names, for preview."""

    invite_id: UUID
    club_id: UUID
    club_name: str
    department_id: UUID | None
    department_name: str | None
    target_role: Role
    target_position: ClubPosition
    expires_at: datetime
    used_at: datetime | None


class InviteSummary(BaseModel):
    """One pending invite row enriched with department and creator names."""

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


class AuthenticatedUser(BaseModel):
    """Result of create-or-authenticate during invite redemption.

    `created` tells the service whether rolling back a failed redeem may
    delete this auth user (only safe for a user created by this request).
    """

    user_id: UUID
    email: str
    created: bool


class RedeemedClub(BaseModel):
    """Result of the `redeem_club_invite` database function."""

    user_id: UUID
    club_id: UUID
    account_id: UUID
    roster_member_id: UUID
    role: Role
    position: ClubPosition
    full_name: str
