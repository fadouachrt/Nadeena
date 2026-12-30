"""HTTP endpoints for the club-scoped members directory.

Both roles may read the directory, but a Department Leader only ever sees
members of their own department (enforced in the service). The router
resolves the current account, enforces club membership, and maps
``MemberServiceError`` to HTTP errors. All data work happens in the service.
"""

from typing import Annotated, Literal, NoReturn
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from supabase import Client

from app.auth.permissions import require_club_member
from app.auth.utils import CurrentUser, get_current_user
from app.members.errors import MemberServiceError
from app.members.exporter import ExportFormat
from app.members.repository import MemberRepository
from app.members.schemas import MemberListResponse, MemberResponse
from app.members.service import MemberService
from app.shared import get_db

router = APIRouter(prefix="/clubs/{club_id}/members", tags=["members"])

MemberRoleFilter = Literal["admin", "department_leader", "member"]


def get_member_service(
    db: Annotated[Client, Depends(get_db)],
) -> MemberService:
    """Build the member service with the shared Supabase client."""
    return MemberService(MemberRepository(db))


def _raise_http_error(exc: MemberServiceError) -> NoReturn:
    """Translate a service error into the HTTP error the API should return."""
    raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.get("", response_model=MemberListResponse)
def list_members(
    club_id: UUID,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    service: Annotated[MemberService, Depends(get_member_service)],
    search: str | None = Query(default=None, min_length=1, max_length=150),
    department_id: UUID | None = None,
    role: MemberRoleFilter | None = None,
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> MemberListResponse:
    """List members of the club (visibility depends on the caller's role)."""
    require_club_member(club_id, user)
    try:
        return service.list_members(
            str(club_id),
            user,
            search=search,
            department_id=str(department_id) if department_id is not None else None,
            role=role,
            limit=limit,
            offset=offset,
        )
    except MemberServiceError as exc:
        _raise_http_error(exc)


@router.get("/export")
def export_members(
    club_id: UUID,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    service: Annotated[MemberService, Depends(get_member_service)],
    search: str | None = Query(default=None, min_length=1, max_length=150),
    department_id: UUID | None = None,
    role: MemberRoleFilter | None = None,
    export_format: Annotated[ExportFormat, Query(alias="format")] = "csv",
) -> Response:
    """Export the members matching the filters as a downloadable CSV or PDF file."""
    require_club_member(club_id, user)
    try:
        result = service.export_members(
            str(club_id),
            user,
            search=search,
            department_id=str(department_id) if department_id is not None else None,
            role=role,
            export_format=export_format,
        )
    except MemberServiceError as exc:
        _raise_http_error(exc)
    return Response(
        content=result.content,
        media_type=result.media_type,
        headers={
            "Content-Disposition": f'attachment; filename="{result.filename}"',
        },
    )


@router.get("/{member_id}", response_model=MemberResponse)
def get_member(
    club_id: UUID,
    member_id: UUID,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    service: Annotated[MemberService, Depends(get_member_service)],
) -> MemberResponse:
    """Return one member visible to the caller."""
    require_club_member(club_id, user)
    try:
        return service.get_member(str(club_id), str(member_id), user)
    except MemberServiceError as exc:
        _raise_http_error(exc)


@router.delete("/{member_id}", status_code=204)
def delete_member(
    club_id: UUID,
    member_id: UUID,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    service: Annotated[MemberService, Depends(get_member_service)],
) -> None:
    """Permanently delete a member from the club (Admin only).

    For managers with a linked club account, this also removes their account
    and deletes their Supabase Auth user so they can no longer log in.
    """
    require_club_member(club_id, user)
    if user.role != "admin":
        raise HTTPException(403, "Only club admins can manage membership")
    try:
        service.delete_member(str(club_id), str(member_id), user)
    except MemberServiceError as exc:
        _raise_http_error(exc)
