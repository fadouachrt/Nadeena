"""Simple auth tests that do not need a database.

Real Supabase tests live in `test_auth_live.py` and run only against a local
Supabase instance.
"""

from typing import Any

import pytest
from fastapi.routing import APIRoute
from pydantic import ValidationError

from app.auth.schemas import (
    ForgotPasswordRequest,
    LoginRequest,
    RegisterRequest,
    ResetPasswordRequest,
)
from app.main import app
from app.routers.auth import get_password_reset_redirect_url, router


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

    assert (
        get_password_reset_redirect_url()
        == "https://app.example.com/reset-password"
    )


def test_router_exposes_login_and_registration_routes() -> None:
    routes = {
        route.path: route.methods or set()
        for route in router.routes
        if isinstance(route, APIRoute)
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
    ],
)
def test_auth_request_models_expose_swagger_examples(
    path: str,
    model_name: str,
) -> None:
    schema = app.openapi()
    request_ref = schema["paths"][path]["post"]["requestBody"]["content"][
        "application/json"
    ]["schema"]["$ref"]

    assert request_ref.rsplit("/", 1)[-1] == model_name
    assert schema["components"]["schemas"][model_name]["examples"]
