"""HTTP endpoints for authentication.

Registration creates a new club and its first Admin account. Login validates
an existing manager's email and password and returns their club account.
Password recovery sends a Supabase reset email and applies the new password
after the recovery token is validated.
"""

import os
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from supabase import Client

from app.auth.errors import AuthServiceError
from app.auth.repository import AuthRepository
from app.auth.schemas import (
    ForgotPasswordRequest,
    InvitePreviewResponse,
    LoginRequest,
    LoginResponse,
    MessageResponse,
    RedeemInviteRequest,
    RedeemInviteResponse,
    RegisterRequest,
    RegisterResponse,
    ResetPasswordRequest,
)
from app.auth.service import AuthService
from app.auth.utils import get_auth_db
from app.shared import get_db

router = APIRouter(prefix="/auth", tags=["auth"])


def get_auth_service(
    db: Annotated[Client, Depends(get_db)],
    auth_db: Annotated[Client, Depends(get_auth_db)],
) -> AuthService:
    """Build the auth service with the data client and the isolated auth client."""
    return AuthService(AuthRepository(db, auth_db))


def get_password_reset_redirect_url() -> str:
    """Build the frontend URL that receives the Supabase recovery link."""
    frontend_url = os.getenv("FRONTEND_URL", "http://localhost:5173").rstrip("/")
    return f"{frontend_url}/reset-password"


@router.post("/register", response_model=RegisterResponse, status_code=201)
def register(
    body: RegisterRequest,
    service: Annotated[AuthService, Depends(get_auth_service)],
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
    service: Annotated[AuthService, Depends(get_auth_service)],
) -> LoginResponse:
    """Sign in an existing manager and return their club account.

    The caller does not need a token: this is the public entry point used by the
    login screen.
    """
    try:
        return service.login(body)
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.get("/invites/preview/{invite_token}", response_model=InvitePreviewResponse)
def preview_invite(
    invite_token: str,
    service: Annotated[AuthService, Depends(get_auth_service)],
) -> InvitePreviewResponse:
    """Describe an invite for the join landing page.

    The caller does not need a token. Previewing never consumes the invite;
    expired and used invites still return 200 with their derived status so
    the page can explain what happened.
    """
    try:
        return service.preview_invite(invite_token)
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.post("/invites/redeem", response_model=RedeemInviteResponse, status_code=201)
def redeem_invite(
    body: RedeemInviteRequest,
    service: Annotated[AuthService, Depends(get_auth_service)],
) -> RedeemInviteResponse:
    """Join the invite's club, creating the account if needed.

    The caller does not need a token header: the invite token in the body
    identifies the club and target role, and the email/password either
    create a new auth account or prove an existing one.
    """
    try:
        return service.redeem_invite(body)
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.post("/forgot-password", response_model=MessageResponse)
def forgot_password(
    body: ForgotPasswordRequest,
    service: Annotated[AuthService, Depends(get_auth_service)],
) -> MessageResponse:
    """Email a password recovery link.

    The caller does not need a token. The success message is always the same so
    the endpoint does not reveal whether an account exists for the address.
    """
    try:
        service.forgot_password(body.email, get_password_reset_redirect_url())
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    return MessageResponse(
        message="If an account exists for this email, a reset link has been sent."
    )


@router.post("/reset-password", response_model=MessageResponse)
def reset_password(
    body: ResetPasswordRequest,
    service: Annotated[AuthService, Depends(get_auth_service)],
) -> MessageResponse:
    """Set a new password with the access token from the recovery link.

    The caller does not need a token header: the recovery access token in the
    body is validated before the password is changed.
    """
    try:
        service.reset_password(body.access_token, body.password)
    except AuthServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    return MessageResponse(message="Password updated.")
