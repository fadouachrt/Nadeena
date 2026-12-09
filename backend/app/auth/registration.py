"""Registration business logic: create a club and its first Admin account.

The flow has two steps that cannot share a database transaction across
services:

1. Supabase Auth creates the credential (email + password).
2. The `register_club_admin` SQL function creates the club, user profile,
   account, and roster member together.

If step 2 fails, step 1 is rolled back so no auth user is left without a club.
All Supabase details are handled by `RegistrationRepository`.
"""

from app.auth.errors import AuthServiceError
from app.auth.repository import RegistrationRepository
from app.auth.schemas import RegisterRequest, RegisterResponse


class RegistrationService:
    """Create a new club together with its first Admin account.

    Example:
        service = RegistrationService(repository)
        result = service.register(RegisterRequest(...))
    """

    def __init__(self, repository: RegistrationRepository) -> None:
        """Use the repository that talks to Supabase."""
        self.repository = repository

    def register(self, payload: RegisterRequest) -> RegisterResponse:
        """Create the auth credential, then the club and Admin records."""
        user_id = self.repository.create_auth_user(payload.email, payload.password)

        try:
            club = self.repository.create_club_admin(user_id, payload)
        except Exception:
            self.repository.delete_auth_user(user_id)
            raise

        return RegisterResponse(
            user_id=club.user_id,
            club_id=club.club_id,
            account_id=club.account_id,
            roster_member_id=club.roster_member_id,
            role="admin",
            position=payload.position,
            email=payload.email,
            full_name=payload.full_name,
        )


__all__ = ["AuthServiceError", "RegistrationService"]
