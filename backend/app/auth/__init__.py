"""Authentication business logic for the backend.

Registration creates a club and its first Admin. Login signs an existing
manager in and returns their single club account. Password reset and invite
flows will live in this package later.
"""

from app.auth.errors import AuthServiceError
from app.auth.models import CreatedClub, LoginResult
from app.auth.repository import AuthRepository
from app.auth.schemas import (
    AuthSession,
    LoginRequest,
    LoginResponse,
    RegisterRequest,
    RegisterResponse,
)
from app.auth.service import AuthService

__all__ = [
    "AuthService",
    "AuthServiceError",
    "AuthSession",
    "AuthRepository",
    "CreatedClub",
    "LoginRequest",
    "LoginResponse",
    "LoginResult",
    "RegisterRequest",
    "RegisterResponse",
]
