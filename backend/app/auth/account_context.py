from dataclasses import dataclass
from typing import Literal, Optional, Protocol

Role = Literal["admin", "department_leader"]


@dataclass
class AccountContext:
    """Info about the current user and their club."""

    user_id: str
    """User ID from the users table."""

    account_id: str
    """Account ID for this club."""

    club_id: str
    """Club ID."""

    role: Role
    """Role in the club: admin or department_leader."""

    department_id: Optional[str]
    """Department ID from the linked roster member, or None."""


class ContextProvider(Protocol):
    """Any class that can return the current AccountContext."""

    async def get_context(self) -> AccountContext:
        """Get the current AccountContext."""
        ...


class StubContextProvider:
    """Fake context provider used for testing before real login works."""

    def __init__(self, context: Optional[AccountContext] = None) -> None:
        """Set a custom context or use default fake data."""
        self.context = context or AccountContext(
            user_id="user-1",
            account_id="acc-1",
            club_id="club-1",
            role="department_leader",
            department_id="dept-1",
        )

    async def get_context(self) -> AccountContext:
        """Return the fake context."""
        return self.context
