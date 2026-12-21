"""Request and response shapes for the department CRUD API."""

import re
from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

COLOR_PATTERN = re.compile(r"^#[0-9A-Fa-f]{6}$")


def _clean_name(value: str) -> str:
    """Trim a department name and reject blank values."""
    cleaned = value.strip()
    if not cleaned:
        raise ValueError("name must not be blank")
    return cleaned


def _clean_color(value: str) -> str:
    """Normalize a hex calendar color to uppercase ``#RRGGBB``."""
    color = value.strip().upper()
    if not COLOR_PATTERN.fullmatch(color):
        raise ValueError("calendar_color must be a hex color like #3B82F6")
    return color


class DepartmentCreate(BaseModel):
    """Body for creating a department in the club from the URL."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "name": "External Relations",
                    "description": "Builds partnerships with guests and sponsors.",
                    "calendar_color": "#5355D9",
                }
            ]
        }
    )

    name: str = Field(min_length=1, max_length=100)
    description: str | None = None
    calendar_color: str = Field(default="#3B82F6", pattern=COLOR_PATTERN.pattern)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        """Reject a name that is only whitespace."""
        return _clean_name(value)

    @field_validator("calendar_color")
    @classmethod
    def validate_color(cls, value: str) -> str:
        """Normalize the supplied hex color."""
        return _clean_color(value)


class DepartmentUpdate(BaseModel):
    """Partial body for updating a department.

    Omitted fields stay unchanged. An explicit ``null`` description clears it.
    """

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "name": "External Partnerships",
                    "calendar_color": "#2E9B6F",
                }
            ]
        }
    )

    name: str | None = Field(default=None, min_length=1, max_length=100)
    description: str | None = None
    calendar_color: str | None = Field(default=None, pattern=COLOR_PATTERN.pattern)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str | None) -> str:
        """Reject an explicit null or a name that is only whitespace."""
        if value is None:
            raise ValueError("name cannot be null")
        return _clean_name(value)

    @field_validator("calendar_color")
    @classmethod
    def validate_color(cls, value: str | None) -> str:
        """Reject an explicit null and normalize a supplied hex color."""
        if value is None:
            raise ValueError("calendar_color cannot be null")
        return _clean_color(value)


class DepartmentResponse(BaseModel):
    """Department fields returned by the CRUD endpoints."""

    id: UUID
    club_id: UUID
    name: str
    description: str | None
    calendar_color: str
    created_at: datetime
