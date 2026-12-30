"""HTTP endpoints for club invite management.

Previewing and redeeming an invite are public auth flows and live in
``app.routers.auth``; creating, listing and revoking invites are
club-scoped and Admin-only, like the department endpoints, so they live
here with the other ``/clubs/{club_id}`` routers.
"""

import os
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException

from app.auth.errors import AuthServiceError
from app.auth.permissions import require_admin
from app.auth.schemas import (
    CreateInviteRequest,
    CreateInviteResponse,
    InvitationListItemResponse,
)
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


@router.get("", response_model=list[InvitationListItemResponse])
def list_pending_invites(
    club_id: UUID,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    service: Annotated[AuthService, Depends(get_auth_service)],
) -> list[InvitationListItemResponse]:
    """List the club's pending invites, newest first (Admin only).

    Pending means not yet redeemed and not expired. Links cannot be
    re-shown (only token hashes are stored); each item carries its
    invite code as the reference.
    """
    require_admin(club_id, user)
    try:
        return service.list_pending_invites(club_id)
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.delete("/{invite_id}", status_code=204)
def revoke_invite(
    club_id: UUID,
    invite_id: UUID,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    service: Annotated[AuthService, Depends(get_auth_service)],
) -> None:
    """Revoke a pending invite (Admin only): its link stops working at once."""
    require_admin(club_id, user)
    try:
        service.revoke_invite(club_id, invite_id)
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc
