"""Real local Supabase tests for registration, login, and password reset.

Start local Supabase first:

    supabase start
    supabase db reset

Then export `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, and optionally
`SUPABASE_ANON_KEY` from `supabase status -o env`. These tests only run when
`SUPABASE_URL` points at localhost; otherwise they are skipped.
"""

import hashlib
import os
from collections.abc import Iterator
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from urllib.parse import parse_qs, urlparse
from uuid import UUID, uuid4

import pytest
from fastapi import HTTPException
from supabase import Client, create_client

from app.auth.errors import AuthServiceError
from app.auth.repository import AuthRepository
from app.auth.schemas import (
    CreateInviteRequest,
    LoginRequest,
    RedeemInviteRequest,
    RegisterRequest,
    RegisterResponse,
)
from app.auth.service import AuthService
from app.routers.auth import login as login_endpoint

TEST_PASSWORD = "StrongPass1!"


@dataclass(frozen=True)
class LiveSupabase:
    """Two real clients: one service-role client and one sign-in client."""

    service: Client
    auth: Client


@dataclass(frozen=True)
class RegisteredAdmin:
    """A real admin created by the registration flow for one test."""

    request: RegisterRequest
    response: RegisterResponse


def _local_supabase() -> LiveSupabase | None:
    """Build clients only when the environment points at a local Supabase."""
    url = os.getenv("SUPABASE_URL")
    service_key = os.getenv("SUPABASE_SERVICE_KEY")
    if not url or not service_key:
        return None
    if not url.startswith(("http://127.0.0.1", "http://localhost")):
        return None

    auth_key = os.getenv("SUPABASE_ANON_KEY", service_key)
    return LiveSupabase(
        service=create_client(url, service_key),
        auth=create_client(url, auth_key),
    )


def _unique_email() -> str:
    """Use a fresh email so repeated test runs never conflict."""
    return f"auth-test-{uuid4().hex}@example.com"


def _unique_name(prefix: str) -> str:
    """Use a fresh name so test clubs are easy to spot and never conflict."""
    return f"{prefix} {uuid4().hex[:12]}"


def _auth_service(live_supabase: LiveSupabase) -> AuthService:
    """Build the real service with the data client and the isolated auth client."""
    return AuthService(AuthRepository(live_supabase.service, live_supabase.auth))


def _invite_token_from_url(invite_url: str) -> str:
    """Extract the raw token from a generated invite URL."""
    return parse_qs(urlparse(invite_url).query)["token"][0]


def _create_invite(
    service: AuthService,
    registered_admin: RegisteredAdmin,
    **overrides: object,
) -> tuple[str, str]:
    """Create an invite as the registered admin; return (invite_id, raw token)."""
    values: dict[str, object] = {
        "target_role": "admin",
        "target_position": "general_secretary",
        "expires_in_hours": 24,
    }
    values.update(overrides)
    created = service.create_invite(
        registered_admin.response.club_id,
        registered_admin.response.account_id,
        CreateInviteRequest(**values),  # type: ignore[arg-type]
        "http://localhost:5173",
    )
    return str(created.invite_id), _invite_token_from_url(created.invite_url)


@pytest.fixture
def live_supabase() -> LiveSupabase:
    """Skip live tests when local Supabase is not configured."""
    client = _local_supabase()
    if client is None:
        pytest.skip("Set SUPABASE_URL (localhost) and SUPABASE_SERVICE_KEY to run live auth tests")
    return client


@pytest.fixture
def registered_admin(live_supabase: LiveSupabase) -> Iterator[RegisteredAdmin]:
    """Create a real club admin and delete the test data afterwards."""
    request = RegisterRequest(
        club_name=_unique_name("Auth Test Club"),
        club_description="Temporary club for auth integration tests.",
        position="president",
        full_name="Auth Test Admin",
        email=_unique_email(),
        password=TEST_PASSWORD,
    )
    service = _auth_service(live_supabase)
    response = service.register(request)

    try:
        yield RegisteredAdmin(request=request, response=response)
    finally:
        live_supabase.service.table("clubs").delete().eq("id", str(response.club_id)).execute()
        live_supabase.service.auth.admin.delete_user(str(response.user_id))


@pytest.fixture
def auth_user_without_club(
    live_supabase: LiveSupabase,
) -> Iterator[tuple[str, str]]:
    """Create an auth user that has no `users`/`accounts` rows."""
    email = _unique_email()
    response = live_supabase.service.auth.admin.create_user(
        {
            "email": email,
            "password": TEST_PASSWORD,
            "email_confirm": True,
        }
    )

    try:
        yield email, TEST_PASSWORD
    finally:
        live_supabase.service.auth.admin.delete_user(str(response.user.id))


def test_login_returns_the_registered_club_account(
    live_supabase: LiveSupabase,
    registered_admin: RegisteredAdmin,
) -> None:
    service = _auth_service(live_supabase)

    result = login_endpoint(
        LoginRequest(
            email=registered_admin.request.email,
            password=TEST_PASSWORD,
        ),
        service,
    )

    assert result.user_id == registered_admin.response.user_id
    assert result.account_id == registered_admin.response.account_id
    assert result.club_id == registered_admin.response.club_id
    assert result.role == "admin"
    assert result.position == "president"
    assert result.department_id is None
    assert result.full_name == registered_admin.request.full_name
    assert result.email == registered_admin.request.email
    assert result.session.access_token
    assert result.session.refresh_token
    assert result.session.expires_in > 0
    assert result.session.expires_at is not None


def test_login_rejects_a_wrong_password(
    live_supabase: LiveSupabase,
    registered_admin: RegisteredAdmin,
) -> None:
    service = _auth_service(live_supabase)

    with pytest.raises(HTTPException) as error:
        login_endpoint(
            LoginRequest(
                email=registered_admin.request.email,
                password="WrongPass1!",
            ),
            service,
        )

    assert error.value.status_code == 401


def test_login_rejects_a_user_without_a_club_account(
    live_supabase: LiveSupabase,
    auth_user_without_club: tuple[str, str],
) -> None:
    email, password = auth_user_without_club
    service = _auth_service(live_supabase)

    with pytest.raises(HTTPException) as error:
        login_endpoint(LoginRequest(email=email, password=password), service)

    assert error.value.status_code == 403


def test_registration_created_a_confirmed_auth_user(
    live_supabase: LiveSupabase,
    registered_admin: RegisteredAdmin,
) -> None:
    response = live_supabase.service.auth.admin.get_user_by_id(
        str(registered_admin.response.user_id)
    )

    assert response.user.email == registered_admin.request.email
    assert response.user.email_confirmed_at is not None


def test_reset_password_updates_the_credentials(
    live_supabase: LiveSupabase,
    registered_admin: RegisteredAdmin,
) -> None:
    service = _auth_service(live_supabase)
    auth_response = live_supabase.auth.auth.sign_in_with_password(
        {
            "email": registered_admin.request.email,
            "password": TEST_PASSWORD,
        }
    )
    session = auth_response.session
    assert session is not None

    new_password = "NewStrongPass2@"
    service.reset_password(session.access_token, new_password)

    result = login_endpoint(
        LoginRequest(
            email=registered_admin.request.email,
            password=new_password,
        ),
        service,
    )

    assert result.user_id == registered_admin.response.user_id
    assert result.email == registered_admin.request.email


def test_reset_password_rejects_an_invalid_token(live_supabase: LiveSupabase) -> None:
    service = _auth_service(live_supabase)

    with pytest.raises(AuthServiceError) as error:
        service.reset_password("not-a-real-recovery-token", "NewStrongPass2@")

    assert error.value.status_code == 400


def test_forgot_password_does_not_reveal_an_unknown_email(
    live_supabase: LiveSupabase,
) -> None:
    service = _auth_service(live_supabase)

    service.forgot_password(_unique_email(), "http://localhost:5173/reset-password")


# ---------- invites ----------


def test_invite_preview_and_redeem_new_user_then_login(
    live_supabase: LiveSupabase,
    registered_admin: RegisteredAdmin,
) -> None:
    service = _auth_service(live_supabase)
    invite_id, token = _create_invite(service, registered_admin)
    invitee_email = _unique_email()
    invitee_user_id: UUID | None = None

    try:
        # Only the token hash is stored, never the raw link token.
        stored = (
            live_supabase.service.table("club_invites")
            .select("invite_token")
            .eq("id", invite_id)
            .execute()
            .data
        )
        assert stored[0]["invite_token"] != token
        assert stored[0]["invite_token"] == hashlib.sha256(token.encode()).hexdigest()

        preview = service.preview_invite(token)
        assert preview.status == "active"
        assert preview.club_name == registered_admin.request.club_name
        assert preview.target_role == "admin"
        assert preview.target_position == "general_secretary"
        assert preview.department_name is None

        redeemed = service.redeem_invite(
            RedeemInviteRequest(
                invite_token=token,
                full_name="Invitee New",
                email=invitee_email,
                password=TEST_PASSWORD,
            )
        )
        invitee_user_id = redeemed.user_id

        assert redeemed.club_id == registered_admin.response.club_id
        assert redeemed.role == "admin"
        assert redeemed.position == "general_secretary"
        assert redeemed.full_name == "Invitee New"
        assert redeemed.email == invitee_email

        assert service.preview_invite(token).status == "used"

        result = login_endpoint(LoginRequest(email=invitee_email, password=TEST_PASSWORD), service)
        assert result.club_id == registered_admin.response.club_id
        assert result.account_id == redeemed.account_id
        assert result.role == "admin"
        assert result.position == "general_secretary"
        assert result.department_id is None
    finally:
        if invitee_user_id is not None:
            live_supabase.service.auth.admin.delete_user(str(invitee_user_id))


def test_invite_redeem_existing_auth_user_without_a_club(
    live_supabase: LiveSupabase,
    registered_admin: RegisteredAdmin,
    auth_user_without_club: tuple[str, str],
) -> None:
    """An existing auth user proves ownership with their password and joins."""
    email, password = auth_user_without_club
    service = _auth_service(live_supabase)
    _invite_id, token = _create_invite(service, registered_admin)

    redeemed = service.redeem_invite(
        RedeemInviteRequest(
            invite_token=token,
            full_name="Existing Invitee",
            email=email,
            password=password,
        )
    )

    assert redeemed.club_id == registered_admin.response.club_id
    assert redeemed.email == email
    assert redeemed.full_name == "Existing Invitee"

    result = login_endpoint(LoginRequest(email=email, password=password), service)
    assert result.club_id == registered_admin.response.club_id
    assert result.user_id == redeemed.user_id


def test_invite_wrong_password_for_existing_email_does_not_consume_invite(
    live_supabase: LiveSupabase,
    registered_admin: RegisteredAdmin,
    auth_user_without_club: tuple[str, str],
) -> None:
    email, password = auth_user_without_club
    service = _auth_service(live_supabase)
    _invite_id, token = _create_invite(service, registered_admin)

    with pytest.raises(AuthServiceError) as error:
        service.redeem_invite(
            RedeemInviteRequest(
                invite_token=token,
                full_name="Existing Invitee",
                email=email,
                password="WrongPass1!",
            )
        )

    assert error.value.status_code == 401
    assert service.preview_invite(token).status == "active"

    # The same invite still works with the correct password.
    redeemed = service.redeem_invite(
        RedeemInviteRequest(
            invite_token=token,
            full_name="Existing Invitee",
            email=email,
            password=password,
        )
    )
    assert redeemed.club_id == registered_admin.response.club_id


def test_invite_second_redeem_is_rejected_as_used(
    live_supabase: LiveSupabase,
    registered_admin: RegisteredAdmin,
) -> None:
    service = _auth_service(live_supabase)
    _invite_id, token = _create_invite(service, registered_admin)
    invitee_user_id: UUID | None = None

    try:
        redeemed = service.redeem_invite(
            RedeemInviteRequest(
                invite_token=token,
                full_name="First Invitee",
                email=_unique_email(),
                password=TEST_PASSWORD,
            )
        )
        invitee_user_id = redeemed.user_id

        with pytest.raises(AuthServiceError) as error:
            service.redeem_invite(
                RedeemInviteRequest(
                    invite_token=token,
                    full_name="Second Invitee",
                    email=_unique_email(),
                    password=TEST_PASSWORD,
                )
            )

        assert error.value.status_code == 410
        assert service.preview_invite(token).status == "used"
    finally:
        if invitee_user_id is not None:
            live_supabase.service.auth.admin.delete_user(str(invitee_user_id))


def test_invite_expired_is_rejected(
    live_supabase: LiveSupabase,
    registered_admin: RegisteredAdmin,
) -> None:
    service = _auth_service(live_supabase)
    invite_id, token = _create_invite(service, registered_admin)
    live_supabase.service.table("club_invites").update(
        {"expires_at": (datetime.now(UTC) - timedelta(hours=1)).isoformat()}
    ).eq("id", invite_id).execute()

    assert service.preview_invite(token).status == "expired"

    with pytest.raises(AuthServiceError) as error:
        service.redeem_invite(
            RedeemInviteRequest(
                invite_token=token,
                full_name="Late Invitee",
                email=_unique_email(),
                password=TEST_PASSWORD,
            )
        )

    assert error.value.status_code == 410


def test_invite_redeem_rejects_user_already_in_a_club_without_consuming(
    live_supabase: LiveSupabase,
    registered_admin: RegisteredAdmin,
) -> None:
    service = _auth_service(live_supabase)
    _invite_id, token = _create_invite(service, registered_admin)

    # The club president redeeming their own invite already has an account.
    with pytest.raises(AuthServiceError) as error:
        service.redeem_invite(
            RedeemInviteRequest(
                invite_token=token,
                full_name=registered_admin.request.full_name,
                email=registered_admin.request.email,
                password=TEST_PASSWORD,
            )
        )

    assert error.value.status_code == 409
    assert service.preview_invite(token).status == "active"


def test_invite_creation_rejects_department_outside_the_club(
    live_supabase: LiveSupabase,
    registered_admin: RegisteredAdmin,
) -> None:
    service = _auth_service(live_supabase)

    with pytest.raises(AuthServiceError) as error:
        service.create_invite(
            registered_admin.response.club_id,
            registered_admin.response.account_id,
            CreateInviteRequest(
                target_role="department_leader",
                target_position="co_manager",
                department_id=uuid4(),
            ),
            "http://localhost:5173",
        )

    assert error.value.status_code == 422


def test_invite_department_leader_joins_that_department(
    live_supabase: LiveSupabase,
    registered_admin: RegisteredAdmin,
) -> None:
    service = _auth_service(live_supabase)
    department = (
        live_supabase.service.table("departments")
        .insert(
            {
                "club_id": str(registered_admin.response.club_id),
                "name": _unique_name("Invite Test Department"),
            }
        )
        .execute()
        .data[0]
    )
    _invite_id, token = _create_invite(
        service,
        registered_admin,
        target_role="department_leader",
        target_position="co_manager",
        department_id=UUID(str(department["id"])),
    )
    invitee_email = _unique_email()
    invitee_user_id: UUID | None = None

    try:
        preview = service.preview_invite(token)
        assert preview.department_name == department["name"]
        assert preview.target_role == "department_leader"
        assert preview.target_position == "co_manager"

        redeemed = service.redeem_invite(
            RedeemInviteRequest(
                invite_token=token,
                full_name="Department Invitee",
                email=invitee_email,
                password=TEST_PASSWORD,
            )
        )
        invitee_user_id = redeemed.user_id
        assert redeemed.role == "department_leader"
        assert redeemed.position == "co_manager"

        result = login_endpoint(LoginRequest(email=invitee_email, password=TEST_PASSWORD), service)
        assert result.club_id == registered_admin.response.club_id
        assert result.role == "department_leader"
        assert result.position == "co_manager"
        assert result.department_id == UUID(str(department["id"]))
    finally:
        if invitee_user_id is not None:
            live_supabase.service.auth.admin.delete_user(str(invitee_user_id))


def test_invite_list_pending_and_revoke(
    live_supabase: LiveSupabase,
    registered_admin: RegisteredAdmin,
) -> None:
    service = _auth_service(live_supabase)
    club_id = registered_admin.response.club_id
    department = (
        live_supabase.service.table("departments")
        .insert(
            {
                "club_id": str(club_id),
                "name": _unique_name("Invite List Department"),
            }
        )
        .execute()
        .data[0]
    )
    admin_invite_id, admin_token = _create_invite(service, registered_admin)
    leader_invite_id, _leader_token = _create_invite(
        service,
        registered_admin,
        target_role="department_leader",
        target_position="co_manager",
        department_id=UUID(str(department["id"])),
    )

    pending = service.list_pending_invites(club_id)

    assert {str(item.invite_id) for item in pending} == {admin_invite_id, leader_invite_id}
    assert [item.created_at for item in pending] == sorted(
        (item.created_at for item in pending), reverse=True
    )
    by_id = {str(item.invite_id): item for item in pending}
    assert by_id[leader_invite_id].department_name == department["name"]
    assert by_id[leader_invite_id].target_role == "department_leader"
    assert by_id[admin_invite_id].department_name is None
    assert by_id[admin_invite_id].created_by_name == registered_admin.request.full_name
    assert by_id[admin_invite_id].invite_code

    # Revoke the admin invite: it leaves the pending list, its link reads
    # as expired, and redeeming it is rejected.
    service.revoke_invite(club_id, UUID(admin_invite_id))

    remaining = service.list_pending_invites(club_id)
    assert [str(item.invite_id) for item in remaining] == [leader_invite_id]
    assert service.preview_invite(admin_token).status == "expired"

    with pytest.raises(AuthServiceError) as error:
        service.redeem_invite(
            RedeemInviteRequest(
                invite_token=admin_token,
                full_name="Revoked Invitee",
                email=_unique_email(),
                password=TEST_PASSWORD,
            )
        )
    assert error.value.status_code == 410

    # A revoked invite is no longer pending; unknown ids are 404.
    with pytest.raises(AuthServiceError) as error:
        service.revoke_invite(club_id, UUID(admin_invite_id))
    assert error.value.status_code == 409

    with pytest.raises(AuthServiceError) as error:
        service.revoke_invite(club_id, uuid4())
    assert error.value.status_code == 404
