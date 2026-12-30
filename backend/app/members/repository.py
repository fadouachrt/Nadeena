"""Supabase access for the members directory.

The service layer only sees validated ``MemberRecord`` objects and typed
``MemberServiceError`` failures. No business rules live here: the caller
passes the already-resolved department scope and filters, and the repository
turns them into ``roster_members`` queries (with department names and account
role/position enriched in batch, like the departments search).
"""

from typing import Any

from pydantic import ValidationError
from supabase import Client

from app.members.errors import MemberServiceError
from app.members.models import MemberRecord, RemovedMember

TABLE = "roster_members"
COLUMNS = "id, club_id, department_id, account_id, full_name, email, joined_at"


def _is_foreign_key_violation(exc: Exception) -> bool:
    """Recognize an ON DELETE RESTRICT failure from Supabase/Postgres.

    Args:
        exc: Exception raised by the Supabase client.

    Returns:
        True when the exception is a foreign key violation.

    """
    if getattr(exc, "code", None) == "23503":
        return True
    return "foreign key constraint" in str(exc).lower()


def _search_pattern(query: str) -> str:
    """Build an ``ILIKE`` pattern from a user search term.

    Commas and parentheses would break (or inject into) the ``or_`` filter
    syntax, so they are treated as separators instead of filter syntax.

    Args:
        query: Search term entered by the user.

    Returns:
        An ``%term%`` pattern with filter separators removed from the term.

    """
    term = query.strip().replace(",", " ").replace("(", " ").replace(")", " ")
    return f"%{term}%"


class MemberRepository:
    """Access the ``roster_members`` table through Supabase.

    Example:
        repository = MemberRepository(db)
        page, total = repository.list_members(club_id, limit=20, offset=0)
        member = repository.get_member(club_id, member_id)
        repository.delete_member(club_id, member_id)

    """

    def __init__(self, db: Client) -> None:
        """Use the Supabase client supplied by the request dependency.

        Args:
            db: Client used for all table queries.

        """
        self.db = db

    def list_members(
        self,
        club_id: str,
        *,
        department_id: str | None = None,
        search: str | None = None,
        role: str | None = None,
        limit: int = 20,
        offset: int = 0,
    ) -> tuple[list[MemberRecord], int]:
        """List one page of members in a club, with the matching total.

        Args:
            club_id: Id of the club from the request URL.
            department_id: Restrict to this department, or None for the whole club.
            search: Optional term matched against ``full_name`` and ``email``.
            role: Optional effective role: ``admin``, ``department_leader``,
                or ``member`` (roster members without an account).
            limit: Maximum number of rows to return (the page size).
            offset: Number of matching rows to skip before this page.

        Raises:
            MemberServiceError: 500 when a query or row mapping fails.

        Returns:
            A tuple of the page's validated member records (ordered by
            ``full_name``) and the total number of members matching the
            filters, ignoring ``limit``/``offset``.

        """
        resolved = self._role_account_filter(club_id, role, "Could not list members")
        if resolved is None:
            return [], 0
        only_members, account_ids = resolved

        filters = self._filters(
            club_id,
            department_id=department_id,
            search=search,
            only_members=only_members,
            account_ids=account_ids,
        )
        total = self._count(filters, "Could not list members")

        try:
            data: object = (
                self._apply(
                    self.db.table(TABLE).select(COLUMNS),
                    filters,
                )
                .order("full_name")
                .range(offset, offset + limit - 1)
                .execute()
                .data
            )
        except Exception as exc:
            raise MemberServiceError(500, "Could not list members") from exc
        return self._to_records(data, "Could not list members"), total

    def list_all_members(
        self,
        club_id: str,
        *,
        department_id: str | None = None,
        search: str | None = None,
        role: str | None = None,
    ) -> list[MemberRecord]:
        """List every member matching the filters, ordered by name.

        Rows are fetched in chunks so large directories do not hit the
        database row cap; chunking only affects fetching, not the result.

        Args:
            club_id: Id of the club from the request URL.
            department_id: Restrict to this department, or None for the whole club.
            search: Optional term matched against ``full_name`` and ``email``.
            role: Optional effective role filter, as in ``list_members``.

        Raises:
            MemberServiceError: 500 when a query or row mapping fails.

        Returns:
            All matching validated member records, ordered by ``full_name``.

        """
        message = "Could not export members"
        resolved = self._role_account_filter(club_id, role, message)
        if resolved is None:
            return []
        only_members, account_ids = resolved

        filters = self._filters(
            club_id,
            department_id=department_id,
            search=search,
            only_members=only_members,
            account_ids=account_ids,
        )

        records: list[MemberRecord] = []
        offset = 0
        chunk_size = 500
        while True:
            try:
                data: object = (
                    self._apply(
                        self.db.table(TABLE).select(COLUMNS),
                        filters,
                    )
                    .order("full_name")
                    .range(offset, offset + chunk_size - 1)
                    .execute()
                    .data
                )
            except Exception as exc:
                raise MemberServiceError(500, message) from exc
            page = self._to_records(data, message)
            records.extend(page)
            if len(page) < chunk_size:
                return records
            offset += chunk_size

    def _role_account_filter(
        self, club_id: str, role: str | None, message: str
    ) -> tuple[bool, list[str] | None] | None:
        """Resolve an effective-role filter to roster account constraints.

        Args:
            club_id: Id of the club from the request URL.
            role: Effective role filter, or None for no role filter.
            message: Error detail to use when account lookup fails.

        Raises:
            MemberServiceError: 500 when the account lookup fails.

        Returns:
            ``(only_members, account_ids)``: keep only account-less members,
            or only the given accounts, or neither for no role filter.
            None when a manager role has no accounts (empty result).

        """
        if role == "member":
            return True, None
        if role in ("admin", "department_leader"):
            account_ids = self._account_ids_for_role(club_id, role, message)
            if not account_ids:
                return None
            return False, account_ids
        return False, None

    def get_member(
        self,
        club_id: str,
        member_id: str,
        *,
        department_id: str | None = None,
    ) -> MemberRecord | None:
        """Load one member by its club id and member id.

        Args:
            club_id: Id of the club from the request URL.
            member_id: Id of the roster member from the request URL.
            department_id: Restrict to this department, or None for the whole club.

        Raises:
            MemberServiceError: 500 when the query or row mapping fails.

        Returns:
            The matching member, or None when it does not exist in scope.

        """
        query = self.db.table(TABLE).select(COLUMNS).eq("club_id", club_id).eq("id", member_id)
        if department_id is not None:
            query = query.eq("department_id", department_id)
        try:
            data: object = query.limit(1).execute().data
        except Exception as exc:
            raise MemberServiceError(500, "Could not load the member") from exc

        rows = self._to_records(data, "Could not load the member")
        return rows[0] if rows else None

    def delete_member(self, club_id: str, member_id: str) -> bool:
        """Delete one member from a club.

        Args:
            club_id: Id of the club that owns the member.
            member_id: Id of the roster member to delete.

        Raises:
            MemberServiceError: 409 when event task assignments still
                reference the member.
            MemberServiceError: 500 when the delete fails unexpectedly.

        Returns:
            True when a row was deleted, False when no row was found.

        """
        try:
            data: object = (
                self.db.table(TABLE)
                .delete()
                .eq("club_id", club_id)
                .eq("id", member_id)
                .execute()
                .data
            )
        except Exception as exc:
            if _is_foreign_key_violation(exc):
                raise MemberServiceError(
                    409, "Member is still assigned to event tasks"
                ) from exc
            raise MemberServiceError(500, "Could not delete the member") from exc

        if not isinstance(data, list):
            raise MemberServiceError(500, "Could not delete the member")
        return len(data) > 0

    def count_admins(self, club_id: str) -> int:
        """Count admin accounts in a club.

        Args:
            club_id: Id of the club from the request URL.

        Raises:
            MemberServiceError: 500 when the query fails.

        Returns:
            Number of admin accounts in the club.

        """
        try:
            response = (
                self.db.table("accounts")
                .select("id", count="exact")
                .eq("club_id", club_id)
                .eq("role", "admin")
                .execute()
            )
        except Exception as exc:
            raise MemberServiceError(500, "Could not delete the member") from exc
        if not isinstance(response.count, int):
            raise MemberServiceError(500, "Could not delete the member")
        return response.count

    def remove_member(self, club_id: str, member_id: str) -> RemovedMember:
        """Remove a roster member (and linked account, if any) atomically.

        Calls the ``remove_club_member`` database function so the
        manager/roster integrity trigger is satisfied within one transaction.

        Args:
            club_id: Id of the club that owns the member.
            member_id: Id of the roster member to remove.

        Raises:
            MemberServiceError: 404 when the member does not exist in the club.
            MemberServiceError: 409 when event task assignments still
                reference the member.
            MemberServiceError: 500 when the remove fails unexpectedly.

        Returns:
            Details of the removed member, including ``user_id`` when a
            manager account was removed.

        """
        try:
            response = self.db.rpc(
                "remove_club_member",
                {
                    "p_club_id": club_id,
                    "p_member_id": member_id,
                },
            ).execute()
        except Exception as exc:
            message = str(exc).upper()
            if "MEMBER_NOT_FOUND" in message:
                raise MemberServiceError(404, "Member not found") from exc
            if _is_foreign_key_violation(exc):
                raise MemberServiceError(
                    409, "Member is still assigned to event tasks"
                ) from exc
            raise MemberServiceError(500, "Could not delete the member") from exc

        rows_data: object = response.data
        if not isinstance(rows_data, list) or not rows_data:
            raise MemberServiceError(500, "Could not delete the member")
        row_data: object = rows_data[0]
        if not isinstance(row_data, dict):
            raise MemberServiceError(500, "Could not delete the member")
        try:
            return RemovedMember.model_validate(row_data)
        except (ValidationError, TypeError, ValueError) as exc:
            raise MemberServiceError(500, "Could not delete the member") from exc

    def delete_auth_user(self, user_id: str) -> None:
        """Delete the Supabase Auth user for a fully removed manager.

        The club rows are already gone, so the member no longer has access.
        A missing auth user is treated as success (already deleted).

        Args:
            user_id: Id of the Supabase auth user to delete.

        Raises:
            MemberServiceError: 500 when Supabase cannot delete the user.

        """
        try:
            self.db.auth.admin.delete_user(user_id)
        except Exception as exc:
            code = getattr(exc, "code", None)
            status = getattr(exc, "status", None)
            message = str(exc).lower()
            if code in {"user_not_found"} or status == 404 or "not found" in message:
                return
            raise MemberServiceError(500, "Could not delete the member's auth account") from exc

    def _filters(
        self,
        club_id: str,
        *,
        department_id: str | None,
        search: str | None,
        only_members: bool,
        account_ids: list[str] | None,
    ) -> dict[str, Any]:
        """Pack the shared list filters into one dictionary.

        Args:
            club_id: Id of the club from the request URL.
            department_id: Restrict to this department, or None for the whole club.
            search: Optional term matched against ``full_name`` and ``email``.
            only_members: True to keep only members without an account.
            account_ids: Account ids to keep, or None for no account filter.

        Returns:
            Filter values ready for ``_apply``.

        """
        return {
            "club_id": club_id,
            "department_id": department_id,
            "search": _search_pattern(search) if search and search.strip() else None,
            "only_members": only_members,
            "account_ids": account_ids,
        }

    @staticmethod
    def _apply(query: Any, filters: dict[str, Any]) -> Any:
        """Apply packed member filters to a ``roster_members`` query.

        Args:
            query: Supabase query builder for the ``roster_members`` table.
            filters: Filter values produced by ``_filters``.

        Returns:
            The same query builder with every filter applied.

        """
        query = query.eq("club_id", filters["club_id"])
        if filters["department_id"] is not None:
            query = query.eq("department_id", filters["department_id"])
        if filters["search"] is not None:
            pattern = filters["search"]
            query = query.or_(f"full_name.ilike.{pattern},email.ilike.{pattern}")
        if filters["only_members"]:
            query = query.is_("account_id", "null")
        elif filters["account_ids"] is not None:
            query = query.in_("account_id", filters["account_ids"])
        return query

    def _count(self, filters: dict[str, Any], message: str) -> int:
        """Count members matching the packed filters.

        Args:
            filters: Filter values produced by ``_filters``.
            message: Error detail to use when the query fails.

        Raises:
            MemberServiceError: 500 when the query fails or reports no count.

        Returns:
            Number of matching members, ignoring limit/offset.

        """
        try:
            response = self._apply(
                self.db.table(TABLE).select("id", count="exact"),
                filters,
            ).execute()
        except Exception as exc:
            raise MemberServiceError(500, message) from exc
        if not isinstance(response.count, int):
            raise MemberServiceError(500, message)
        return response.count

    def _account_ids_for_role(self, club_id: str, role: str, message: str) -> list[str]:
        """Return account ids with one role in the club.

        Args:
            club_id: Id of the club from the request URL.
            role: Account role to look up (``admin`` or ``department_leader``).
            message: Error detail to use when the query fails.

        Raises:
            MemberServiceError: 500 when the query fails or rows are malformed.

        Returns:
            Account ids with the given role.

        """
        try:
            data: object = (
                self.db.table("accounts")
                .select("id")
                .eq("club_id", club_id)
                .eq("role", role)
                .execute()
                .data
            )
        except Exception as exc:
            raise MemberServiceError(500, message) from exc

        account_ids: list[str] = []
        for row in self._rows(data, message):
            account_id = row.get("id")
            if isinstance(account_id, str):
                account_ids.append(account_id)
        return account_ids

    def _to_records(self, data: object, message: str) -> list[MemberRecord]:
        """Enrich roster rows with department names and account role/position.

        Args:
            data: Raw ``data`` value returned by Supabase.
            message: Error detail to use when a query or mapping fails.

        Raises:
            MemberServiceError: 500 when the data is not a list of rows, a
                follow-up query fails, or a row does not match the roster shape.

        Returns:
            Validated member records, in the order the rows were returned.

        """
        rows = self._rows(data, message)
        department_names = self._department_names(rows, message)
        accounts = self._accounts(rows, message)

        records: list[MemberRecord] = []
        for row in rows:
            account = accounts.get(row.get("account_id")) if row.get("account_id") else None
            values = dict(row)
            values["department_name"] = department_names.get(row.get("department_id"))
            values["role"] = account[0] if account else "member"
            values["position"] = account[1] if account else None
            try:
                records.append(MemberRecord.model_validate(values))
            except (ValidationError, TypeError, ValueError) as exc:
                raise MemberServiceError(500, message) from exc
        return records

    def _department_names(
        self, rows: list[dict[str, Any]], message: str
    ) -> dict[str, str]:
        """Map department ids in the rows to department names.

        Args:
            rows: Roster rows being converted to records.
            message: Error detail to use when the query fails.

        Raises:
            MemberServiceError: 500 when the query fails or rows are malformed.

        Returns:
            Department id to department name for the departments in the rows.

        """
        department_ids = sorted(
            {row["department_id"] for row in rows if isinstance(row.get("department_id"), str)}
        )
        if not department_ids:
            return {}

        try:
            data: object = (
                self.db.table("departments")
                .select("id, name")
                .in_("id", department_ids)
                .execute()
                .data
            )
        except Exception as exc:
            raise MemberServiceError(500, message) from exc

        names: dict[str, str] = {}
        for row in self._rows(data, message):
            department_id = row.get("id")
            name = row.get("name")
            if isinstance(department_id, str) and isinstance(name, str):
                names[department_id] = name
        return names

    def _accounts(
        self, rows: list[dict[str, Any]], message: str
    ) -> dict[str, tuple[str, str | None]]:
        """Map account ids in the rows to (role, position) pairs.

        Args:
            rows: Roster rows being converted to records.
            message: Error detail to use when the query fails.

        Raises:
            MemberServiceError: 500 when the query fails or rows are malformed.

        Returns:
            Account id to (role, position) for the accounts in the rows.

        """
        account_ids = sorted(
            {row["account_id"] for row in rows if isinstance(row.get("account_id"), str)}
        )
        if not account_ids:
            return {}

        try:
            data: object = (
                self.db.table("accounts")
                .select("id, role, position")
                .in_("id", account_ids)
                .execute()
                .data
            )
        except Exception as exc:
            raise MemberServiceError(500, message) from exc

        accounts: dict[str, tuple[str, str | None]] = {}
        for row in self._rows(data, message):
            account_id = row.get("id")
            role = row.get("role")
            position = row.get("position")
            if isinstance(account_id, str) and isinstance(role, str):
                accounts[account_id] = (role, position if isinstance(position, str) else None)
        return accounts

    @staticmethod
    def _rows(data: object, message: str) -> list[dict[str, Any]]:
        """Check that Supabase returned a list of row dictionaries.

        Args:
            data: Raw ``data`` value returned by Supabase.
            message: Error detail to use when the value is malformed.

        Raises:
            MemberServiceError: 500 when the data is not a list of rows.

        Returns:
            Row dictionaries.

        """
        if not isinstance(data, list):
            raise MemberServiceError(500, message)
        rows: list[dict[str, Any]] = []
        for row in data:
            if not isinstance(row, dict):
                raise MemberServiceError(500, message)
            rows.append(row)
        return rows
