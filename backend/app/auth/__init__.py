"""Authentication business logic for the backend.

Registration creates a club and its first Admin. Login signs an existing
manager in and returns their single club account. Password reset recovers
credentials, and invite flows let an admin bring another manager into an
existing club.

"""

from app.auth.errors import AuthServiceError
from app.auth.models import CreatedClub, CreatedInvite, LoginResult, RedeemedClub
from app.auth.repository import AuthRepository
from app.auth.schemas import (
    AuthSession,
    CreateInviteRequest,
    CreateInviteResponse,
    InvitationListItemResponse,
    InvitePreviewResponse,
    LoginRequest,
    LoginResponse,
    RedeemInviteRequest,
    RedeemInviteResponse,
    RegisterRequest,
    RegisterResponse,
)
from app.auth.service import AuthService

__all__ = [
    "AuthRepository",
    "AuthService",
    "AuthServiceError",
    "AuthSession",
    "CreateInviteRequest",
    "CreateInviteResponse",
    "CreatedClub",
    "CreatedInvite",
    "InvitationListItemResponse",
    "InvitePreviewResponse",
    "LoginRequest",
    "LoginResponse",
    "LoginResult",
    "RedeemInviteRequest",
    "RedeemInviteResponse",
    "RedeemedClub",
    "RegisterRequest",
    "RegisterResponse",
]
