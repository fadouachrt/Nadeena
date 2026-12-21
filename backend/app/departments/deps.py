import os
from functools import lru_cache
from typing import Optional
from uuid import UUID

from fastapi import Depends, Header, HTTPException
from pydantic import BaseModel
from supabase import Client, ClientOptions, create_client


class CurrentUser(BaseModel):
    account_id: UUID
    club_id: UUID
    role: str                      # "admin" | "department_leader"
    department_id: Optional[UUID]  # taken from the linked roster_member


@lru_cache
def get_db() -> Client:
    return create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_KEY"])


@lru_cache
def get_auth_db() -> Client:
    """Client used only for password sign-in and recovery emails.

    Signing in saves a user session on the client and changes its Authorization
    header. Keeping a separate client prevents that session from affecting the
    shared service-role client returned by `get_db`.

    The implicit flow is required for password recovery: the recovery email
    redirects to `${FRONTEND_URL}/reset-password#access_token=...`, which the
    frontend sends back to `POST /auth/reset-password`. The default PKCE flow
    would redirect with a `?code=` that can only be exchanged with a verifier
    kept on this server, so the browser could not complete the reset.
    """
    key = os.environ.get("SUPABASE_ANON_KEY", os.environ["SUPABASE_SERVICE_KEY"])
    return create_client(
        os.environ["SUPABASE_URL"],
        key,
        ClientOptions(flow_type="implicit"),
    )


def get_current_user(
    club_id: UUID,  # read from the URL: /clubs/{club_id}/...
    authorization: str = Header(default=""),
    db: Client = Depends(get_db),
) -> CurrentUser:
    if not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Missing token")
    token = authorization[7:]
    try:
        auth_user_id = db.auth.get_user(token).user.id
    except Exception:
        raise HTTPException(401, "Invalid or expired token")

    accounts = (
        db.table("accounts")
        .select("id, role")
        .eq("user_id", str(auth_user_id))
        .eq("club_id", str(club_id))
        .execute()
        .data
    )
    if not accounts:
        raise HTTPException(403, "Not a member of this club")
    account = accounts[0]

    roster = (
        db.table("roster_members")
        .select("department_id")
        .eq("account_id", account["id"])
        .eq("club_id", str(club_id))
        .execute()
        .data
    )
    department_id = roster[0]["department_id"] if roster else None

    return CurrentUser(
        account_id=account["id"],
        club_id=club_id,
        role=account["role"],
        department_id=department_id,
    )