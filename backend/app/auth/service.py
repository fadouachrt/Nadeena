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

from datetime import UTC, datetime
from uuid import UUID

from app.auth.errors import AuthServiceError
from app.auth.models import InviteLookup
from app.auth.repository import AuthRepository
from app.auth.schemas import (
    AuthSession,
    CreateInviteRequest,
    CreateInviteResponse,
    InvitationListItemResponse,
    InvitePreviewResponse,
    InviteStatus,
    LoginRequest,
    LoginResponse,
    RedeemInviteRequest,
    RedeemInviteResponse,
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

    def create_invite(
        self,
        club_id: UUID,
        creator_account_id: UUID,
        payload: CreateInviteRequest,
        frontend_url: str,
    ) -> CreateInviteResponse:
        """Create a single-use invite link for an existing club.

        The router has already resolved the caller and required an Admin of
        this club; `creator_account_id` is that admin's account. The raw
        token is only visible here, in the returned one-time URL.

        Args:
            club_id: Club the invitee will join.
            creator_account_id: Account of the inviting admin.
            payload: Target role/position, department, and lifetime.
            frontend_url: Base URL of the frontend join page.

        Raises:
            AuthServiceError: When the invite cannot be stored.

        Returns:
            The invite details with the shareable URL.

        """
        created = self.auth_repository.create_invite(str(club_id), str(creator_account_id), payload)
        return CreateInviteResponse(
            invite_id=created.invite_id,
            club_id=created.club_id,
            invite_url=f"{frontend_url.rstrip('/')}/join?token={created.invite_token}",
            invite_code=created.invite_code,
            target_role=created.target_role,
            target_position=created.target_position,
            department_id=created.department_id,
            expires_at=created.expires_at,
        )

    def preview_invite(self, invite_token: str) -> InvitePreviewResponse:
        """Describe an invite for the landing page without consuming it.

        Args:
            invite_token: Raw token from the invite URL.

        Raises:
            AuthServiceError: 404 when the token matches no invite.

        Returns:
            Club/role/department display data and the derived status.

        """
        invite = self.auth_repository.get_invite_by_token(invite_token)
        return InvitePreviewResponse(
            club_name=invite.club_name,
            target_role=invite.target_role,
            target_position=invite.target_position,
            department_name=invite.department_name,
            expires_at=invite.expires_at,
            status=self._invite_status(invite),
        )

    def list_pending_invites(self, club_id: UUID) -> list[InvitationListItemResponse]:
        """List the club's pending invites (unused and unexpired), newest first.

        The router has already required an Admin of this club. Links cannot
        be re-shown (only token hashes are stored), so each item carries the
        invite code as its reference.

        Args:
            club_id: Club whose pending invites to list.

        Raises:
            AuthServiceError: When the invites cannot be loaded.

        Returns:
            Pending invite summaries for display in the invitations tab.

        """
        summaries = self.auth_repository.list_pending_invites(str(club_id))
        return [
            InvitationListItemResponse(
                invite_id=summary.invite_id,
                invite_code=summary.invite_code,
                target_role=summary.target_role,
                target_position=summary.target_position,
                department_id=summary.department_id,
                department_name=summary.department_name,
                created_by_account_id=summary.created_by_account_id,
                created_by_name=summary.created_by_name,
                created_at=summary.created_at,
                expires_at=summary.expires_at,
            )
            for summary in summaries
        ]

    def revoke_invite(self, club_id: UUID, invite_id: UUID) -> None:
        """Revoke a pending invite by expiring it immediately.

        Args:
            club_id: Club that owns the invite.
            invite_id: Invite to revoke.

        Raises:
            AuthServiceError: 404 when the invite is not in this club;
                409 when it is already used or expired.

        """
        self.auth_repository.revoke_invite(str(club_id), str(invite_id))

    def redeem_invite(self, payload: RedeemInviteRequest) -> RedeemInviteResponse:
        """Join the club named by a single-use invite token.

        The invite is re-validated before any auth user is created, then the
        email/password either creates a new auth account or proves an
        existing one. The redeem transaction creates the account and roster
        rows from the invite's own role/position/department and consumes
        the invite; if it fails, a just-created auth user is deleted again
        (mirroring `register`) while an existing user is left untouched.

        Args:
            payload: Invite token plus name, email and password.

        Raises:
            AuthServiceError: 404/410 for an unknown, expired or used
                invite; 401 for an existing email with a wrong password;
                409 when the user already belongs to a club.

        Returns:
            The invitee's new club account, without session tokens.

        """
        invite = self.auth_repository.get_invite_by_token(payload.invite_token)
        status = self._invite_status(invite)
        if status == "used":
            raise AuthServiceError(410, "Invite has already been used")
        if status == "expired":
            raise AuthServiceError(410, "Invite has expired")

        user = self.auth_repository.create_or_authenticate_user(payload.email, payload.password)
        try:
            redeemed = self.auth_repository.redeem_invite(
                payload.invite_token, user, payload.full_name
            )
        except Exception:
            if user.created:
                self.auth_repository.delete_auth_user(str(user.user_id))
            raise

        return RedeemInviteResponse(
            user_id=redeemed.user_id,
            club_id=redeemed.club_id,
            account_id=redeemed.account_id,
            roster_member_id=redeemed.roster_member_id,
            role=redeemed.role,
            position=redeemed.position,
            email=user.email,
            full_name=redeemed.full_name,
        )

    @staticmethod
    def _invite_status(invite: InviteLookup) -> InviteStatus:
        """Derive the display status of an invite from its timestamps."""
        if invite.used_at is not None:
            return "used"
        if invite.expires_at <= datetime.now(UTC):
            return "expired"
        return "active"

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
