"""Domain models shared by the auth services and repositories."""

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
