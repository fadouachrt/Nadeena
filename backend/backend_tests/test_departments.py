"""Department CRUD tests: schemas, service rules, router, and admin access."""

from datetime import UTC, datetime
from typing import Any
from uuid import UUID, uuid4

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.auth.permissions import require_admin, require_department_access
from app.auth.utils import get_current_user
from app.departments.errors import DepartmentServiceError
from app.departments.models import DepartmentRecord
from app.departments.schemas import DepartmentCreate, DepartmentUpdate
from app.departments.service import DepartmentService
from app.main import app
from app.routers.departments import get_department_service
from app.shared import get_db
from backend_tests.helpers import make_admin, make_club, make_leader

CLUB = make_club().id


def make_record(
    name: str,
    *,
    club_id: UUID = CLUB,
    **overrides: Any,
) -> DepartmentRecord:
    """Build a valid department row for fake repository tests."""
    values: dict[str, Any] = {
        "id": uuid4(),
        "club_id": club_id,
        "name": name,
        "description": None,
        "calendar_color": "#3B82F6",
        "created_at": datetime.now(UTC),
    }
    values.update(overrides)
    return DepartmentRecord.model_validate(values)


class FakeDepartmentRepository:
    """In-memory stand-in for DepartmentRepository (no Supabase needed)."""

    def __init__(
        self,
        records: list[DepartmentRecord] | None = None,
        *,
        fail_delete: bool = False,
    ) -> None:
        """Store records by id and optionally simulate a RESTRICT failure."""
        self.records = {str(row.id): row for row in records or []}
        self.fail_delete = fail_delete

    def list(self, club_id: str) -> list[DepartmentRecord]:
        rows = [row for row in self.records.values() if str(row.club_id) == club_id]
        return sorted(rows, key=lambda row: row.name)

    def search(self, club_id: str, query: str) -> list[DepartmentRecord]:
        term = query.strip().lower()
        if not term:
            return self.list(club_id)
        return [row for row in self.list(club_id) if term in row.name.lower()]

    def get(self, club_id: str, department_id: str) -> DepartmentRecord | None:
        row = self.records.get(department_id)
        return row if row is not None and str(row.club_id) == club_id else None

    def insert(self, club_id: str, payload: DepartmentCreate) -> DepartmentRecord:
        if any(
            row.name == payload.name and str(row.club_id) == club_id
            for row in self.records.values()
        ):
            raise DepartmentServiceError(409, "A department with this name already exists")
        row = make_record(
            payload.name,
            club_id=UUID(club_id),
            description=payload.description,
            calendar_color=payload.calendar_color,
        )
        self.records[str(row.id)] = row
        return row

    def update(
        self,
        club_id: str,
        department_id: str,
        payload: DepartmentUpdate,
    ) -> DepartmentRecord | None:
        row = self.get(club_id, department_id)
        if row is None:
            return None
        changes = payload.model_dump(exclude_unset=True)
        if "name" in changes:
            duplicate = any(
                other.name == changes["name"]
                and other.id != row.id
                and str(other.club_id) == club_id
                for other in self.records.values()
            )
            if duplicate:
                raise DepartmentServiceError(409, "A department with this name already exists")
        updated = row.model_copy(update=changes)
        self.records[department_id] = updated
        return updated

    def delete(self, club_id: str, department_id: str) -> bool:
        if self.fail_delete:
            raise DepartmentServiceError(
                409,
                "Department is still used by events, invites, or expenses",
            )
        if self.get(club_id, department_id) is None:
            return False
        del self.records[department_id]
        return True


def service_with(*records: DepartmentRecord, **kwargs: Any) -> DepartmentService:
    """Create a service backed by the fake repository."""
    return DepartmentService(FakeDepartmentRepository(list(records), **kwargs))


# ---------- schemas ----------


def test_create_schema_normalizes_name_and_color() -> None:
    payload = DepartmentCreate(name="  Media  ", calendar_color="#5355d9")

    assert payload.name == "Media"
    assert payload.calendar_color == "#5355D9"


def test_create_schema_rejects_blank_name_and_bad_color() -> None:
    with pytest.raises(ValidationError):
        DepartmentCreate(name="   ")

    with pytest.raises(ValidationError):
        DepartmentCreate(name="Media", calendar_color="5355D9")


def test_update_schema_allows_empty_patch_but_rejects_null_fields() -> None:
    assert DepartmentUpdate().model_dump(exclude_unset=True) == {}

    with pytest.raises(ValidationError):
        DepartmentUpdate(name=None)

    with pytest.raises(ValidationError):
        DepartmentUpdate(calendar_color=None)


# ---------- service ----------


def test_service_create_list_and_get() -> None:
    service = service_with()

    created = service.create(str(CLUB), DepartmentCreate(name="Media"))
    assert created.name == "Media"
    assert created.club_id == CLUB
    assert [row.name for row in service.list(str(CLUB))] == ["Media"]
    assert service.get(str(CLUB), str(created.id)).id == created.id


def test_service_create_rejects_duplicate_name() -> None:
    service = service_with(make_record("Media"))

    with pytest.raises(DepartmentServiceError) as exc_info:
        service.create(str(CLUB), DepartmentCreate(name="Media"))

    assert exc_info.value.status_code == 409


def test_service_search_filters_departments() -> None:
    service = service_with(make_record("Media"), make_record("Design"))

    assert [row.name for row in service.search(str(CLUB), " med ")] == ["Media"]
    assert [row.name for row in service.search(str(CLUB), "   ")] == ["Design", "Media"]


def test_service_get_missing_department_returns_404() -> None:
    service = service_with()

    with pytest.raises(DepartmentServiceError) as exc_info:
        service.get(str(CLUB), str(uuid4()))

    assert exc_info.value.status_code == 404


def test_service_update_only_changes_supplied_fields() -> None:
    row = make_record("Media", description="Old description")
    service = service_with(row)

    updated = service.update(
        str(CLUB),
        str(row.id),
        DepartmentUpdate(name="  Media Team  "),
    )

    assert updated.name == "Media Team"
    assert updated.description == "Old description"
    assert updated.calendar_color == "#3B82F6"


def test_service_update_rejects_empty_patch_and_missing_department() -> None:
    service = service_with()

    with pytest.raises(DepartmentServiceError) as exc_info:
        service.update(str(CLUB), str(uuid4()), DepartmentUpdate())

    assert exc_info.value.status_code == 400

    with pytest.raises(DepartmentServiceError) as exc_info:
        service.update(str(CLUB), str(uuid4()), DepartmentUpdate(name="Media"))

    assert exc_info.value.status_code == 404


def test_service_delete_removes_and_rejects_missing() -> None:
    row = make_record("Media")
    service = service_with(row)

    service.delete(str(CLUB), str(row.id))
    assert service.list(str(CLUB)) == []

    with pytest.raises(DepartmentServiceError) as exc_info:
        service.delete(str(CLUB), str(row.id))

    assert exc_info.value.status_code == 404


def test_service_delete_rejects_department_in_use() -> None:
    row = make_record("Media")
    service = service_with(row, fail_delete=True)

    with pytest.raises(DepartmentServiceError) as exc_info:
        service.delete(str(CLUB), str(row.id))

    assert exc_info.value.status_code == 409


# ---------- permissions ----------


def test_require_admin_allows_admin_and_rejects_leader_or_other_club() -> None:
    require_admin(CLUB, make_admin(CLUB))

    with pytest.raises(HTTPException) as exc_info:
        require_admin(CLUB, make_leader(CLUB, uuid4()))

    assert exc_info.value.status_code == 403

    with pytest.raises(HTTPException) as exc_info:
        require_admin(CLUB, make_admin(make_club().id))

    assert exc_info.value.status_code == 403


def test_require_department_access_allows_admin_and_own_leader_only() -> None:
    department_id = uuid4()
    other_department_id = uuid4()

    require_department_access(CLUB, department_id, make_admin(CLUB))
    require_department_access(CLUB, department_id, make_leader(CLUB, department_id))

    with pytest.raises(HTTPException) as exc_info:
        require_department_access(CLUB, other_department_id, make_leader(CLUB, department_id))

    assert exc_info.value.status_code == 403

    with pytest.raises(HTTPException) as exc_info:
        require_department_access(CLUB, department_id, make_admin(make_club().id))

    assert exc_info.value.status_code == 403


# ---------- router ----------


def test_router_exposes_all_department_routes() -> None:
    from fastapi.routing import APIRoute

    from app.routers.departments import router

    routes = {
        (route.path, method)
        for route in router.routes
        if isinstance(route, APIRoute)
        for method in route.methods or set()
    }

    assert ("/clubs/{club_id}/departments", "POST") in routes
    assert ("/clubs/{club_id}/departments", "GET") in routes
    assert ("/clubs/{club_id}/departments/{department_id}", "GET") in routes
    assert ("/clubs/{club_id}/departments/{department_id}", "PATCH") in routes
    assert ("/clubs/{club_id}/departments/{department_id}", "DELETE") in routes


def test_app_openapi_includes_department_routes() -> None:
    paths = app.openapi()["paths"]

    assert "/clubs/{club_id}/departments" in paths
    assert "/clubs/{club_id}/departments/{department_id}" in paths


def test_app_openapi_declares_bearer_security_scheme() -> None:
    schema = app.openapi()

    scheme = schema["components"]["securitySchemes"]["SupabaseBearer"]
    assert scheme["type"] == "http"
    assert scheme["scheme"] == "bearer"
    assert scheme["bearerFormat"] == "JWT"

    operation = schema["paths"]["/clubs/{club_id}/departments"]["post"]
    assert operation["security"] == [{"SupabaseBearer": []}]


def test_department_routes_still_require_a_bearer_token() -> None:
    app.dependency_overrides[get_db] = lambda: None
    try:
        response = TestClient(app).post(
            f"/clubs/{CLUB}/departments",
            json={"name": "Media"},
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 401
    assert response.json()["detail"] == "Missing token"


def test_create_endpoint_creates_department_for_admin() -> None:
    service = service_with()
    app.dependency_overrides[get_current_user] = lambda: make_admin(CLUB)
    app.dependency_overrides[get_department_service] = lambda: service
    try:
        response = TestClient(app).post(
            f"/clubs/{CLUB}/departments",
            json={"name": "  Media  ", "calendar_color": "#5355d9"},
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 201
    assert response.json()["name"] == "Media"
    assert response.json()["calendar_color"] == "#5355D9"


def test_create_endpoint_rejects_non_admin() -> None:
    app.dependency_overrides[get_current_user] = lambda: make_leader(CLUB, uuid4())
    app.dependency_overrides[get_department_service] = lambda: service_with()
    try:
        response = TestClient(app).post(
            f"/clubs/{CLUB}/departments",
            json={"name": "Media"},
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 403


def test_list_endpoint_filters_by_search_query() -> None:
    service = service_with(make_record("Media"), make_record("Design"))
    app.dependency_overrides[get_current_user] = lambda: make_admin(CLUB)
    app.dependency_overrides[get_department_service] = lambda: service
    try:
        response = TestClient(app).get(
            f"/clubs/{CLUB}/departments",
            params={"search": "media"},
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert [row["name"] for row in response.json()] == ["Media"]


def test_get_endpoint_allows_leader_to_view_only_their_own_department() -> None:
    own = make_record("Media")
    other = make_record("Design")
    service = service_with(own, other)

    app.dependency_overrides[get_current_user] = lambda: make_leader(CLUB, own.id)
    app.dependency_overrides[get_department_service] = lambda: service
    try:
        client = TestClient(app)
        allowed = client.get(f"/clubs/{CLUB}/departments/{own.id}")
        denied = client.get(f"/clubs/{CLUB}/departments/{other.id}")
    finally:
        app.dependency_overrides.clear()

    assert allowed.status_code == 200
    assert allowed.json()["id"] == str(own.id)
    assert denied.status_code == 403


def test_leader_cannot_list_or_mutate_departments() -> None:
    own = make_record("Media")
    service = service_with(own)

    app.dependency_overrides[get_current_user] = lambda: make_leader(CLUB, own.id)
    app.dependency_overrides[get_department_service] = lambda: service
    try:
        client = TestClient(app)
        responses = [
            client.get(f"/clubs/{CLUB}/departments"),
            client.post(f"/clubs/{CLUB}/departments", json={"name": "Design"}),
            client.patch(f"/clubs/{CLUB}/departments/{own.id}", json={"name": "Design"}),
            client.delete(f"/clubs/{CLUB}/departments/{own.id}"),
        ]
    finally:
        app.dependency_overrides.clear()

    assert [response.status_code for response in responses] == [403, 403, 403, 403]
