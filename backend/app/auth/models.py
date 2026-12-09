"""Domain models shared by the auth services and repositories."""

from uuid import UUID

from pydantic import BaseModel


class CreatedClub(BaseModel):
    """Result of the `register_club_admin` database function.

    These are the four rows created together for a brand-new club: the user
    profile, the club, the Admin account, and the linked roster member.
    """

    user_id: UUID
    club_id: UUID
    account_id: UUID
    roster_member_id: UUID
