"""Supabase access for authentication (register, login, password reset).

A single repository handles club admin creation, password sign-in, and the
Supabase Auth calls used by password recovery. The service layer only sees
typed results and business errors.
"""

import hashlib
import secrets
from contextlib import suppress
from datetime import UTC, datetime, timedelta
from typing import Any, cast
from uuid import UUID

from pydantic import ValidationError
from supabase import Client

from app.auth.errors import AuthServiceError
from app.auth.models import (
    AuthenticatedUser,
    CreatedClub,
    CreatedInvite,
    InviteLookup,
    InviteSummary,
    LoginResult,
    RedeemedClub,
)
from app.auth.schemas import ClubPosition, CreateInviteRequest, RegisterRequest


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

        Args:
            db: Service-role client used for admin auth, RPC, and table queries.
            auth_db: Client used for public auth flows such as recovery emails.
                Defaults to ``db`` when no separate client is supplied.

        """
        self.db = db
        self.auth_db = auth_db or db

    def create_auth_user(self, email: str, password: str) -> str:
        """Create the Supabase Auth credential and return its user ID.

        Args:
            email: Address used as the Supabase login.
            password: Password accepted by Supabase Auth.

        Raises:
            AuthServiceError: 409 when the email already has an account.
            AuthServiceError: 400 when Supabase cannot create the user.

        Returns:
            The id of the created auth user.

        """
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
                raise AuthServiceError(409, "An account with this email already exists") from exc
            raise AuthServiceError(400, "Could not create the account with this email") from exc
        return str(response.user.id)

    def create_club_admin(self, user_id: str, payload: RegisterRequest) -> CreatedClub:
        """Run the database function that creates the club and Admin rows.

        Args:
            user_id: Id of the auth user that owns the Admin account.
            payload: Validated registration details from the public endpoint.

        Raises:
            AuthServiceError: 500 when the RPC call fails or returns no row.

        Returns:
            The ids and role of the newly created club account.

        """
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

    def create_or_authenticate_user(self, email: str, password: str) -> AuthenticatedUser:
        """Create the auth credential, or prove an existing one with the password.

        Invite redemption accepts both brand-new invitees and people who
        already have a Supabase Auth account (for example one left without a
        club). Creation is attempted first; only the "email already exists"
        outcome falls back to a password sign-in on the isolated auth
        client, so a wrong password for an existing email never attaches
        that identity to the invite.

        Args:
            email: Address used as the Supabase login.
            password: Password to create with, or to prove ownership with.

        Raises:
            AuthServiceError: 401 when the email belongs to an existing
                account and the password does not match it.
            AuthServiceError: 400 when Supabase cannot create the user.

        Returns:
            The authenticated user and whether this call created it.

        """
        try:
            user_id = self.create_auth_user(email, password)
            return AuthenticatedUser(user_id=UUID(user_id), email=email, created=True)
        except AuthServiceError as exc:
            if exc.status_code != 409:
                raise

        try:
            response = self.auth_db.auth.sign_in_with_password(
                {"email": email, "password": password}
            )
        except Exception as exc:
            raise AuthServiceError(401, "Invalid email or password") from exc

        user = response.user
        if user is None or user.email is None:
            raise AuthServiceError(401, "Invalid email or password")
        return AuthenticatedUser(user_id=UUID(str(user.id)), email=user.email, created=False)

    def create_invite(
        self, club_id: str, creator_account_id: str, payload: CreateInviteRequest
    ) -> CreatedInvite:
        """Insert a single-use invite and return it with the raw link token.

        Only the SHA-256 hash of the token is stored; the raw token is
        returned once so the caller can build the shareable URL. The invite
        code is a short human-reference value, not a redeem credential.

        Args:
            club_id: Club the invitee will join.
            creator_account_id: Admin account creating the invite.
            payload: Target role/position, department, and lifetime.

        Raises:
            AuthServiceError: 422 when the department is not in this club.
            AuthServiceError: 500 when the invite cannot be stored.

        Returns:
            The created invite, including the raw token for the URL.

        """
        if payload.department_id is not None:
            self._require_department_in_club(club_id, str(payload.department_id))

        expires_at = datetime.now(UTC) + timedelta(hours=payload.expires_in_hours)
        # A generated code/token colliding with an existing row is handled
        # by regenerating; every other failure is a plain 500.
        for attempt in range(3):
            invite_token = secrets.token_urlsafe(48)
            invite_code = self._generate_invite_code()
            try:
                response = (
                    self.db.table("club_invites")
                    .insert(
                        {
                            "club_id": club_id,
                            "department_id": (
                                str(payload.department_id)
                                if payload.department_id is not None
                                else None
                            ),
                            "created_by_account_id": creator_account_id,
                            "target_role": payload.target_role,
                            "target_position": payload.target_position,
                            "invite_code": invite_code,
                            "invite_token": self._hash_invite_token(invite_token),
                            "expires_at": expires_at.isoformat(),
                        }
                    )
                    .execute()
                )
            except Exception as exc:
                if attempt < 2 and self._is_unique_violation(exc):
                    continue
                raise AuthServiceError(500, "Could not create the invite") from exc

            rows = self._rows(response.data, "Could not create the invite")
            if not rows:
                raise AuthServiceError(500, "Could not create the invite")
            row = rows[0]
            try:
                return CreatedInvite(
                    invite_id=UUID(str(row["id"])),
                    club_id=UUID(str(row["club_id"])),
                    invite_token=invite_token,
                    invite_code=str(row["invite_code"]),
                    target_role=row["target_role"],
                    target_position=row["target_position"],
                    department_id=(
                        UUID(str(row["department_id"])) if row.get("department_id") else None
                    ),
                    expires_at=row["expires_at"],
                )
            except (TypeError, ValueError, ValidationError) as exc:
                raise AuthServiceError(500, "Could not create the invite") from exc

        raise AuthServiceError(500, "Could not create the invite")

    def get_invite_by_token(self, invite_token: str) -> InviteLookup:
        """Load an invite by its raw link token, with club/department names.

        Args:
            invite_token: Raw token from the invite URL (never stored raw).

        Raises:
            AuthServiceError: 404 when no invite matches this token.
            AuthServiceError: 500 when the invite data cannot be loaded.

        Returns:
            The invite details needed for preview and redeem pre-checks.

        """
        try:
            data: object = (
                self.db.table("club_invites")
                .select(
                    "id, club_id, department_id, target_role, target_position, expires_at, used_at"
                )
                .eq("invite_token", self._hash_invite_token(invite_token))
                .execute()
                .data
            )
        except Exception as exc:
            raise AuthServiceError(500, "Could not load the invite") from exc

        rows = self._rows(data, "Could not load the invite")
        if not rows:
            raise AuthServiceError(404, "Invite not found")

        row = rows[0]
        club_id = str(row["club_id"])
        department_id = row.get("department_id")
        try:
            return InviteLookup(
                invite_id=UUID(str(row["id"])),
                club_id=UUID(club_id),
                club_name=self._load_club_name(club_id),
                department_id=UUID(str(department_id)) if department_id else None,
                department_name=(
                    self._load_department_name(club_id, str(department_id))
                    if department_id
                    else None
                ),
                target_role=row["target_role"],
                target_position=row["target_position"],
                expires_at=row["expires_at"],
                used_at=row.get("used_at"),
            )
        except (TypeError, ValueError, ValidationError) as exc:
            raise AuthServiceError(500, "Could not load the invite") from exc

    def list_pending_invites(self, club_id: str) -> list[InviteSummary]:
        """Load the club's pending invites (unused and unexpired), newest first.

        Department and creator names are batch-loaded with two extra queries
        each, so the list stays O(1) round-trips regardless of invite count.
        The shareable link itself is never returned: only its hash is stored.

        Args:
            club_id: Club whose invites to list.

        Raises:
            AuthServiceError: 500 when the invites cannot be loaded.

        Returns:
            Pending invite summaries, newest first (at most 100).

        """
        now_iso = datetime.now(UTC).isoformat()
        try:
            data: object = (
                self.db.table("club_invites")
                .select(
                    "id, invite_code, department_id, created_by_account_id, "
                    "target_role, target_position, created_at, expires_at"
                )
                .eq("club_id", club_id)
                .is_("used_at", "null")
                .gt("expires_at", now_iso)
                .order("created_at", desc=True)
                .limit(100)
                .execute()
                .data
            )
        except Exception as exc:
            raise AuthServiceError(500, "Could not load the invites") from exc

        rows = self._rows(data, "Could not load the invites")
        if not rows:
            return []

        department_names = self._load_department_names(
            club_id, {str(row["department_id"]) for row in rows if row.get("department_id")}
        )
        creator_names = self._load_creator_names(
            {str(row["created_by_account_id"]) for row in rows if row.get("created_by_account_id")}
        )

        summaries: list[InviteSummary] = []
        try:
            for row in rows:
                department_id = row.get("department_id")
                creator_account_id = row.get("created_by_account_id")
                summaries.append(
                    InviteSummary(
                        invite_id=UUID(str(row["id"])),
                        invite_code=str(row["invite_code"]),
                        target_role=row["target_role"],
                        target_position=row["target_position"],
                        department_id=UUID(str(department_id)) if department_id else None,
                        department_name=(
                            department_names.get(str(department_id)) if department_id else None
                        ),
                        created_by_account_id=(
                            UUID(str(creator_account_id)) if creator_account_id else None
                        ),
                        created_by_name=(
                            creator_names.get(str(creator_account_id))
                            if creator_account_id
                            else None
                        ),
                        created_at=row["created_at"],
                        expires_at=row["expires_at"],
                    )
                )
        except (TypeError, ValueError, ValidationError) as exc:
            raise AuthServiceError(500, "Could not load the invites") from exc
        return summaries

    def revoke_invite(self, club_id: str, invite_id: str) -> None:
        """Revoke a pending invite by expiring it immediately.

        The update re-checks the pending predicate, so a redeem racing this
        revoke either lands first (making this a 409) or loses to it (the
        redeem then sees an expired invite). A revoked invite is
        indistinguishable from an expired one; pending-only listings simply
        stop showing it.

        Args:
            club_id: Club that owns the invite.
            invite_id: Invite to revoke.

        Raises:
            AuthServiceError: 404 when no invite with this id is in the club.
            AuthServiceError: 409 when the invite is already used or expired.
            AuthServiceError: 500 when the revoke cannot be stored.

        """
        now = datetime.now(UTC)
        try:
            data: object = (
                self.db.table("club_invites")
                .select("id, used_at, expires_at")
                .eq("id", invite_id)
                .eq("club_id", club_id)
                .execute()
                .data
            )
        except Exception as exc:
            raise AuthServiceError(500, "Could not revoke the invite") from exc

        rows = self._rows(data, "Could not revoke the invite")
        if not rows:
            raise AuthServiceError(404, "Invite not found")

        row = rows[0]
        try:
            expires_at = datetime.fromisoformat(str(row["expires_at"]))
        except ValueError as exc:
            raise AuthServiceError(500, "Could not revoke the invite") from exc
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=UTC)
        if row.get("used_at") is not None or expires_at <= now:
            raise AuthServiceError(409, "Invite is no longer pending")

        now_iso = now.isoformat()
        try:
            updated: object = (
                self.db.table("club_invites")
                .update({"expires_at": now_iso})
                .eq("id", invite_id)
                .eq("club_id", club_id)
                .is_("used_at", "null")
                .gt("expires_at", now_iso)
                .execute()
                .data
            )
        except Exception as exc:
            raise AuthServiceError(500, "Could not revoke the invite") from exc

        if not self._rows(updated, "Could not revoke the invite"):
            raise AuthServiceError(409, "Invite is no longer pending")

    def _load_department_names(self, club_id: str, department_ids: set[str]) -> dict[str, str]:
        """Map department ids in this club to their names (batch query)."""
        if not department_ids:
            return {}
        try:
            data: object = (
                self.db.table("departments")
                .select("id, name")
                .eq("club_id", club_id)
                .in_("id", sorted(department_ids))
                .execute()
                .data
            )
        except Exception as exc:
            raise AuthServiceError(500, "Could not load the invites") from exc

        names: dict[str, str] = {}
        for row in self._rows(data, "Could not load the invites"):
            name = row.get("name")
            if row.get("id") is not None and isinstance(name, str):
                names[str(row["id"])] = name
        return names

    def _load_creator_names(self, account_ids: set[str]) -> dict[str, str]:
        """Map creator account ids to their profile full names (batch queries)."""
        if not account_ids:
            return {}

        try:
            accounts_data: object = (
                self.db.table("accounts")
                .select("id, user_id")
                .in_("id", sorted(account_ids))
                .execute()
                .data
            )
        except Exception as exc:
            raise AuthServiceError(500, "Could not load the invites") from exc

        user_by_account: dict[str, str] = {}
        for row in self._rows(accounts_data, "Could not load the invites"):
            if row.get("id") is not None and row.get("user_id") is not None:
                user_by_account[str(row["id"])] = str(row["user_id"])
        if not user_by_account:
            return {}

        try:
            users_data: object = (
                self.db.table("users")
                .select("id, full_name")
                .in_("id", sorted(set(user_by_account.values())))
                .execute()
                .data
            )
        except Exception as exc:
            raise AuthServiceError(500, "Could not load the invites") from exc

        name_by_user: dict[str, str] = {}
        for row in self._rows(users_data, "Could not load the invites"):
            full_name = row.get("full_name")
            if row.get("id") is not None and isinstance(full_name, str):
                name_by_user[str(row["id"])] = full_name

        return {
            account_id: name_by_user[user_id]
            for account_id, user_id in user_by_account.items()
            if user_id in name_by_user
        }

    def redeem_invite(
        self, invite_token: str, user: AuthenticatedUser, full_name: str
    ) -> RedeemedClub:
        """Run the database function that joins the user via the invite.

        The invite row is authoritative for club, role, position and
        department; this call only supplies the already-authenticated user.

        Args:
            invite_token: Raw token from the invite URL (hashed here).
            user: Auth user proven by create-or-authenticate.
            full_name: Name to store if the user has no profile row yet.

        Raises:
            AuthServiceError: 404 when the invite does not exist.
            AuthServiceError: 410 when the invite is expired or already used.
            AuthServiceError: 409 when the user already belongs to a club.
            AuthServiceError: 500 when the redeem transaction fails.

        Returns:
            The new account created by the redeem transaction.

        """
        try:
            response = self.db.rpc(
                "redeem_club_invite",
                {
                    "p_invite_token_hash": self._hash_invite_token(invite_token),
                    "p_user_id": str(user.user_id),
                    "p_email": user.email,
                    "p_full_name": full_name,
                },
            ).execute()
        except Exception as exc:
            message = str(exc).upper()
            if "INVITE_NOT_FOUND" in message:
                raise AuthServiceError(404, "Invite not found") from exc
            if "INVITE_EXPIRED" in message:
                raise AuthServiceError(410, "Invite has expired") from exc
            if "INVITE_USED" in message:
                raise AuthServiceError(410, "Invite has already been used") from exc
            if "USER_ALREADY_IN_CLUB" in message:
                raise AuthServiceError(409, "User already belongs to a club") from exc
            raise AuthServiceError(500, "Could not redeem the invite") from exc

        rows_data: object = response.data
        if not isinstance(rows_data, list) or not rows_data:
            raise AuthServiceError(500, "Could not redeem the invite")

        row_data: object = rows_data[0]
        if not isinstance(row_data, dict):
            raise AuthServiceError(500, "Could not redeem the invite")
        try:
            return RedeemedClub.model_validate(row_data)
        except ValidationError as exc:
            raise AuthServiceError(500, "Could not redeem the invite") from exc

    def _require_department_in_club(self, club_id: str, department_id: str) -> None:
        """Raise 422 unless the department exists in this club."""
        try:
            data: object = (
                self.db.table("departments")
                .select("id")
                .eq("id", department_id)
                .eq("club_id", club_id)
                .execute()
                .data
            )
        except Exception as exc:
            raise AuthServiceError(500, "Could not create the invite") from exc

        if not self._rows(data, "Could not create the invite"):
            raise AuthServiceError(422, "Department does not belong to this club")

    def _load_club_name(self, club_id: str) -> str:
        """Read the club name shown on the invite preview page."""
        try:
            data: object = self.db.table("clubs").select("name").eq("id", club_id).execute().data
        except Exception as exc:
            raise AuthServiceError(500, "Could not load the invite") from exc

        rows = self._rows(data, "Could not load the invite")
        name = rows[0].get("name") if rows else None
        if not isinstance(name, str) or not name:
            raise AuthServiceError(500, "Could not load the invite")
        return name

    def _load_department_name(self, club_id: str, department_id: str) -> str:
        """Read the department name shown on the invite preview page."""
        try:
            data: object = (
                self.db.table("departments")
                .select("name")
                .eq("id", department_id)
                .eq("club_id", club_id)
                .execute()
                .data
            )
        except Exception as exc:
            raise AuthServiceError(500, "Could not load the invite") from exc

        rows = self._rows(data, "Could not load the invite")
        name = rows[0].get("name") if rows else None
        if not isinstance(name, str) or not name:
            raise AuthServiceError(500, "Could not load the invite")
        return name

    @staticmethod
    def _hash_invite_token(invite_token: str) -> str:
        """Hash a raw invite token for storage/lookup (SHA-256 hex, 64 chars)."""
        return hashlib.sha256(invite_token.encode("utf-8")).hexdigest()

    @staticmethod
    def _generate_invite_code() -> str:
        """Generate a short invite reference code without confusing characters."""
        alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
        return "".join(secrets.choice(alphabet) for _ in range(12))

    @staticmethod
    def _is_unique_violation(exc: Exception) -> bool:
        """Whether a Supabase error looks like a unique-constraint collision."""
        if getattr(exc, "code", None) == "23505":
            return True
        message = str(exc).lower()
        return "duplicate key" in message or "unique" in message

    def send_password_reset_email(self, email: str, redirect_to: str) -> None:
        """Ask Supabase Auth to email a password recovery link.

        The response deliberately stays generic: the caller must not learn
        whether the email belongs to an account.

        Args:
            email: Address entered on the forgot-password screen.
            redirect_to: Frontend URL that receives the recovery token.

        Raises:
            AuthServiceError: 429 when Supabase rate-limits the request.
            AuthServiceError: 500 when the email cannot be sent.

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
                raise AuthServiceError(429, "Too many reset requests. Try again later.") from exc
            raise AuthServiceError(500, "Could not send the reset email") from exc

    def reset_password(self, access_token: str, new_password: str) -> None:
        """Validate a recovery access token and set the new password.

        Supabase issues the token when the user opens the recovery link. The
        admin update is safe here because the token already proves ownership of
        the email address.

        Args:
            access_token: Token extracted from the Supabase recovery link.
            new_password: Replacement password supplied by the user.

        Raises:
            AuthServiceError: 400 when the recovery link is invalid or expired.
            AuthServiceError: 500 when Supabase cannot update the password.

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
        """Validate the password, then load the user's club account details.

        Args:
            email: Address entered on the login screen.
            password: Password entered on the login screen.

        Raises:
            AuthServiceError: 403 when the email address is not confirmed.
            AuthServiceError: 401 when the credentials are invalid or Supabase
                does not return a user and session.
            AuthServiceError: 403 when no club account is linked to the user.
            AuthServiceError: 409 when multiple club accounts are linked.
            AuthServiceError: 500 when the account data cannot be mapped.

        Returns:
            Account details with the Supabase session tokens.

        """
        # Sign in on the isolated auth client, never the shared service
        # client: supabase-py stores the session on the client it signs in
        # with, which would replace the service-role Authorization header
        # process-wide and break later service-role-only RPC calls.
        try:
            auth_response = self.auth_db.auth.sign_in_with_password(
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
        """Load every club account linked to the authenticated user.

        Args:
            user_id: Id of the authenticated Supabase user.

        Raises:
            AuthServiceError: 500 when the query fails or returns bad rows.

        Returns:
            Account rows with id, club_id, role, and position.

        """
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
        """Read the profile name that registration stored in `users`.

        Args:
            user_id: Id of the authenticated Supabase user.

        Raises:
            AuthServiceError: 500 when the query fails.
            AuthServiceError: 500 when no profile row is returned.
            AuthServiceError: 500 when the name is missing or empty.

        Returns:
            The user's full name.

        """
        try:
            data: object = (
                self.db.table("users").select("full_name").eq("id", user_id).execute().data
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
        """Read the department from the roster row linked to the account.

        Args:
            account_id: Id of the club account used for sign-in.
            club_id: Id of the account's club.

        Raises:
            AuthServiceError: 500 when the query fails.
            AuthServiceError: 500 when a non-null department id is invalid.

        Returns:
            The department id for a Department Leader, or None for an Admin.

        """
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
