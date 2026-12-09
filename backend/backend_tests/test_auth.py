"""Simple auth tests that do not need a database.

Real Supabase tests live in `test_auth_live.py` and run only against a local
Supabase instance.
"""

from typing import Any

import pytest
from fastapi.routing import APIRoute
from pydantic import ValidationError

from app.auth.schemas import LoginRequest, RegisterRequest
from app.main import app
from app.routers.auth import router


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


def test_router_exposes_login_and_registration_routes() -> None:
    routes = {
        route.path: route.methods or set()
        for route in router.routes
        if isinstance(route, APIRoute)
    }

    assert "POST" in routes["/auth/register"]
    assert "POST" in routes["/auth/login"]


def test_app_openapi_includes_auth_routes() -> None:
    paths = app.openapi()["paths"]

    assert "/auth/register" in paths
    assert "/auth/login" in paths
