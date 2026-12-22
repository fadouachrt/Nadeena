"""Authentication dependencies: auth client and current account context.

Password sign-in/recovery uses an isolated Supabase client so a user session
never mutates the shared service-role client. ``get_current_user`` resolves a
Bearer token to the account that belongs to the club in the URL.
"""

import os
from functools import lru_cache
from typing import Annotated, Any, cast
from uuid import UUID

from fastapi import Depends, HTTPException, Security
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel
from supabase import Client, ClientOptions, create_client

from app.shared import get_db


class CurrentUser(BaseModel):
    """Account context resolved from a bearer token for one club."""

    account_id: UUID
    club_id: UUID
    role: str  # "admin" | "department_leader"
    department_id: UUID | None  # taken from the linked roster_member


@lru_cache
def get_auth_db() -> Client:
    """Client used only for password sign-in and recovery emails.

    Signing in saves a user session on the client and changes its Authorization
    header. Keeping a separate client prevents that session from affecting the
    shared service-role client returned by ``get_db``.

    The implicit flow is required for password recovery: the recovery email
    redirects to ``${FRONTEND_URL}/reset-password#access_token=...``, which the
    frontend sends back to ``POST /auth/reset-password``. The default PKCE flow
    would redirect with a ``?code=`` that can only be exchanged with a verifier
    kept on this server, so the browser could not complete the reset.
    """
    key = os.environ.get("SUPABASE_ANON_KEY", os.environ["SUPABASE_SERVICE_KEY"])
    return create_client(
        os.environ["SUPABASE_URL"],
        key,
        ClientOptions(flow_type="implicit"),
    )


bearer_scheme = HTTPBearer(
    scheme_name="SupabaseBearer",
    bearerFormat="JWT",
    auto_error=False,
    description="Supabase access token from POST /auth/login (session.access_token).",
)


def get_current_user(
    club_id: UUID,  # read from the URL: /clubs/{club_id}/...
    db: Annotated[Client, Depends(get_db)],
    credentials: Annotated[HTTPAuthorizationCredentials | None, Security(bearer_scheme)],
) -> CurrentUser:
    """Resolve the Bearer token to an account that belongs to ``club_id``."""
    if credentials is None:
        raise HTTPException(401, "Missing token")
    token = credentials.credentials
    try:
        response = db.auth.get_user(token)
    except Exception:  # noqa: BLE001 - Supabase raises several token error types
        raise HTTPException(401, "Invalid or expired token")

    user = response.user if response is not None else None
    if user is None:
        raise HTTPException(401, "Invalid or expired token")
    auth_user_id = user.id

    accounts_data = (
        db.table("accounts")
        .select("id, role")
        .eq("user_id", str(auth_user_id))
        .eq("club_id", str(club_id))
        .execute()
        .data
    )
    accounts = cast(list[dict[str, Any]], accounts_data) if isinstance(accounts_data, list) else []
    if not accounts:
        raise HTTPException(403, "Not a member of this club")
    account = accounts[0]
    if not isinstance(account, dict):
        raise HTTPException(403, "Not a member of this club")

    roster_data = (
        db.table("roster_members")
        .select("department_id")
        .eq("account_id", str(account["id"]))
        .eq("club_id", str(club_id))
        .execute()
        .data
    )
    roster = cast(list[dict[str, Any]], roster_data) if isinstance(roster_data, list) else []
    roster_row = roster[0] if roster and isinstance(roster[0], dict) else None
    department_id = roster_row.get("department_id") if roster_row else None

    return CurrentUser(
        account_id=account["id"],
        club_id=club_id,
        role=account["role"],
        department_id=department_id,
    )
