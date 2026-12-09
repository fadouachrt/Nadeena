"""Supabase access for registration.

Every Supabase-specific detail lives here: the auth admin calls, the RPC call,
the raw response shape, and the mapping from Supabase errors to
`AuthServiceError`. The registration service only sees typed results.
"""

from contextlib import suppress

from supabase import Client

from app.auth.errors import AuthServiceError
from app.auth.models import CreatedClub
from app.auth.schemas import RegisterRequest

# Supabase Auth error codes that mean the email is already taken.
EMAIL_CONFLICT_CODES = {"email_exists", "user_already_exists"}


class RegistrationRepository:
    """Create and roll back the records needed for a new club Admin.

    Example:
        repository = RegistrationRepository(db)
        user_id = repository.create_auth_user("ines@university.edu", "StrongPass1!")
        club = repository.create_club_admin(user_id, payload)
    """

    def __init__(self, db: Client) -> None:
        """Use the existing Supabase client (service role key)."""
        self.db = db

    def create_auth_user(self, email: str, password: str) -> str:
        """Create the Supabase Auth credential and return its user ID."""
        try:
            response = self.db.auth.admin.create_user(
                {
                    "email": email,
                    "password": password,
                    # Registration expects a working account right away.
                    "email_confirm": True,
                }
            )
        except Exception as exc:
            if getattr(exc, "code", None) in EMAIL_CONFLICT_CODES:
                raise AuthServiceError(
                    409, "An account with this email already exists"
                ) from exc
            raise AuthServiceError(
                400, "Could not create the account with this email"
            ) from exc
        return str(response.user.id)

    def create_club_admin(
        self, user_id: str, payload: RegisterRequest
    ) -> CreatedClub:
        """Run the database function that creates the club and Admin rows."""
        try:
            response = self.db.rpc(
                "register_club_admin",
                {
                    "p_user_id": user_id,
                    "p_full_name": payload.full_name,
                    "p_email": payload.email,
                    "p_club_name": payload.club_name,
                    "p_club_description": payload.club_description,
                    "p_position": payload.position,
                },
            ).execute()
        except Exception as exc:
            raise AuthServiceError(500, "Could not create the club account") from exc

        rows: object = response.data
        if not isinstance(rows, list) or not rows:
            raise AuthServiceError(500, "Could not create the club account")

        row: object = rows[0]
        if not isinstance(row, dict):
            raise AuthServiceError(500, "Could not create the club account")
        return CreatedClub.model_validate(row)

    def delete_auth_user(self, user_id: str) -> None:
        """Delete the auth credential when club creation failed.

        Deleting is best-effort: if it fails, the original registration error
        is still the one that should reach the caller.
        """
        with suppress(Exception):
            self.db.auth.admin.delete_user(user_id)
