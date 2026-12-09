"""HTTP endpoints for authentication.

Only registration is exposed for now: it creates a new club and the first
Admin account for that club.
"""

from fastapi import APIRouter, Depends, HTTPException
from supabase import Client

from app.auth.errors import AuthServiceError
from app.auth.registration import RegistrationService
from app.auth.repository import RegistrationRepository
from app.auth.schemas import RegisterRequest, RegisterResponse
from app.deps import get_db

router = APIRouter(prefix="/auth", tags=["auth"])


def get_registration_service(db: Client = Depends(get_db)) -> RegistrationService:
    """Build the registration service with its Supabase repository."""
    return RegistrationService(RegistrationRepository(db))


@router.post("/register", response_model=RegisterResponse, status_code=201)
def register(
    body: RegisterRequest,
    service: RegistrationService = Depends(get_registration_service),
) -> RegisterResponse:
    """Create a club and its first Admin account.

    The caller does not need a token: this is the public entry point that
    bootstraps a brand-new club.
    """
    try:
        return service.register(body)
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc
