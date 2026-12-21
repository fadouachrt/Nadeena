"""Internal domain models for the departments feature.

These are repository results, not API request bodies. Keeping them separate
from ``schemas.py`` means the service layer never handles raw Supabase rows.
"""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel


class DepartmentRecord(BaseModel):
    """A validated row from the ``departments`` table."""

    id: UUID
    club_id: UUID
    name: str
    description: str | None
    calendar_color: str
    created_at: datetime
