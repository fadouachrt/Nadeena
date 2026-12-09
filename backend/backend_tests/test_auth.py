"""Registration tests: service rules, Supabase mapping, and the HTTP route.

Run from backend/:  python -m pytest
"""

from types import SimpleNamespace
from typing import Any, cast
from uuid import UUID, uuid4

import pytest
from fastapi import HTTPException
from fastapi.routing import APIRoute
from supabase import Client

from app.auth.errors import AuthServiceError
from app.auth.models import CreatedClub
from app.auth.registration import RegistrationService
from app.auth.repository import RegistrationRepository
from app.auth.schemas import RegisterRequest
from app.main import app
from app.routers.auth import get_registration_service, register, router

USER_ID = str(uuid4())
CLUB_ID = str(uuid4())
ACCOUNT_ID = str(uuid4())
ROSTER_ID = str(uuid4())


class FakeAuthApiError(Exception):
    """Small stand-in for supabase_auth.AuthApiError."""

    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


class FakeAdmin:
    def __init__(self, create_error=None, delete_error=None) -> None:
        self.create_error = create_error
        self.delete_error = delete_error
        self.created_attributes: dict[str, Any] | None = None
        self.deleted_ids: list[str] = []

    def create_user(self, attributes):
        self.created_attributes = attributes
        if self.create_error is not None:
            raise self.create_error
        return SimpleNamespace(user=SimpleNamespace(id=USER_ID))

    def delete_user(self, user_id):
        self.deleted_ids.append(user_id)
        if self.delete_error is not None:
            raise self.delete_error


class FakeRpc:
    def __init__(self, data, error=None) -> None:
        self.data = data
        self.error = error

    def execute(self):
        if self.error is not None:
            raise self.error
        return SimpleNamespace(data=self.data)


class FakeDB:
    """Fake Supabase client used to test RegistrationRepository only."""

    def __init__(
        self,
        rpc_data=None,
        rpc_error=None,
        create_error=None,
        delete_error=None,
    ) -> None:
        self.auth = SimpleNamespace(
            admin=FakeAdmin(create_error=create_error, delete_error=delete_error)
        )
        self.rpc_data = (
            rpc_data
            if rpc_data is not None
            else [
                {
                    "user_id": USER_ID,
                    "club_id": CLUB_ID,
                    "account_id": ACCOUNT_ID,
                    "roster_member_id": ROSTER_ID,
                }
            ]
        )
        self.rpc_error = rpc_error
        self.rpc_call: tuple[str, dict[str, Any]] | None = None

    def rpc(self, name, params):
        self.rpc_call = (name, params)
        return FakeRpc(self.rpc_data, self.rpc_error)


def repository_for(db: FakeDB) -> RegistrationRepository:
    """Wrap the fake client; it stands in for the real Supabase Client."""
    return RegistrationRepository(cast(Client, db))


class FakeRegistrationRepository(RegistrationRepository):
    """In-memory stand-in for RegistrationRepository used by service tests."""

    def __init__(
        self,
        create_error=None,
        club_error=None,
    ) -> None:
        self.create_error = create_error
        self.club_error = club_error
        self.created_credentials: tuple[str, str] | None = None
        self.club_user_id: str | None = None
        self.club_payload: RegisterRequest | None = None
        self.deleted_ids: list[str] = []
        self.club = CreatedClub(
            user_id=UUID(USER_ID),
            club_id=UUID(CLUB_ID),
            account_id=UUID(ACCOUNT_ID),
            roster_member_id=UUID(ROSTER_ID),
        )

    def create_auth_user(self, email: str, password: str) -> str:
        self.created_credentials = (email, password)
        if self.create_error is not None:
            raise self.create_error
        return USER_ID

    def create_club_admin(self, user_id: str, payload: RegisterRequest) -> CreatedClub:
        self.club_user_id = user_id
        self.club_payload = payload
        if self.club_error is not None:
            raise self.club_error
        return self.club

    def delete_auth_user(self, user_id: str) -> None:
        self.deleted_ids.append(user_id)


def make_payload(**overrides: Any) -> RegisterRequest:
    """Make a RegisterRequest with default values, overridden by any provided keyword arguments.

    Returns:
        RegisterRequest: A RegisterRequest object with default values, overridden by any provided keyword arguments.
    """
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


# ---------- service: success ----------
def test_service_creates_auth_user_then_club_admin():
    repository = FakeRegistrationRepository()
    payload = make_payload()

    result = RegistrationService(repository).register(payload)

    assert str(result.user_id) == USER_ID
    assert str(result.club_id) == CLUB_ID
    assert str(result.account_id) == ACCOUNT_ID
    assert str(result.roster_member_id) == ROSTER_ID
    assert result.role == "admin"
    assert result.position == "president"
    assert result.email == "ines@university.edu"
    assert result.full_name == "Ines Berrada"

    assert repository.created_credentials == ("ines@university.edu", "StrongPass1!")
    assert repository.club_user_id == USER_ID
    assert repository.club_payload is payload
    assert repository.deleted_ids == []


def test_service_passes_optional_club_description_through():
    repository = FakeRegistrationRepository()
    payload = make_payload(club_description=None)

    RegistrationService(repository).register(payload)

    assert repository.club_payload is not None
    assert repository.club_payload.club_description is None


# ---------- service: error handling ----------
def test_service_stops_after_auth_user_error():
    repository = FakeRegistrationRepository(
        create_error=AuthServiceError(409, "duplicate")
    )

    with pytest.raises(AuthServiceError) as error:
        RegistrationService(repository).register(make_payload())

    assert error.value.status_code == 409
    assert repository.club_user_id is None
    assert repository.deleted_ids == []


def test_service_rolls_back_when_club_creation_fails():
    failure = AuthServiceError(500, "database down")
    repository = FakeRegistrationRepository(club_error=failure)

    with pytest.raises(AuthServiceError) as error:
        RegistrationService(repository).register(make_payload())

    assert error.value is failure
    assert repository.deleted_ids == [USER_ID]


# ---------- repository: auth user ----------
def test_repository_creates_auth_user_with_confirmed_email():
    db = FakeDB()

    user_id = repository_for(db).create_auth_user("ines@university.edu", "StrongPass1!")

    assert user_id == USER_ID
    assert db.auth.admin.created_attributes == {
        "email": "ines@university.edu",
        "password": "StrongPass1!",
        "email_confirm": True,
    }


def test_repository_maps_duplicate_email_to_conflict():
    db = FakeDB(create_error=FakeAuthApiError("email_exists"))

    with pytest.raises(AuthServiceError) as error:
        repository_for(db).create_auth_user("ines@university.edu", "StrongPass1!")

    assert error.value.status_code == 409


def test_repository_maps_other_auth_errors_to_bad_request():
    db = FakeDB(create_error=FakeAuthApiError("weak_password"))

    with pytest.raises(AuthServiceError) as error:
        repository_for(db).create_auth_user("ines@university.edu", "StrongPass1!")

    assert error.value.status_code == 400


# ---------- repository: club records ----------
def test_repository_maps_rpc_row_to_created_club():
    db = FakeDB()
    payload = make_payload()

    club = repository_for(db).create_club_admin(USER_ID, payload)

    assert isinstance(club, CreatedClub)
    assert str(club.account_id) == ACCOUNT_ID
    assert db.rpc_call == (
        "register_club_admin",
        {
            "p_user_id": USER_ID,
            "p_full_name": "Ines Berrada",
            "p_email": "ines@university.edu",
            "p_club_name": "Atlas University Club",
            "p_club_description": "Student activities club.",
            "p_position": "president",
        },
    )


def test_repository_passes_none_club_description():
    db = FakeDB()
    payload = make_payload(club_description=None)

    repository_for(db).create_club_admin(USER_ID, payload)

    assert db.rpc_call is not None
    assert db.rpc_call[1]["p_club_description"] is None


@pytest.mark.parametrize(
    "rpc_data, rpc_error",
    [
        (None, RuntimeError("database down")),
        ([], None),
        (5, None),
        ([5], None),
    ],
)
def test_repository_rejects_bad_club_creation_results(rpc_data, rpc_error):
    db = FakeDB(rpc_data=rpc_data, rpc_error=rpc_error)

    with pytest.raises(AuthServiceError) as error:
        repository_for(db).create_club_admin(USER_ID, make_payload())

    assert error.value.status_code == 500


def test_repository_ignores_failures_while_deleting_auth_user():
    db = FakeDB(delete_error=RuntimeError("delete failed"))

    repository_for(db).delete_auth_user(USER_ID)

    assert db.auth.admin.deleted_ids == [USER_ID]


# ---------- request validation ----------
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
def test_invalid_registration_data_is_rejected(overrides):
    with pytest.raises(ValueError):
        make_payload(**overrides)


# ---------- router integration ----------
def test_register_endpoint_returns_the_created_account():
    repository = FakeRegistrationRepository()

    response = register(make_payload(), RegistrationService(repository))

    assert str(response.account_id) == ACCOUNT_ID
    assert response.role == "admin"


def test_register_endpoint_maps_service_error_to_http_error():
    repository = FakeRegistrationRepository(
        create_error=AuthServiceError(409, "An account with this email already exists")
    )

    with pytest.raises(HTTPException) as error:
        register(make_payload(), RegistrationService(repository))

    assert error.value.status_code == 409


def test_router_exposes_the_register_route():
    route = next(
        route
        for route in router.routes
        if isinstance(route, APIRoute) and route.path == "/auth/register"
    )

    assert "POST" in (route.methods or set())


def test_app_mounts_the_auth_router():
    assert "/auth/register" in app.openapi()["paths"]


def test_registration_service_builds_a_supabase_repository():
    service = get_registration_service(cast(Client, FakeDB()))

    assert isinstance(service.repository, RegistrationRepository)


def test_endpoint_works_with_the_real_service_and_repository_wiring():
    db = FakeDB()
    service = get_registration_service(cast(Client, db))

    response = register(make_payload(), service)

    assert str(response.account_id) == ACCOUNT_ID
    assert db.rpc_call is not None
    assert db.rpc_call[0] == "register_club_admin"
