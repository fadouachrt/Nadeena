"""Errors raised by the member business layer."""


class MemberServiceError(Exception):
    """A business error that the API should turn into an HTTP error."""

    def __init__(self, status_code: int, detail: str) -> None:
        """Store the HTTP status and message for the router.

        Args:
            status_code: HTTP status code for the error response.
            detail: Human-readable error message.

        """
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail
