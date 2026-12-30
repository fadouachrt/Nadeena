"""HTTP endpoint for creating club invites.

Previewing and redeeming an invite are public auth flows and live in
``app.routers.auth``; creating one is club-scoped and Admin-only, like the
department endpoints, so it lives here with the other ``/clubs/{club_id}``
routers.
"""

import os
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException

from app.auth.errors import AuthServiceError
from app.auth.permissions import require_admin
from app.auth.schemas import CreateInviteRequest, CreateInviteResponse
from app.auth.service import AuthService
from app.auth.utils import CurrentUser, get_current_user
from app.routers.auth import get_auth_service

router = APIRouter(prefix="/clubs/{club_id}/invites", tags=["invites"])


def get_frontend_url() -> str:
    """Build the frontend base URL used to compose invite links."""
    return os.getenv("FRONTEND_URL", "http://localhost:5173").rstrip("/")


@router.post("", response_model=CreateInviteResponse, status_code=201)
def create_invite(
    club_id: UUID,
    body: CreateInviteRequest,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    service: Annotated[AuthService, Depends(get_auth_service)],
) -> CreateInviteResponse:
    """Create a single-use invite link for this club (Admin only).

    The response carries the one-time shareable URL; previewing and
    redeeming it are handled by the public auth endpoints.
    """
    require_admin(club_id, user)
    try:
        return service.create_invite(club_id, user.account_id, body, get_frontend_url())
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc
