"""Simple auth tests that do not need a database.

Real Supabase tests live in `test_auth_live.py` and run only against a local
Supabase instance.
"""

from datetime import UTC, datetime, timedelta
from types import SimpleNamespace
from typing import Any
from uuid import UUID, uuid4

import pytest
from fastapi.routing import APIRoute
from pydantic import ValidationError

from app.auth.errors import AuthServiceError
from app.auth.models import (
    AuthenticatedUser,
    CreatedInvite,
    InviteLookup,
    InviteSummary,
    RedeemedClub,
)
from app.auth.repository import AuthRepository
from app.auth.schemas import (
    CreateInviteRequest,
    ForgotPasswordRequest,
    LoginRequest,
    RedeemInviteRequest,
    RegisterRequest,
    ResetPasswordRequest,
)
from app.auth.service import AuthService
from app.main import app
from app.routers.auth import get_password_reset_redirect_url, router

CLUB_ID = uuid4()
CREATOR_ACCOUNT_ID = uuid4()
INVITEE_USER_ID = uuid4()
INVITEE_ACCOUNT_ID = uuid4()
INVITEE_ROSTER_MEMBER_ID = uuid4()


def make_login_request(**overrides: Any) -> LoginRequest:
    """Build a valid login request, replacing fields from `overrides`."""
    values: dict[str, Any] = {
        "email": "ines@university.edu",
        "password": "StrongPass1!",
    }
    values.update(overrides)
    return LoginRequest(**values)


def make_register_request(**overrides: Any) -> RegisterRequest:
    """Build a valid registration request, replacing fields from `overrides`."""
    values: dict[str, Any] = {
        "club_name": "Atlas University Club",
        "club_description": "Student activities club.",
        "position": "president",
        "full_name": "Ines Berrada",
        "email": "ines@university.edu",
        "password": "StrongPass1!",
    }
    values.update(overrides)
    return RegisterRequest(**values)


def make_forgot_password_request(**overrides: Any) -> ForgotPasswordRequest:
    """Build a valid forgot-password request, replacing fields from `overrides`."""
    values: dict[str, Any] = {"email": "ines@university.edu"}
    values.update(overrides)
    return ForgotPasswordRequest(**values)


def make_reset_password_request(**overrides: Any) -> ResetPasswordRequest:
    """Build a valid reset-password request, replacing fields from `overrides`."""
    values: dict[str, Any] = {
        "access_token": "recovery-access-token",
        "password": "NewStrongPass1!",
    }
    values.update(overrides)
    return ResetPasswordRequest(**values)


def make_create_invite_request(**overrides: Any) -> CreateInviteRequest:
    """Build a valid create-invite request, replacing fields from `overrides`."""
    values: dict[str, Any] = {
        "target_role": "admin",
        "target_position": "general_secretary",
    }
    values.update(overrides)
    return CreateInviteRequest(**values)


def make_redeem_invite_request(**overrides: Any) -> RedeemInviteRequest:
    """Build a valid redeem-invite request, replacing fields from `overrides`."""
    values: dict[str, Any] = {
        "invite_token": "good-token",
        "full_name": "Omar Haddad",
        "email": "omar@university.edu",
        "password": "StrongPass1!",
    }
    values.update(overrides)
    return RedeemInviteRequest(**values)


def make_invite_lookup(**overrides: Any) -> InviteLookup:
    """Build a valid invite lookup row for fake-repository tests."""
    values: dict[str, Any] = {
        "invite_id": uuid4(),
        "club_id": CLUB_ID,
        "club_name": "Atlas University Club",
        "department_id": None,
        "department_name": None,
        "target_role": "admin",
        "target_position": "general_secretary",
        "expires_at": datetime.now(UTC) + timedelta(days=1),
        "used_at": None,
    }
    values.update(overrides)
    return InviteLookup.model_validate(values)


def make_invite_summary(**overrides: Any) -> InviteSummary:
    """Build a valid pending-invite summary for fake-repository tests."""
    now = datetime.now(UTC)
    values: dict[str, Any] = {
        "invite_id": uuid4(),
        "invite_code": "ABC234XYZ789",
        "target_role": "admin",
        "target_position": "general_secretary",
        "department_id": None,
        "department_name": None,
        "created_by_account_id": CREATOR_ACCOUNT_ID,
        "created_by_name": "Auth Test Admin",
        "created_at": now,
        "expires_at": now + timedelta(days=1),
    }
    values.update(overrides)
    return InviteSummary.model_validate(values)


class FakeInviteRepository:
    """Stand-in for AuthRepository invite methods (no Supabase needed)."""

    def __init__(
        self,
        invite: InviteLookup | None = None,
        *,
        authenticated: AuthenticatedUser | None = None,
        authenticate_error: Exception | None = None,
        redeem_error: Exception | None = None,
        pending: list[InviteSummary] | None = None,
        revoke_error: Exception | None = None,
    ) -> None:
        """Configure the invite/user this fake returns and record calls."""
        self.invite = invite or make_invite_lookup()
        self.authenticated = authenticated or AuthenticatedUser(
            user_id=INVITEE_USER_ID, email="omar@university.edu", created=True
        )
        self.authenticate_error = authenticate_error
        self.redeem_error = redeem_error
        self.pending = pending or []
        self.revoke_error = revoke_error
        self.created_invites: list[tuple[str, str, CreateInviteRequest]] = []
        self.authenticate_calls = 0
        self.redeem_calls: list[tuple[str, AuthenticatedUser, str]] = []
        self.deleted_user_ids: list[str] = []
        self.list_calls: list[str] = []
        self.revoked: list[tuple[str, str]] = []

    def create_invite(
        self, club_id: str, creator_account_id: str, payload: CreateInviteRequest
    ) -> CreatedInvite:
        self.created_invites.append((club_id, creator_account_id, payload))
        return CreatedInvite(
            invite_id=self.invite.invite_id,
            club_id=UUID(club_id),
            invite_token="raw-token",
            invite_code="ABC234XYZ789",
            target_role=payload.target_role,
            target_position=payload.target_position,
            department_id=payload.department_id,
            expires_at=self.invite.expires_at,
        )

    def get_invite_by_token(self, invite_token: str) -> InviteLookup:
        if invite_token != "good-token":
            raise AuthServiceError(404, "Invite not found")
        return self.invite

    def create_or_authenticate_user(self, email: str, password: str) -> AuthenticatedUser:
        self.authenticate_calls += 1
        if self.authenticate_error is not None:
            raise self.authenticate_error
        return self.authenticated

    def list_pending_invites(self, club_id: str) -> list[InviteSummary]:
        self.list_calls.append(club_id)
        return self.pending

    def revoke_invite(self, club_id: str, invite_id: str) -> None:
        self.revoked.append((club_id, invite_id))
        if self.revoke_error is not None:
            raise self.revoke_error

    def redeem_invite(
        self, invite_token: str, user: AuthenticatedUser, full_name: str
    ) -> RedeemedClub:
        self.redeem_calls.append((invite_token, user, full_name))
        if self.redeem_error is not None:
            raise self.redeem_error
        return RedeemedClub(
            user_id=user.user_id,
            club_id=CLUB_ID,
            account_id=INVITEE_ACCOUNT_ID,
            roster_member_id=INVITEE_ROSTER_MEMBER_ID,
            role=self.invite.target_role,
            position=self.invite.target_position,
            full_name="Stored Full Name",
        )

    def delete_auth_user(self, user_id: str) -> None:
        self.deleted_user_ids.append(user_id)


def service_with_fake_invites(**kwargs: Any) -> tuple[AuthService, FakeInviteRepository]:
    """Create an AuthService backed by a FakeInviteRepository."""
    fake = FakeInviteRepository(**kwargs)
    return AuthService(fake), fake  # type: ignore[arg-type]


def test_login_request_accepts_valid_credentials() -> None:
    request = make_login_request()

    assert request.email == "ines@university.edu"
    assert request.password == "StrongPass1!"


@pytest.mark.parametrize(
    "overrides",
    [
        {"email": "not-an-email"},
        {"password": ""},
    ],
)
def test_login_request_rejects_invalid_data(overrides: dict[str, Any]) -> None:
    with pytest.raises(ValidationError):
        make_login_request(**overrides)


@pytest.mark.parametrize(
    "overrides",
    [
        {"email": "not-an-email"},
        {"password": "short1!"},
        {"password": "lowercase1!"},
        {"password": "NoNumber!"},
        {"password": "NoSymbol1"},
        {"position": "member"},
        {"club_name": ""},
        {"full_name": ""},
    ],
)
def test_registration_request_rejects_invalid_data(overrides: dict[str, Any]) -> None:
    with pytest.raises(ValidationError):
        make_register_request(**overrides)


def test_forgot_password_request_accepts_a_valid_email() -> None:
    request = make_forgot_password_request()

    assert request.email == "ines@university.edu"


@pytest.mark.parametrize("overrides", [{"email": "not-an-email"}, {"email": ""}])
def test_forgot_password_request_rejects_invalid_data(overrides: dict[str, Any]) -> None:
    with pytest.raises(ValidationError):
        make_forgot_password_request(**overrides)


def test_reset_password_request_accepts_valid_data() -> None:
    request = make_reset_password_request()

    assert request.access_token == "recovery-access-token"
    assert request.password == "NewStrongPass1!"


@pytest.mark.parametrize(
    "overrides",
    [
        {"access_token": ""},
        {"password": "short1!"},
        {"password": "lowercase1!"},
        {"password": "NoNumber!"},
        {"password": "NoSymbol1"},
    ],
)
def test_reset_password_request_rejects_invalid_data(overrides: dict[str, Any]) -> None:
    with pytest.raises(ValidationError):
        make_reset_password_request(**overrides)


def test_password_reset_redirect_url_uses_frontend_url(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("FRONTEND_URL", "https://app.example.com/")

    assert get_password_reset_redirect_url() == "https://app.example.com/reset-password"


def test_router_exposes_login_and_registration_routes() -> None:
    routes = {
        route.path: route.methods or set() for route in router.routes if isinstance(route, APIRoute)
    }

    assert "POST" in routes["/auth/register"]
    assert "POST" in routes["/auth/login"]
    assert "POST" in routes["/auth/forgot-password"]
    assert "POST" in routes["/auth/reset-password"]


def test_app_openapi_includes_auth_routes() -> None:
    paths = app.openapi()["paths"]

    assert "/auth/register" in paths
    assert "/auth/login" in paths
    assert "/auth/forgot-password" in paths
    assert "/auth/reset-password" in paths


@pytest.mark.parametrize(
    ("path", "model_name"),
    [
        ("/auth/register", "RegisterRequest"),
        ("/auth/login", "LoginRequest"),
        ("/auth/forgot-password", "ForgotPasswordRequest"),
        ("/auth/reset-password", "ResetPasswordRequest"),
        ("/auth/invites/redeem", "RedeemInviteRequest"),
        ("/clubs/{club_id}/invites", "CreateInviteRequest"),
    ],
)
def test_auth_request_models_expose_swagger_examples(
    path: str,
    model_name: str,
) -> None:
    schema = app.openapi()
    request_ref = schema["paths"][path]["post"]["requestBody"]["content"]["application/json"][
        "schema"
    ]["$ref"]

    assert request_ref.rsplit("/", 1)[-1] == model_name
    assert schema["components"]["schemas"][model_name]["examples"]


# ---------- invites: schemas ----------


def test_create_invite_request_defaults_to_seven_day_admin_invite() -> None:
    request = make_create_invite_request()

    assert request.target_role == "admin"
    assert request.target_position == "general_secretary"
    assert request.department_id is None
    assert request.expires_in_hours == 168


def test_create_invite_request_accepts_department_leader_invite() -> None:
    department_id = uuid4()

    request = make_create_invite_request(
        target_role="department_leader",
        target_position="co_manager",
        department_id=department_id,
        expires_in_hours=72,
    )

    assert request.department_id == department_id
    assert request.expires_in_hours == 72


@pytest.mark.parametrize(
    "overrides",
    [
        # Admin targets never carry a department.
        {"department_id": uuid4()},
        {"target_position": "department_leader"},
        {"target_position": "co_manager"},
        # Department-leader targets always carry one.
        {"target_role": "department_leader", "target_position": "department_leader"},
        {
            "target_role": "department_leader",
            "target_position": "president",
            "department_id": uuid4(),
        },
        # Expiry bounds.
        {"expires_in_hours": 0},
        {"expires_in_hours": 721},
    ],
)
def test_create_invite_request_rejects_invalid_role_position_department(
    overrides: dict[str, Any],
) -> None:
    with pytest.raises(ValidationError):
        make_create_invite_request(**overrides)


def test_redeem_invite_request_accepts_valid_data() -> None:
    request = make_redeem_invite_request()

    assert request.invite_token == "good-token"
    assert request.email == "omar@university.edu"
    assert request.password == "StrongPass1!"


@pytest.mark.parametrize(
    "overrides",
    [
        {"invite_token": ""},
        {"email": "not-an-email"},
        {"full_name": ""},
        {"password": "short1!"},
        {"password": "lowercase1!"},
        {"password": "NoNumber!"},
        {"password": "NoSymbol1"},
    ],
)
def test_redeem_invite_request_rejects_invalid_data(overrides: dict[str, Any]) -> None:
    with pytest.raises(ValidationError):
        make_redeem_invite_request(**overrides)


# ---------- invites: service ----------


def test_create_invite_service_builds_one_time_url() -> None:
    service, fake = service_with_fake_invites()
    payload = make_create_invite_request(expires_in_hours=24)

    result = service.create_invite(CLUB_ID, CREATOR_ACCOUNT_ID, payload, "https://app.example.com/")

    assert fake.created_invites == [(str(CLUB_ID), str(CREATOR_ACCOUNT_ID), payload)]
    assert result.invite_url == "https://app.example.com/join?token=raw-token"
    assert result.invite_code == "ABC234XYZ789"
    assert result.target_role == "admin"
    assert result.target_position == "general_secretary"
    assert result.expires_at == fake.invite.expires_at


def test_preview_invite_reports_active_invite() -> None:
    service, _fake = service_with_fake_invites()

    result = service.preview_invite("good-token")

    assert result.club_name == "Atlas University Club"
    assert result.target_role == "admin"
    assert result.target_position == "general_secretary"
    assert result.department_name is None
    assert result.status == "active"


@pytest.mark.parametrize(
    ("overrides", "expected_status"),
    [
        ({"expires_at": datetime.now(UTC) - timedelta(hours=1)}, "expired"),
        ({"used_at": datetime.now(UTC)}, "used"),
    ],
)
def test_preview_invite_reports_expired_and_used_invites(
    overrides: dict[str, Any], expected_status: str
) -> None:
    service, _fake = service_with_fake_invites(invite=make_invite_lookup(**overrides))

    result = service.preview_invite("good-token")

    assert result.status == expected_status


def test_preview_invite_rejects_an_unknown_token() -> None:
    service, _fake = service_with_fake_invites()

    with pytest.raises(AuthServiceError) as exc_info:
        service.preview_invite("unknown-token")

    assert exc_info.value.status_code == 404


def test_list_pending_invites_service_maps_summaries() -> None:
    summary = make_invite_summary(department_name="Media", department_id=uuid4())
    service, fake = service_with_fake_invites(pending=[summary])

    result = service.list_pending_invites(CLUB_ID)

    assert fake.list_calls == [str(CLUB_ID)]
    assert len(result) == 1
    assert result[0].invite_id == summary.invite_id
    assert result[0].invite_code == "ABC234XYZ789"
    assert result[0].target_role == "admin"
    assert result[0].target_position == "general_secretary"
    assert result[0].department_name == "Media"
    assert result[0].created_by_account_id == CREATOR_ACCOUNT_ID
    assert result[0].created_by_name == "Auth Test Admin"
    assert result[0].expires_at == summary.expires_at


def test_revoke_invite_service_delegates_to_repository() -> None:
    service, fake = service_with_fake_invites()
    invite_id = uuid4()

    service.revoke_invite(CLUB_ID, invite_id)

    assert fake.revoked == [(str(CLUB_ID), str(invite_id))]


@pytest.mark.parametrize("status_code", [404, 409])
def test_revoke_invite_service_propagates_repository_errors(status_code: int) -> None:
    service, _fake = service_with_fake_invites(revoke_error=AuthServiceError(status_code, "boom"))

    with pytest.raises(AuthServiceError) as exc_info:
        service.revoke_invite(CLUB_ID, uuid4())

    assert exc_info.value.status_code == status_code


def test_redeem_invite_joins_a_new_user() -> None:
    service, fake = service_with_fake_invites()

    result = service.redeem_invite(make_redeem_invite_request())

    assert fake.authenticate_calls == 1
    assert fake.redeem_calls[0][0] == "good-token"
    assert fake.redeem_calls[0][2] == "Omar Haddad"
    assert fake.deleted_user_ids == []
    assert result.user_id == INVITEE_USER_ID
    assert result.club_id == CLUB_ID
    assert result.account_id == INVITEE_ACCOUNT_ID
    assert result.roster_member_id == INVITEE_ROSTER_MEMBER_ID
    assert result.role == "admin"
    assert result.position == "general_secretary"
    assert result.email == "omar@university.edu"
    # The stored profile name wins over the name typed at redeem time.
    assert result.full_name == "Stored Full Name"


def test_redeem_invite_joins_an_existing_user_without_deleting_on_failure() -> None:
    existing = AuthenticatedUser(
        user_id=INVITEE_USER_ID, email="omar@university.edu", created=False
    )
    service, fake = service_with_fake_invites(
        authenticated=existing,
        redeem_error=AuthServiceError(409, "User already belongs to a club"),
    )

    with pytest.raises(AuthServiceError) as exc_info:
        service.redeem_invite(make_redeem_invite_request())

    assert exc_info.value.status_code == 409
    assert fake.deleted_user_ids == []


def test_redeem_invite_deletes_a_new_auth_user_when_the_join_fails() -> None:
    service, fake = service_with_fake_invites(
        redeem_error=AuthServiceError(410, "Invite has already been used")
    )

    with pytest.raises(AuthServiceError) as exc_info:
        service.redeem_invite(make_redeem_invite_request())

    assert exc_info.value.status_code == 410
    assert fake.deleted_user_ids == [str(INVITEE_USER_ID)]


def test_redeem_invite_rejects_an_existing_email_with_a_wrong_password() -> None:
    service, fake = service_with_fake_invites(
        authenticate_error=AuthServiceError(401, "Invalid email or password")
    )

    with pytest.raises(AuthServiceError) as exc_info:
        service.redeem_invite(make_redeem_invite_request())

    assert exc_info.value.status_code == 401
    assert fake.redeem_calls == []
    assert fake.deleted_user_ids == []


@pytest.mark.parametrize(
    ("overrides", "expected_status"),
    [
        ({"expires_at": datetime.now(UTC) - timedelta(hours=1)}, 410),
        ({"used_at": datetime.now(UTC)}, 410),
    ],
)
def test_redeem_invite_rejects_expired_or_used_invite_before_auth(
    overrides: dict[str, Any], expected_status: int
) -> None:
    service, fake = service_with_fake_invites(invite=make_invite_lookup(**overrides))

    with pytest.raises(AuthServiceError) as exc_info:
        service.redeem_invite(make_redeem_invite_request())

    assert exc_info.value.status_code == expected_status
    # Nothing is created or authenticated for a dead invite.
    assert fake.authenticate_calls == 0
    assert fake.redeem_calls == []


def test_redeem_invite_rejects_an_unknown_token_before_auth() -> None:
    service, fake = service_with_fake_invites()

    with pytest.raises(AuthServiceError) as exc_info:
        service.redeem_invite(make_redeem_invite_request(invite_token="unknown-token"))

    assert exc_info.value.status_code == 404
    assert fake.authenticate_calls == 0


# ---------- invites: repository auth fallback ----------


class FakeAuthUserError(Exception):
    """Supabase-style auth error carrying a machine-readable code."""

    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


def _repository_with_fake_auth(
    *,
    create_error: Exception | None = None,
    sign_in_error: Exception | None = None,
) -> AuthRepository:
    """Build a repository whose Supabase auth clients are minimal fakes."""
    user = SimpleNamespace(id=INVITEE_USER_ID, email="omar@university.edu")

    def create_user(payload: dict[str, Any]) -> SimpleNamespace:
        if create_error is not None:
            raise create_error
        return SimpleNamespace(user=user)

    def sign_in_with_password(payload: dict[str, Any]) -> SimpleNamespace:
        if sign_in_error is not None:
            raise sign_in_error
        return SimpleNamespace(user=user)

    fake_db = SimpleNamespace(auth=SimpleNamespace(admin=SimpleNamespace(create_user=create_user)))
    fake_auth_db = SimpleNamespace(
        auth=SimpleNamespace(sign_in_with_password=sign_in_with_password)
    )
    return AuthRepository(fake_db, fake_auth_db)  # type: ignore[arg-type]


def test_create_or_authenticate_creates_a_new_user() -> None:
    repository = _repository_with_fake_auth()

    result = repository.create_or_authenticate_user("omar@university.edu", "StrongPass1!")

    assert result.user_id == INVITEE_USER_ID
    assert result.email == "omar@university.edu"
    assert result.created is True


def test_create_or_authenticate_falls_back_to_password_sign_in() -> None:
    repository = _repository_with_fake_auth(create_error=FakeAuthUserError("email_exists"))

    result = repository.create_or_authenticate_user("omar@university.edu", "StrongPass1!")

    assert result.user_id == INVITEE_USER_ID
    assert result.created is False


def test_create_or_authenticate_rejects_a_wrong_password_for_existing_email() -> None:
    repository = _repository_with_fake_auth(
        create_error=FakeAuthUserError("email_exists"),
        sign_in_error=FakeAuthUserError("invalid_credentials"),
    )

    with pytest.raises(AuthServiceError) as exc_info:
        repository.create_or_authenticate_user("omar@university.edu", "WrongPass1!")

    assert exc_info.value.status_code == 401


def test_invite_routes_are_exposed() -> None:
    paths = app.openapi()["paths"]

    assert "/auth/invites/preview/{invite_token}" in paths
    assert "/auth/invites/redeem" in paths
    assert "/clubs/{club_id}/invites" in paths
    assert "get" in paths["/auth/invites/preview/{invite_token}"]
    assert "post" in paths["/auth/invites/redeem"]
    assert "post" in paths["/clubs/{club_id}/invites"]
    assert "get" in paths["/clubs/{club_id}/invites"]
    assert "delete" in paths["/clubs/{club_id}/invites/{invite_id}"]
