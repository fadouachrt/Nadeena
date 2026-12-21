"""Supabase access for department CRUD.

The service layer only sees validated ``DepartmentRecord`` objects and typed
``DepartmentServiceError`` failures. No business rules live here.
"""

from typing import Any

from pydantic import ValidationError
from supabase import Client

from app.departments.errors import DepartmentServiceError
from app.departments.models import DepartmentRecord
from app.departments.schemas import DepartmentCreate, DepartmentUpdate

TABLE = "departments"
COLUMNS = "id, club_id, name, description, calendar_color, created_at"


def _is_unique_violation(exc: Exception) -> bool:
    """Recognize a UNIQUE constraint failure from Supabase/Postgres."""
    if getattr(exc, "code", None) == "23505":
        return True
    message = str(exc).lower()
    return "duplicate key" in message or "unique constraint" in message


def _is_foreign_key_violation(exc: Exception) -> bool:
    """Recognize an ON DELETE RESTRICT failure from Supabase/Postgres."""
    if getattr(exc, "code", None) == "23503":
        return True
    return "foreign key constraint" in str(exc).lower()


class DepartmentRepository:
    """Access the ``departments`` table through Supabase.

    Example:
        repository = DepartmentRepository(db)
        rows = repository.list(club_id)
        created = repository.insert(club_id, DepartmentCreate(name="Media"))

    """

    def __init__(self, db: Client) -> None:
        """Use the Supabase client supplied by the request dependency.

        Args:
            db: Client used for all table queries.

        """
        self.db = db

    def list(self, club_id: str) -> list[DepartmentRecord]:
        """List all departments in a club, ordered by name.

        Args:
            club_id: Id of the club from the request URL.

        Raises:
            DepartmentServiceError: 500 when the query or row mapping fails.

        Returns:
            Validated department rows for that club.

        """
        try:
            data: object = (
                self.db.table(TABLE)
                .select(COLUMNS)
                .eq("club_id", club_id)
                .order("name")
                .execute()
                .data
            )
        except Exception as exc:
            raise DepartmentServiceError(500, "Could not list departments") from exc
        return self._records(data, "Could not list departments")

    def get(self, club_id: str, department_id: str) -> DepartmentRecord | None:
        """Load one department by its club id and department id.

        Args:
            club_id: Id of the club from the request URL.
            department_id: Id of the department from the request URL.

        Raises:
            DepartmentServiceError: 500 when the query or row mapping fails.

        Returns:
            The matching department, or None when it does not exist.

        """
        try:
            data: object = (
                self.db.table(TABLE)
                .select(COLUMNS)
                .eq("club_id", club_id)
                .eq("id", department_id)
                .limit(1)
                .execute()
                .data
            )
        except Exception as exc:
            raise DepartmentServiceError(500, "Could not load the department") from exc

        rows = self._records(data, "Could not load the department")
        return rows[0] if rows else None

    def insert(self, club_id: str, payload: DepartmentCreate) -> DepartmentRecord:
        """Insert a new department into a club.

        Args:
            club_id: Id of the club that owns the department.
            payload: Validated fields for the new department.

        Raises:
            DepartmentServiceError: 409 when the name is already used in the club.
            DepartmentServiceError: 500 when the insert or row mapping fails.

        Returns:
            The inserted department row.

        """
        row: dict[str, Any] = {
            "club_id": club_id,
            "name": payload.name,
            "description": payload.description,
            "calendar_color": payload.calendar_color,
        }
        try:
            data: object = self.db.table(TABLE).insert(row).execute().data
        except Exception as exc:
            if _is_unique_violation(exc):
                raise DepartmentServiceError(
                    409, "A department with this name already exists"
                ) from exc
            raise DepartmentServiceError(500, "Could not create the department") from exc

        rows = self._records(data, "Could not create the department")
        if not rows:
            raise DepartmentServiceError(500, "Could not create the department")
        return rows[0]

    def update(
        self,
        club_id: str,
        department_id: str,
        payload: DepartmentUpdate,
    ) -> DepartmentRecord | None:
        """Update only the fields supplied in the payload.

        Args:
            club_id: Id of the club that owns the department.
            department_id: Id of the department to update.
            payload: Partial department fields from the PATCH endpoint.

        Raises:
            DepartmentServiceError: 409 when the new name is already used.
            DepartmentServiceError: 500 when the update or row mapping fails.

        Returns:
            The updated department row, or None when no row was found.

        """
        changes = payload.model_dump(exclude_unset=True)
        try:
            data: object = (
                self.db.table(TABLE)
                .update(changes)
                .eq("club_id", club_id)
                .eq("id", department_id)
                .execute()
                .data
            )
        except Exception as exc:
            if _is_unique_violation(exc):
                raise DepartmentServiceError(
                    409, "A department with this name already exists"
                ) from exc
            raise DepartmentServiceError(500, "Could not update the department") from exc

        rows = self._records(data, "Could not update the department")
        return rows[0] if rows else None

    def delete(self, club_id: str, department_id: str) -> bool:
        """Delete one department without cascading to linked records.

        Args:
            club_id: Id of the club that owns the department.
            department_id: Id of the department to delete.

        Raises:
            DepartmentServiceError: 409 when events, invites, or expenses
                still reference the department.
            DepartmentServiceError: 500 when the delete fails unexpectedly.

        Returns:
            True when a row was deleted, False when no row was found.

        """
        try:
            data: object = (
                self.db.table(TABLE)
                .delete()
                .eq("club_id", club_id)
                .eq("id", department_id)
                .execute()
                .data
            )
        except Exception as exc:
            if _is_foreign_key_violation(exc):
                raise DepartmentServiceError(
                    409,
                    "Department is still used by events, invites, or expenses",
                ) from exc
            raise DepartmentServiceError(500, "Could not delete the department") from exc

        if not isinstance(data, list):
            raise DepartmentServiceError(500, "Could not delete the department")
        return len(data) > 0

    @staticmethod
    def _records(data: object, message: str) -> list[DepartmentRecord]:
        """Validate Supabase rows as department records.

        Args:
            data: Raw ``data`` value returned by Supabase.
            message: Error detail to use when the value is malformed.

        Raises:
            DepartmentServiceError: 500 when the data is not a list of rows.
            DepartmentServiceError: 500 when a row does not match the table shape.

        Returns:
            Validated department records.

        """
        if not isinstance(data, list):
            raise DepartmentServiceError(500, message)

        records: list[DepartmentRecord] = []
        for row in data:
            if not isinstance(row, dict):
                raise DepartmentServiceError(500, message)
            try:
                records.append(DepartmentRecord.model_validate(row))
            except (ValidationError, TypeError, ValueError) as exc:
                raise DepartmentServiceError(500, message) from exc
        return records
