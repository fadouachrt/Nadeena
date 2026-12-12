"""Real local Supabase tests for registration, login, and password reset.

Start local Supabase first:

    supabase start
    supabase db reset

Then export `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, and optionally
`SUPABASE_ANON_KEY` from `supabase status -o env`. These tests only run when
`SUPABASE_URL` points at localhost; otherwise they are skipped.
"""

import os
from collections.abc import Iterator
from dataclasses import dataclass
from uuid import uuid4

import pytest
from fastapi import HTTPException
from supabase import Client, create_client

from app.auth.errors import AuthServiceError
from app.auth.repository import AuthRepository
from app.auth.schemas import LoginRequest, RegisterRequest, RegisterResponse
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


@pytest.fixture
def live_supabase() -> LiveSupabase:
    """Skip live tests when local Supabase is not configured."""
    client = _local_supabase()
    if client is None:
        pytest.skip(
            "Set SUPABASE_URL (localhost) and SUPABASE_SERVICE_KEY to run live auth tests"
        )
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
        live_supabase.service.table("clubs").delete().eq(
            "id", str(response.club_id)
        ).execute()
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
