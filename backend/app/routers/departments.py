"""HTTP endpoints for club-scoped department CRUD.

Admins manage all departments in their club; a Department Leader may read only
their own department. The router resolves the current account, enforces club and
role access, and maps ``DepartmentServiceError`` to HTTP errors. All data work
happens in the service.
"""

from typing import Annotated, NoReturn
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from supabase import Client

from app.auth.permissions import require_admin, require_department_access
from app.auth.utils import CurrentUser, get_current_user
from app.departments.errors import DepartmentServiceError
from app.departments.repository import DepartmentRepository
from app.departments.schemas import (
    DepartmentCreate,
    DepartmentResponse,
    DepartmentUpdate,
)
from app.departments.service import DepartmentService
from app.shared import get_db

router = APIRouter(prefix="/clubs/{club_id}/departments", tags=["departments"])


def get_department_service(
    db: Annotated[Client, Depends(get_db)],
) -> DepartmentService:
    """Build the department service with the shared Supabase client."""
    return DepartmentService(DepartmentRepository(db))


def _raise_http_error(exc: DepartmentServiceError) -> NoReturn:
    """Translate a service error into the HTTP error the API should return."""
    raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.post("", response_model=DepartmentResponse, status_code=201)
def create_department(
    club_id: UUID,
    body: DepartmentCreate,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    service: Annotated[DepartmentService, Depends(get_department_service)],
) -> DepartmentResponse:
    """Create a department in the club from the URL (Admin only)."""
    require_admin(club_id, user)
    try:
        return service.create(str(club_id), body)
    except DepartmentServiceError as exc:
        _raise_http_error(exc)


@router.get("", response_model=list[DepartmentResponse])
def list_departments(
    club_id: UUID,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    service: Annotated[DepartmentService, Depends(get_department_service)],
    search: str | None = Query(default=None, min_length=1, max_length=150),
) -> list[DepartmentResponse]:
    """List departments in the club, optionally filtered by search (Admin only)."""
    require_admin(club_id, user)
    try:
        if search is None:
            return service.list(str(club_id))
        return service.search(str(club_id), search)
    except DepartmentServiceError as exc:
        _raise_http_error(exc)


@router.get("/{department_id}", response_model=DepartmentResponse)
def get_department(
    club_id: UUID,
    department_id: UUID,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    service: Annotated[DepartmentService, Depends(get_department_service)],
) -> DepartmentResponse:
    """Return one department in the club (Admin or its Department Leader)."""
    require_department_access(club_id, department_id, user)
    try:
        return service.get(str(club_id), str(department_id))
    except DepartmentServiceError as exc:
        _raise_http_error(exc)


@router.patch("/{department_id}", response_model=DepartmentResponse)
def update_department(
    club_id: UUID,
    department_id: UUID,
    body: DepartmentUpdate,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    service: Annotated[DepartmentService, Depends(get_department_service)],
) -> DepartmentResponse:
    """Update the supplied department fields (Admin only)."""
    require_admin(club_id, user)
    try:
        return service.update(str(club_id), str(department_id), body)
    except DepartmentServiceError as exc:
        _raise_http_error(exc)


@router.delete("/{department_id}", status_code=204)
def delete_department(
    club_id: UUID,
    department_id: UUID,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    service: Annotated[DepartmentService, Depends(get_department_service)],
) -> None:
    """Delete a department that is not referenced by other records (Admin only)."""
    require_admin(club_id, user)
    try:
        service.delete(str(club_id), str(department_id))
    except DepartmentServiceError as exc:
        _raise_http_error(exc)
