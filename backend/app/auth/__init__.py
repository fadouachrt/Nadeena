"""Authentication business logic for the backend.

Only the first-club registration flow exists for now. Login, password reset,
and invite flows will live in this package later.
"""

from app.auth.errors import AuthServiceError
from app.auth.models import CreatedClub
from app.auth.registration import RegistrationService
from app.auth.repository import RegistrationRepository
from app.auth.schemas import RegisterRequest, RegisterResponse

__all__ = [
    "AuthServiceError",
    "CreatedClub",
    "RegisterRequest",
    "RegisterResponse",
    "RegistrationRepository",
    "RegistrationService",
]
