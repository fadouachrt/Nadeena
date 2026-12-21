"""Authentication business logic: register, login, and password recovery.

Each method delegates Supabase work to a single repository. Registration has two
steps that cannot share a database transaction across services:

1. Supabase Auth creates the credential (email + password).
2. The `register_club_admin` SQL function creates the club, user profile,
   account, and roster member together.

If step 2 fails, step 1 is rolled back so no auth user is left without a club.
Login validates the password, then loads the user's single club account.
Password recovery asks Supabase to email a link and then updates the password
after the recovery token is validated.
"""

from app.auth.errors import AuthServiceError
from app.auth.repository import AuthRepository
from app.auth.schemas import (
    AuthSession,
    LoginRequest,
    LoginResponse,
    RegisterRequest,
    RegisterResponse,
)


class AuthService:
    """Register clubs, log managers in, and recover passwords.

    Example:
        service = AuthService(auth_repository)
        service.register(RegisterRequest(...))
        service.login(LoginRequest(...))
        service.forgot_password("ines@university.edu", redirect_url)
        service.reset_password(access_token, "NewStrongPass1!")

    """

    def __init__(
        self,
        auth_repository: AuthRepository,
    ) -> None:
        """Use the single repository that talks to Supabase.

        Args:
            auth_repository: Repository that owns the Supabase auth work.

        """
        self.auth_repository = auth_repository

    def register(self, payload: RegisterRequest) -> RegisterResponse:
        """Create the auth credential, then the club and Admin records.

        If club creation fails, the newly created auth credential is deleted so
        the user can try to register again.

        Args:
            payload: Validated registration details from the public endpoint.

        Raises:
            AuthServiceError: When Supabase Auth or club creation fails.

        Returns:
            The newly created club account without any session tokens.

        """
        user_id = self.auth_repository.create_auth_user(payload.email, payload.password)

        try:
            club = self.auth_repository.create_club_admin(user_id, payload)
        except Exception:
            self.auth_repository.delete_auth_user(user_id)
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

    def login(self, payload: LoginRequest) -> LoginResponse:
        """Authenticate the user and return their account plus Supabase tokens.

        Args:
            payload: Validated email and password from the login screen.

        Raises:
            AuthServiceError: When the credentials are invalid or no single
                club account is linked to the user.

        Returns:
            Account details with access and refresh tokens.

        """
        result = self.auth_repository.authenticate(payload.email, payload.password)
        return LoginResponse(
            user_id=result.user_id,
            account_id=result.account_id,
            club_id=result.club_id,
            role=result.role,
            position=result.position,
            department_id=result.department_id,
            full_name=result.full_name,
            email=result.email,
            session=AuthSession(
                access_token=result.access_token,
                refresh_token=result.refresh_token,
                token_type=result.token_type,
                expires_in=result.expires_in,
                expires_at=result.expires_at,
            ),
        )

    def forgot_password(self, email: str, redirect_to: str) -> None:
        """Ask Supabase to send the recovery link.

        The caller should always return a generic success message so the
        endpoint does not reveal whether the email is registered.

        Args:
            email: Address entered on the forgot-password screen.
            redirect_to: Frontend URL that receives the recovery token.

        Raises:
            AuthServiceError: When Supabase cannot send the recovery email.

        """
        self.auth_repository.send_password_reset_email(email, redirect_to)

    def reset_password(self, access_token: str, new_password: str) -> None:
        """Validate the recovery token and replace the user's password.

        Args:
            access_token: Token extracted from the Supabase recovery link.
            new_password: Validated replacement password.

        Raises:
            AuthServiceError: When the token is invalid or the update fails.

        """
        self.auth_repository.reset_password(access_token, new_password)


__all__ = ["AuthService", "AuthServiceError"]
