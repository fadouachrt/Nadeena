"""Errors raised by the department business layer."""


class DepartmentServiceError(Exception):
    """A business error that the API should turn into an HTTP error."""

    def __init__(self, status_code: int, detail: str) -> None:
        """Store the HTTP status and message for the router."""
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail
