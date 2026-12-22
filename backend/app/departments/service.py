"""Department CRUD business logic.

The service owns not-found rules, empty-update rules, and conversion from
repository rows to API responses. Supabase details stay in the repository.
"""

from app.departments.errors import DepartmentServiceError
from app.departments.models import DepartmentRecord
from app.departments.repository import DepartmentRepository
from app.departments.schemas import (
    DepartmentCreate,
    DepartmentResponse,
    DepartmentUpdate,
)


class DepartmentService:
    """Create, read, update, and delete departments in a club.

    Example:
        service = DepartmentService(DepartmentRepository(db))
        departments = service.list(club_id)
        created = service.create(club_id, DepartmentCreate(name="Media"))

    """

    def __init__(self, repository: DepartmentRepository) -> None:
        """Use the single repository that talks to Supabase.

        Args:
            repository: Repository that owns the ``departments`` table access.

        """
        self.repository = repository

    def list(self, club_id: str) -> list[DepartmentResponse]:
        """Return every department in the club.

        Args:
            club_id: Id of the club from the request URL.

        Returns:
            All departments in that club, converted to API responses.

        """
        return [self._to_response(row) for row in self.repository.list(club_id)]

    def search(self, club_id: str, query: str) -> list[DepartmentResponse]:
        """Search departments by department name or leader name.

        Args:
            club_id: Id of the club from the request URL.
            query: Search term entered by the user.

        Returns:
            Matching departments, converted to API responses.

        """
        return [self._to_response(row) for row in self.repository.search(club_id, query)]

    def get(self, club_id: str, department_id: str) -> DepartmentResponse:
        """Return one department in the club.

        Args:
            club_id: Id of the club from the request URL.
            department_id: Id of the department from the request URL.

        Raises:
            DepartmentServiceError: 404 when the department does not exist.

        Returns:
            The requested department as an API response.

        """
        row = self.repository.get(club_id, department_id)
        if row is None:
            raise DepartmentServiceError(404, "Department not found")
        return self._to_response(row)

    def create(self, club_id: str, payload: DepartmentCreate) -> DepartmentResponse:
        """Create a department in the club.

        Args:
            club_id: Id of the club from the request URL.
            payload: Validated fields for the new department.

        Returns:
            The created department as an API response.

        """
        return self._to_response(self.repository.insert(club_id, payload))

    def update(
        self,
        club_id: str,
        department_id: str,
        payload: DepartmentUpdate,
    ) -> DepartmentResponse:
        """Update only the supplied fields of one department.

        Args:
            club_id: Id of the club from the request URL.
            department_id: Id of the department to update.
            payload: Partial department fields; omitted fields stay unchanged.

        Raises:
            DepartmentServiceError: 400 when no fields were supplied.
            DepartmentServiceError: 404 when the department does not exist.

        Returns:
            The updated department as an API response.

        """
        if not payload.model_dump(exclude_unset=True):
            raise DepartmentServiceError(400, "No department fields were supplied")

        row = self.repository.update(club_id, department_id, payload)
        if row is None:
            raise DepartmentServiceError(404, "Department not found")
        return self._to_response(row)

    def delete(self, club_id: str, department_id: str) -> None:
        """Delete one department.

        Args:
            club_id: Id of the club from the request URL.
            department_id: Id of the department to delete.

        Raises:
            DepartmentServiceError: 404 when the department does not exist.
            DepartmentServiceError: 409 when linked records restrict deletion.

        """
        if not self.repository.delete(club_id, department_id):
            raise DepartmentServiceError(404, "Department not found")

    @staticmethod
    def _to_response(row: DepartmentRecord) -> DepartmentResponse:
        """Convert a validated repository row into the API response shape.

        Args:
            row: Department row returned by the repository.

        Returns:
            The same fields as a ``DepartmentResponse`` model.

        """
        return DepartmentResponse.model_validate(row.model_dump())
