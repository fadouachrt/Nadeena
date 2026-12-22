"""Role checks shared by club-scoped routers."""

from uuid import UUID

from fastapi import HTTPException

from app.auth.utils import CurrentUser


def require_club_member(club_id: UUID, user: CurrentUser) -> None:
    """Ensure the user belongs to the club in the URL.

    Args:
        club_id: Club id taken from the request path.
        user: Account context resolved from the bearer token.

    Raises:
        HTTPException: 403 when the user belongs to a different club.

    """
    if user.club_id != club_id:
        raise HTTPException(403, "Not a member of this club")


def require_admin(club_id: UUID, user: CurrentUser) -> None:
    """Ensure the user is an Admin of the club in the URL.

    Args:
        club_id: Club id taken from the request path.
        user: Account context resolved from the bearer token.

    Raises:
        HTTPException: 403 when the user is not in the club or is not an Admin.

    """
    require_club_member(club_id, user)
    if user.role != "admin":
        raise HTTPException(403, "Only club admins can manage departments")


def require_department_access(
    club_id: UUID,
    department_id: UUID,
    user: CurrentUser,
) -> None:
    """Allow an Admin, or a Department Leader of the requested department.

    Args:
        club_id: Club id taken from the request path.
        department_id: Department id taken from the request path.
        user: Account context resolved from the bearer token.

    Raises:
        HTTPException: 403 when the user is not in the club or cannot view this department.

    """
    require_club_member(club_id, user)
    if user.role == "admin":
        return
    if user.role == "department_leader" and user.department_id == department_id:
        return
    raise HTTPException(403, "You can only view your own department")
