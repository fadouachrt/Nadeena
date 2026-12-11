"""Supabase access for authentication (register, login, password reset).

A single repository handles club admin creation, password sign-in, and the
Supabase Auth calls used by password recovery. The service layer only sees
typed results and business errors.
"""

from contextlib import suppress
from typing import Any, cast
from uuid import UUID

from pydantic import ValidationError
from supabase import Client

from app.auth.errors import AuthServiceError
from app.auth.models import CreatedClub, LoginResult
from app.auth.schemas import ClubPosition, RegisterRequest


class AuthRepository:
    """Handle authentication flows via Supabase.

    Example:
        repository = AuthRepository(db, auth_db)
        repository.register("ines@university.edu", "StrongPass1!", payload)
        repository.login("ines@university.edu", "StrongPass1!")
        repository.send_password_reset_email("ines@university.edu", redirect_url)
        repository.reset_password(access_token, "NewStrongPass1!")
    """

    def __init__(self, db: Client, auth_db: Client | None = None) -> None:
        """Use the service client for data and the auth client for recovery.

        `auth_db` is optional so existing tests and callers can keep building
        the repository with one client. When omitted, both roles use `db`.
        """
        self.db = db
        self.auth_db = auth_db or db

    def create_auth_user(self, email: str, password: str) -> str:
        """Create the Supabase Auth credential and return its user ID."""
        try:
            response = self.db.auth.admin.create_user(
                {
                    "email": email,
                    "password": password,
                    "email_confirm": True,
                }
            )
        except Exception as exc:
            if getattr(exc, "code", None) in {"email_exists", "user_already_exists"}:
                raise AuthServiceError(
                    409, "An account with this email already exists"
                ) from exc
            raise AuthServiceError(
                400, "Could not create the account with this email"
            ) from exc
        return str(response.user.id)

    def create_club_admin(self, user_id: str, payload: RegisterRequest) -> CreatedClub:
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
        """Delete the auth credential when club creation failed (best-effort)."""
        with suppress(Exception):
            self.db.auth.admin.delete_user(user_id)

    def send_password_reset_email(self, email: str, redirect_to: str) -> None:
        """Ask Supabase Auth to email a password recovery link.

        The response deliberately stays generic: the caller must not learn
        whether the email belongs to an account.
        """
        try:
            self.auth_db.auth.reset_password_for_email(
                email,
                {"redirect_to": redirect_to},
            )
        except Exception as exc:
            if getattr(exc, "code", None) in {"user_not_found"}:
                return
            if getattr(exc, "status", None) == 429:
                raise AuthServiceError(
                    429, "Too many reset requests. Try again later."
                ) from exc
            raise AuthServiceError(500, "Could not send the reset email") from exc

    def reset_password(self, access_token: str, new_password: str) -> None:
        """Validate a recovery access token and set the new password.

        Supabase issues the token when the user opens the recovery link. The
        admin update is safe here because the token already proves ownership of
        the email address.
        """
        try:
            response = self.db.auth.get_user(access_token)
        except Exception as exc:
            raise AuthServiceError(400, "Reset link is invalid or has expired") from exc

        user = response.user if response is not None else None
        if user is None:
            raise AuthServiceError(400, "Reset link is invalid or has expired")

        try:
            self.db.auth.admin.update_user_by_id(
                str(user.id),
                {"password": new_password},
            )
        except Exception as exc:
            raise AuthServiceError(500, "Could not update the password") from exc

    def authenticate(self, email: str, password: str) -> LoginResult:
        """Validate the password, then load the user's club account details."""
        try:
            auth_response = self.db.auth.sign_in_with_password(
                {"email": email, "password": password}
            )
        except Exception as exc:
            if getattr(exc, "code", None) == "email_not_confirmed":
                raise AuthServiceError(403, "Email address is not confirmed") from exc
            raise AuthServiceError(401, "Invalid email or password") from exc

        user = auth_response.user
        session = auth_response.session
        if user is None or user.email is None or session is None:
            raise AuthServiceError(401, "Invalid email or password")

        accounts = self._load_accounts(str(user.id))
        if not accounts:
            raise AuthServiceError(403, "No club account is linked to this user")
        if len(accounts) > 1:
            raise AuthServiceError(409, "Multiple club accounts are not supported yet")

        account = accounts[0]
        account_id = str(account["id"])
        club_id = str(account["club_id"])
        full_name = self._load_full_name(str(user.id))
        department_id = self._load_department_id(account_id, club_id)

        try:
            return LoginResult(
                user_id=UUID(str(user.id)),
                account_id=UUID(account_id),
                club_id=UUID(club_id),
                role=account["role"],
                position=cast(ClubPosition, account["position"]),
                department_id=department_id,
                full_name=full_name,
                email=user.email,
                access_token=session.access_token,
                refresh_token=session.refresh_token,
                token_type=session.token_type,
                expires_in=session.expires_in,
                expires_at=session.expires_at,
            )
        except (TypeError, ValueError, ValidationError) as exc:
            raise AuthServiceError(500, "Could not load the club account") from exc

    def _load_accounts(self, user_id: str) -> list[dict[str, Any]]:
        """Load every club account linked to the authenticated user."""
        try:
            data: object = (
                self.db.table("accounts")
                .select("id, club_id, role, position")
                .eq("user_id", user_id)
                .execute()
                .data
            )
        except Exception as exc:
            raise AuthServiceError(500, "Could not load the club account") from exc
        return self._rows(data, "Could not load the club account")

    def _load_full_name(self, user_id: str) -> str:
        """Read the profile name that registration stored in `users`."""
        try:
            data: object = (
                self.db.table("users")
                .select("full_name")
                .eq("id", user_id)
                .execute()
                .data
            )
        except Exception as exc:
            raise AuthServiceError(500, "Could not load the user profile") from exc

        rows = self._rows(data, "Could not load the user profile")
        if not rows:
            raise AuthServiceError(500, "Could not load the user profile")

        full_name = rows[0].get("full_name")
        if not isinstance(full_name, str) or not full_name:
            raise AuthServiceError(500, "Could not load the user profile")
        return full_name

    def _load_department_id(self, account_id: str, club_id: str) -> UUID | None:
        """Read the department from the roster row linked to the account."""
        try:
            data: object = (
                self.db.table("roster_members")
                .select("department_id")
                .eq("account_id", account_id)
                .eq("club_id", club_id)
                .execute()
                .data
            )
        except Exception as exc:
            raise AuthServiceError(500, "Could not load the club account") from exc

        rows = self._rows(data, "Could not load the club account")
        if not rows:
            return None

        department_id = rows[0].get("department_id")
        if department_id is None:
            return None
        try:
            return UUID(str(department_id))
        except ValueError as exc:
            raise AuthServiceError(500, "Could not load the club account") from exc

    @staticmethod
    def _rows(data: object, message: str) -> list[dict[str, Any]]:
        """Check that Supabase returned a list of row dictionaries."""
        if not isinstance(data, list):
            raise AuthServiceError(500, message)
        rows: list[dict[str, Any]] = []
        for row in data:
            if not isinstance(row, dict):
                raise AuthServiceError(500, message)
            rows.append(cast(dict[str, Any], row))
        return rows
