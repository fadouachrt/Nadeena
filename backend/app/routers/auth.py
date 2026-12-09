"""HTTP endpoints for authentication.

Registration creates a new club and its first Admin account. Login validates
an existing manager's email and password and returns their club account.
"""

from fastapi import APIRouter, Depends, HTTPException
from supabase import Client

from app.auth.errors import AuthServiceError
from app.auth.repository import AuthRepository
from app.auth.schemas import (
    LoginRequest,
    LoginResponse,
    RegisterRequest,
    RegisterResponse,
)
from app.auth.service import AuthService
from app.deps import get_db

router = APIRouter(prefix="/auth", tags=["auth"])


def get_auth_service(
    db: Client = Depends(get_db),
) -> AuthService:
    """Build the auth service with a single repository."""
    return AuthService(AuthRepository(db))


@router.post("/register", response_model=RegisterResponse, status_code=201)
def register(
    body: RegisterRequest,
    service: AuthService = Depends(get_auth_service),
) -> RegisterResponse:
    """Create a club and its first Admin account.

    The caller does not need a token: this is the public entry point that
    bootstraps a brand-new club.
    """
    try:
        return service.register(body)
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.post("/login", response_model=LoginResponse)
def login(
    body: LoginRequest,
    service: AuthService = Depends(get_auth_service),
) -> LoginResponse:
    """Sign in an existing manager and return their club account.

    The caller does not need a token: this is the public entry point used by the
    login screen.
    """
    try:
        return service.login(body)
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc
