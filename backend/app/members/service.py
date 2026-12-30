"""Members directory business logic.

The service owns the visibility rules: an Admin sees every member of the
club, while a Department Leader only ever sees members of their own
department. Supabase details stay in the repository.
"""

from datetime import UTC, datetime

from app.auth.utils import CurrentUser
from app.members.errors import MemberServiceError
from app.members.exporter import (
    CSV_MEDIA_TYPE,
    PDF_MEDIA_TYPE,
    ExportedFile,
    ExportFormat,
    build_csv,
    build_pdf,
)
from app.members.models import MemberRecord
from app.members.repository import MemberRepository
from app.members.schemas import MemberListResponse, MemberResponse


class MemberService:
    """List and load members visible to the signed-in account, and delete members.

    Example:
        service = MemberService(MemberRepository(db))
        page = service.list_members(club_id, user, limit=20, offset=0)
        member = service.get_member(club_id, member_id, user)

    """

    def __init__(self, repository: MemberRepository) -> None:
        """Use the single repository that talks to Supabase.

        Args:
            repository: Repository that owns the ``roster_members`` access.

        """
        self.repository = repository

    def list_members(
        self,
        club_id: str,
        user: CurrentUser,
        *,
        search: str | None = None,
        department_id: str | None = None,
        role: str | None = None,
        limit: int = 20,
        offset: int = 0,
    ) -> MemberListResponse:
        """List one page of members visible to the user.

        An Admin sees the whole club (optionally restricted to
        ``department_id``). A Department Leader only sees their own
        department, whatever ``department_id`` was requested; a leader
        without a department sees nobody.

        Args:
            club_id: Id of the club from the request URL.
            user: Account context resolved from the bearer token.
            search: Optional term matched against name and email.
            department_id: Optional department restriction (Admins only).
            role: Optional effective role filter.
            limit: Maximum number of rows to return (the page size).
            offset: Number of matching rows to skip before this page.

        Returns:
            The requested page of members with the matching total.

        """
        visible_department_id = self._visible_department_id(user, department_id)
        if user.role != "admin" and visible_department_id is None:
            return MemberListResponse(items=[], total=0, limit=limit, offset=offset)

        records, total = self.repository.list_members(
            club_id,
            department_id=visible_department_id,
            search=search,
            role=role,
            limit=limit,
            offset=offset,
        )
        return MemberListResponse(
            items=[self._to_response(row) for row in records],
            total=total,
            limit=limit,
            offset=offset,
        )

    def export_members(
        self,
        club_id: str,
        user: CurrentUser,
        *,
        export_format: ExportFormat = "csv",
        search: str | None = None,
        department_id: str | None = None,
        role: str | None = None,
    ) -> ExportedFile:
        """Export every member visible to the user, matching the filters.

        Visibility is identical to ``list_members`` (a Department Leader is
        scoped to their own department even when another department was
        requested) but without pagination: the whole filtered set is
        exported, ordered by name.

        Args:
            club_id: Id of the club from the request URL.
            user: Account context resolved from the bearer token.
            export_format: ``"csv"`` or ``"pdf"``.
            search: Optional term matched against name and email.
            department_id: Optional department restriction (Admins only).
            role: Optional effective role filter.

        Returns:
            The generated file content, its media type, and a dated
            download filename.

        """
        generated_at = datetime.now(UTC)
        visible_department_id = self._visible_department_id(user, department_id)
        if user.role != "admin" and visible_department_id is None:
            records: list[MemberRecord] = []
        else:
            records = self.repository.list_all_members(
                club_id,
                department_id=visible_department_id,
                search=search,
                role=role,
            )

        date_stamp = generated_at.date().isoformat()
        if export_format == "pdf":
            return ExportedFile(
                content=build_pdf(records, generated_at),
                media_type=PDF_MEDIA_TYPE,
                filename=f"members-{date_stamp}.pdf",
            )
        return ExportedFile(
            content=build_csv(records),
            media_type=CSV_MEDIA_TYPE,
            filename=f"members-{date_stamp}.csv",
        )

    def get_member(
        self,
        club_id: str,
        member_id: str,
        user: CurrentUser,
    ) -> MemberResponse:
        """Return one member visible to the user.

        Args:
            club_id: Id of the club from the request URL.
            member_id: Id of the roster member from the request URL.
            user: Account context resolved from the bearer token.

        Raises:
            MemberServiceError: 404 when the member does not exist, or is not
                in the Department Leader's own department.

        Returns:
            The requested member as an API response.

        """
        visible_department_id = self._visible_department_id(user, None)
        if user.role != "admin" and visible_department_id is None:
            raise MemberServiceError(404, "Member not found")

        row = self.repository.get_member(
            club_id,
            member_id,
            department_id=visible_department_id,
        )
        if row is None:
            raise MemberServiceError(404, "Member not found")
        return self._to_response(row)

    def delete_member(self, club_id: str, member_id: str, user: CurrentUser) -> None:
        """Permanently remove one member from the club.

        The caller must already be an Admin of the club (enforced by the
        router). For a plain roster member (no linked account) the roster
        row is deleted. For a manager (linked account), the roster row and
        the account are removed atomically and the Supabase Auth user is
        deleted so the person is fully erased and can no longer log in.

        Args:
            club_id: Id of the club from the request URL.
            member_id: Id of the roster member to delete.
            user: The authenticated admin performing the deletion.

        Raises:
            MemberServiceError: 404 when the member does not exist in the club.
            MemberServiceError: 409 when the member is still assigned to event
                tasks, when an admin tries to delete their own account, or when
                deleting the member would remove the club's last admin.

        """
        row = self.repository.get_member(club_id, member_id)
        if row is None:
            raise MemberServiceError(404, "Member not found")

        if row.account_id is not None:
            if str(row.account_id) == str(user.account_id):
                raise MemberServiceError(409, "You cannot delete your own account")
            if row.role == "admin" and self.repository.count_admins(club_id) <= 1:
                raise MemberServiceError(409, "You cannot delete the club's last admin")

        removed = self.repository.remove_member(club_id, member_id)

        if removed.user_id is not None:
            self.repository.delete_auth_user(str(removed.user_id))

    @staticmethod
    def _visible_department_id(user: CurrentUser, department_id: str | None) -> str | None:
        """Resolve the department restriction that applies to the user.

        Args:
            user: Account context resolved from the bearer token.
            department_id: Department requested by the caller.

        Returns:
            The requested department for an Admin, the leader's own
            department for a Department Leader, or None when the user is an
            Admin without a department restriction (or a leader with no
            department assigned).

        """
        if user.role == "admin":
            return department_id
        return str(user.department_id) if user.department_id is not None else None

    @staticmethod
    def _to_response(row: MemberRecord) -> MemberResponse:
        """Convert a validated repository row into the API response shape.

        Args:
            row: Member row returned by the repository.

        Returns:
            The same fields as a ``MemberResponse`` model.

        """
        return MemberResponse.model_validate(row.model_dump())
