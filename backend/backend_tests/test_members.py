"""Member directory tests: schemas, service scoping/slicing, router, and access."""

from datetime import date
from typing import Any
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.auth.utils import get_current_user
from app.main import app
from app.members.errors import MemberServiceError
from app.members.models import MemberRecord
from app.members.schemas import MemberListResponse, MemberResponse
from app.members.service import MemberService
from app.routers.members import get_member_service
from app.shared import get_db
from backend_tests.helpers import make_admin, make_club, make_leader, make_user

CLUB = make_club().id
DEPARTMENT_A = uuid4()
DEPARTMENT_B = uuid4()


def make_record(
    full_name: str,
    *,
    club_id: UUID = CLUB,
    department_id: UUID | None = None,
    department_name: str | None = None,
    account_id: UUID | None = None,
    email: str | None = None,
    role: str = "member",
    position: str | None = None,
    joined_at: date = date(2025, 8, 24),
) -> MemberRecord:
    """Build a valid member row for fake repository tests."""
    return MemberRecord.model_validate(
        {
            "id": uuid4(),
            "club_id": club_id,
            "department_id": department_id,
            "department_name": department_name,
            "account_id": account_id,
            "full_name": full_name,
            "email": email,
            "role": role,
            "position": position,
            "joined_at": joined_at,
        }
    )


class FakeMemberRepository:
    """In-memory stand-in for MemberRepository (no Supabase needed)."""

    def __init__(
        self,
        records: list[MemberRecord] | None = None,
        *,
        fail_delete: bool = False,
    ) -> None:
        """Store records by id and optionally simulate a RESTRICT failure."""
        self.records = {str(row.id): row for row in records or []}
        self.fail_delete = fail_delete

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
        rows = [row for row in self.records.values() if str(row.club_id) == club_id]
        if department_id is not None:
            rows = [row for row in rows if str(row.department_id) == department_id]
        if role is not None:
            rows = [row for row in rows if row.role == role]
        term = search.strip().lower() if search else ""
        if term:
            rows = [
                row
                for row in rows
                if term in row.full_name.lower() or term in (row.email or "").lower()
            ]
        rows.sort(key=lambda row: row.full_name)
        return rows[offset : offset + limit], len(rows)

    def get_member(
        self,
        club_id: str,
        member_id: str,
        *,
        department_id: str | None = None,
    ) -> MemberRecord | None:
        row = self.records.get(member_id)
        if row is None or str(row.club_id) != club_id:
            return None
        if department_id is not None and str(row.department_id) != department_id:
            return None
        return row

    def list_all_members(
        self,
        club_id: str,
        *,
        department_id: str | None = None,
        search: str | None = None,
        role: str | None = None,
    ) -> list[MemberRecord]:
        rows = [row for row in self.records.values() if str(row.club_id) == club_id]
        if department_id is not None:
            rows = [row for row in rows if str(row.department_id) == department_id]
        if role is not None:
            rows = [row for row in rows if row.role == role]
        term = search.strip().lower() if search else ""
        if term:
            rows = [
                row
                for row in rows
                if term in row.full_name.lower() or term in (row.email or "").lower()
            ]
        return sorted(rows, key=lambda row: row.full_name)

    def delete_member(self, club_id: str, member_id: str) -> bool:
        if self.fail_delete:
            raise MemberServiceError(409, "Member is still assigned to event tasks")
        row = self.records.get(member_id)
        if row is None or str(row.club_id) != club_id:
            return False
        del self.records[member_id]
        return True

    def count_admins(self, club_id: str) -> int:
        return sum(1 for row in self.records.values() if str(row.club_id) == club_id and row.role == "admin")

    def remove_member(self, club_id: str, member_id: str):
        from app.members.models import RemovedMember
        if self.fail_delete:
            raise MemberServiceError(409, "Member is still assigned to event tasks")
        row = self.records.get(member_id)
        if row is None or str(row.club_id) != club_id:
            raise MemberServiceError(404, "Member not found")
        del self.records[member_id]
        # For tests, use account_id as a stand-in user_id when present.
        return RemovedMember(
            roster_member_id=row.id,
            account_id=row.account_id,
            user_id=row.account_id,
            role=row.role if row.account_id is not None else None,
            full_name=row.full_name,
        )

    def delete_auth_user(self, user_id: str) -> None:
        self.deleted_auth_users = getattr(self, "deleted_auth_users", [])
        self.deleted_auth_users.append(user_id)


def service_with(*records: MemberRecord, **kwargs: Any) -> MemberService:
    """Create a service backed by the fake repository."""
    return MemberService(FakeMemberRepository(list(records), **kwargs))


def directory_records() -> list[MemberRecord]:
    """Members across two departments, for scoping tests."""
    return [
        make_record(
            "Maya Chen",
            department_id=DEPARTMENT_A,
            department_name="Engineering",
            email="maya.chen@alder.edu",
            role="admin",
            position="president",
            account_id=uuid4(),
        ),
        make_record(
            "Alex Morgan",
            department_id=DEPARTMENT_A,
            department_name="Engineering",
            email="alex.morgan@alder.edu",
        ),
        make_record(
            "Sofia Patel",
            department_id=DEPARTMENT_B,
            department_name="Design",
            email="sofia.patel@alder.edu",
            role="department_leader",
            position="department_leader",
            account_id=uuid4(),
        ),
        make_record("No Department Person"),
    ]


# ---------- schemas ----------


def test_member_response_accepts_regular_member() -> None:
    member = MemberResponse.model_validate(
        make_record("Alex Morgan", email="alex.morgan@alder.edu").model_dump()
    )

    assert member.role == "member"
    assert member.department_id is None
    assert member.position is None


def test_member_response_rejects_unknown_role() -> None:
    values = make_record("Alex Morgan").model_dump()
    values["role"] = "superuser"

    with pytest.raises(ValidationError):
        MemberResponse.model_validate(values)


def test_member_list_response_shape() -> None:
    page = MemberListResponse(items=[], total=0, limit=20, offset=0)

    assert page.items == []
    assert page.total == 0


# ---------- service: visibility ----------


def test_admin_lists_every_member_in_the_club() -> None:
    service = service_with(*directory_records())

    page = service.list_members(str(CLUB), make_admin(CLUB))

    assert page.total == 4
    assert [row.full_name for row in page.items] == [
        "Alex Morgan",
        "Maya Chen",
        "No Department Person",
        "Sofia Patel",
    ]


def test_admin_can_restrict_to_one_department() -> None:
    service = service_with(*directory_records())

    page = service.list_members(
        str(CLUB), make_admin(CLUB), department_id=str(DEPARTMENT_A)
    )

    assert page.total == 2
    assert all(row.department_id == DEPARTMENT_A for row in page.items)


def test_leader_lists_only_own_department_members() -> None:
    service = service_with(*directory_records())

    page = service.list_members(str(CLUB), make_leader(CLUB, DEPARTMENT_A))

    assert page.total == 2
    assert [row.full_name for row in page.items] == ["Alex Morgan", "Maya Chen"]


def test_leader_requesting_another_department_still_sees_only_their_own() -> None:
    service = service_with(*directory_records())

    page = service.list_members(
        str(CLUB),
        make_leader(CLUB, DEPARTMENT_A),
        department_id=str(DEPARTMENT_B),
    )

    assert page.total == 2
    assert all(row.department_id == DEPARTMENT_A for row in page.items)


def test_leader_without_department_sees_nobody() -> None:
    service = service_with(*directory_records())
    leader = make_user(CLUB, role="department_leader", department_id=None)

    page = service.list_members(str(CLUB), leader)

    assert page.items == []
    assert page.total == 0


def test_member_from_another_club_is_not_listed() -> None:
    service = service_with(
        make_record("Mine"),
        make_record("Theirs", club_id=make_club().id),
    )

    page = service.list_members(str(CLUB), make_admin(CLUB))

    assert [row.full_name for row in page.items] == ["Mine"]


# ---------- service: filters and slicing ----------


def test_search_matches_name_and_email() -> None:
    service = service_with(*directory_records())
    admin = make_admin(CLUB)

    by_name = service.list_members(str(CLUB), admin, search=" sofia ")
    by_email = service.list_members(str(CLUB), admin, search="ALEX.MORGAN@")
    blank = service.list_members(str(CLUB), admin, search="   ")

    assert [row.full_name for row in by_name.items] == ["Sofia Patel"]
    assert [row.full_name for row in by_email.items] == ["Alex Morgan"]
    assert blank.total == 4


def test_role_filter_uses_effective_role() -> None:
    service = service_with(*directory_records())
    admin = make_admin(CLUB)

    members = service.list_members(str(CLUB), admin, role="member")
    leaders = service.list_members(str(CLUB), admin, role="department_leader")
    admins = service.list_members(str(CLUB), admin, role="admin")

    assert [row.full_name for row in members.items] == [
        "Alex Morgan",
        "No Department Person",
    ]
    assert [row.full_name for row in leaders.items] == ["Sofia Patel"]
    assert [row.full_name for row in admins.items] == ["Maya Chen"]


def test_list_slices_on_the_server() -> None:
    records = [make_record(f"Member {index}") for index in range(5)]
    service = service_with(*records)
    admin = make_admin(CLUB)

    first = service.list_members(str(CLUB), admin, limit=2, offset=0)
    second = service.list_members(str(CLUB), admin, limit=2, offset=2)
    last = service.list_members(str(CLUB), admin, limit=2, offset=4)
    beyond = service.list_members(str(CLUB), admin, limit=2, offset=99)

    assert [row.full_name for row in first.items] == ["Member 0", "Member 1"]
    assert [row.full_name for row in second.items] == ["Member 2", "Member 3"]
    assert [row.full_name for row in last.items] == ["Member 4"]
    assert beyond.items == []
    assert first.total == second.total == last.total == beyond.total == 5
    assert (first.limit, first.offset) == (2, 0)


def test_leader_slicing_counts_only_own_department() -> None:
    service = service_with(*directory_records())

    page = service.list_members(
        str(CLUB), make_leader(CLUB, DEPARTMENT_A), limit=1, offset=1
    )

    assert page.total == 2
    assert [row.full_name for row in page.items] == ["Maya Chen"]


# ---------- service: get one ----------


def test_admin_gets_any_member_and_leader_gets_own_department_member() -> None:
    records = directory_records()
    service = service_with(*records)
    own = next(row for row in records if row.full_name == "Alex Morgan")

    assert service.get_member(str(CLUB), str(own.id), make_admin(CLUB)).id == own.id
    leader_page = service.get_member(
        str(CLUB), str(own.id), make_leader(CLUB, DEPARTMENT_A)
    )
    assert leader_page.full_name == "Alex Morgan"


def test_leader_getting_another_departments_member_returns_404() -> None:
    records = directory_records()
    service = service_with(*records)
    other = next(row for row in records if row.full_name == "Sofia Patel")

    with pytest.raises(MemberServiceError) as exc_info:
        service.get_member(str(CLUB), str(other.id), make_leader(CLUB, DEPARTMENT_A))

    assert exc_info.value.status_code == 404


def test_get_missing_or_other_club_member_returns_404() -> None:
    service = service_with(*directory_records())
    foreign = make_record("Foreign", club_id=make_club().id)
    service = service_with(foreign)

    with pytest.raises(MemberServiceError) as missing:
        service.get_member(str(CLUB), str(uuid4()), make_admin(CLUB))
    with pytest.raises(MemberServiceError) as other_club:
        service.get_member(str(CLUB), str(foreign.id), make_admin(CLUB))

    assert missing.value.status_code == 404
    assert other_club.value.status_code == 404


def test_leader_without_department_get_returns_404() -> None:
    records = directory_records()
    service = service_with(*records)
    leader = make_user(CLUB, role="department_leader", department_id=None)

    with pytest.raises(MemberServiceError) as exc_info:
        service.get_member(str(CLUB), str(records[0].id), leader)

    assert exc_info.value.status_code == 404


# ---------- router ----------


def test_router_exposes_member_routes() -> None:
    from fastapi.routing import APIRoute

    from app.routers.members import router

    routes = {
        (route.path, method)
        for route in router.routes
        if isinstance(route, APIRoute)
        for method in route.methods or set()
    }

    assert ("/clubs/{club_id}/members", "GET") in routes
    assert ("/clubs/{club_id}/members/{member_id}", "GET") in routes


def test_app_openapi_includes_member_routes_and_security() -> None:
    paths = app.openapi()["paths"]

    assert "/clubs/{club_id}/members" in paths
    assert "/clubs/{club_id}/members/{member_id}" in paths
    operation = paths["/clubs/{club_id}/members"]["get"]
    assert operation["security"] == [{"SupabaseBearer": []}]


def test_member_routes_still_require_a_bearer_token() -> None:
    app.dependency_overrides[get_db] = lambda: None
    try:
        response = TestClient(app).get(f"/clubs/{CLUB}/members")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 401
    assert response.json()["detail"] == "Missing token"


def test_list_endpoint_slices_and_reports_total() -> None:
    records = [make_record(f"Member {index}") for index in range(5)]
    app.dependency_overrides[get_current_user] = lambda: make_admin(CLUB)
    app.dependency_overrides[get_member_service] = lambda: service_with(*records)
    try:
        response = TestClient(app).get(
            f"/clubs/{CLUB}/members", params={"limit": 2, "offset": 2}
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    body = response.json()
    assert body["total"] == 5
    assert body["limit"] == 2
    assert body["offset"] == 2
    assert [row["full_name"] for row in body["items"]] == ["Member 2", "Member 3"]


def test_list_endpoint_scopes_leader_to_own_department() -> None:
    app.dependency_overrides[get_current_user] = lambda: make_leader(CLUB, DEPARTMENT_A)
    app.dependency_overrides[get_member_service] = lambda: service_with(
        *directory_records()
    )
    try:
        response = TestClient(app).get(f"/clubs/{CLUB}/members")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    body = response.json()
    assert body["total"] == 2
    assert {row["department_id"] for row in body["items"]} == {str(DEPARTMENT_A)}


def test_get_endpoint_leader_sees_own_member_but_not_another_departments() -> None:
    records = directory_records()
    own = next(row for row in records if row.full_name == "Alex Morgan")
    other = next(row for row in records if row.full_name == "Sofia Patel")
    app.dependency_overrides[get_current_user] = lambda: make_leader(CLUB, DEPARTMENT_A)
    app.dependency_overrides[get_member_service] = lambda: service_with(*records)
    try:
        client = TestClient(app)
        allowed = client.get(f"/clubs/{CLUB}/members/{own.id}")
        denied = client.get(f"/clubs/{CLUB}/members/{other.id}")
    finally:
        app.dependency_overrides.clear()

    assert allowed.status_code == 200
    assert allowed.json()["full_name"] == "Alex Morgan"
    assert denied.status_code == 404
    assert denied.json()["detail"] == "Member not found"


def test_list_endpoint_rejects_member_of_another_club() -> None:
    app.dependency_overrides[get_current_user] = lambda: make_admin(make_club().id)
    app.dependency_overrides[get_member_service] = lambda: service_with()
    try:
        response = TestClient(app).get(f"/clubs/{CLUB}/members")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 403


def test_list_endpoint_validates_query_params() -> None:
    app.dependency_overrides[get_current_user] = lambda: make_admin(CLUB)
    app.dependency_overrides[get_member_service] = lambda: service_with()
    try:
        client = TestClient(app)
        bad_role = client.get(f"/clubs/{CLUB}/members", params={"role": "superuser"})
        bad_limit = client.get(f"/clubs/{CLUB}/members", params={"limit": 0})
        bad_offset = client.get(f"/clubs/{CLUB}/members", params={"offset": -1})
    finally:
        app.dependency_overrides.clear()

    assert bad_role.status_code == 422
    assert bad_limit.status_code == 422
    assert bad_offset.status_code == 422


# ---------- delete ----------


def test_service_delete_removes_regular_member() -> None:
    row = make_record("Alex Morgan")
    service = service_with(row)

    service.delete_member(str(CLUB), str(row.id), make_admin(CLUB))

    assert service.list_members(str(CLUB), make_admin(CLUB)).total == 0


def test_service_delete_removes_manager_and_deletes_auth_user() -> None:
    admin = make_admin(CLUB)
    manager = make_record(
        "Maya Chen",
        role="department_leader",
        position="department_leader",
        account_id=uuid4(),
        department_id=DEPARTMENT_A,
        department_name="Engineering",
    )
    service = service_with(manager)

    service.delete_member(str(CLUB), str(manager.id), admin)

    assert service.list_members(str(CLUB), admin).total == 0
    assert service.repository.deleted_auth_users == [str(manager.account_id)]


def test_service_delete_rejects_self_delete() -> None:
    admin = make_admin(CLUB)
    row = make_record("Me", role="admin", position="president", account_id=admin.account_id)
    service = service_with(row)

    with pytest.raises(MemberServiceError) as exc_info:
        service.delete_member(str(CLUB), str(row.id), admin)

    assert exc_info.value.status_code == 409
    assert "own account" in exc_info.value.detail


def test_service_delete_rejects_last_admin() -> None:
    admin = make_admin(CLUB)
    target = make_record("Other Admin", role="admin", position="president", account_id=uuid4())
    service = service_with(target)

    with pytest.raises(MemberServiceError) as exc_info:
        service.delete_member(str(CLUB), str(target.id), admin)

    assert exc_info.value.status_code == 409
    assert "last admin" in exc_info.value.detail


def test_service_delete_rejects_assigned_member() -> None:
    row = make_record("Alex Morgan")
    service = service_with(row, fail_delete=True)

    with pytest.raises(MemberServiceError) as exc_info:
        service.delete_member(str(CLUB), str(row.id), make_admin(CLUB))

    assert exc_info.value.status_code == 409


def test_service_delete_missing_or_other_club_member_returns_404() -> None:
    foreign = make_record("Foreign", club_id=make_club().id)
    service = service_with(foreign)

    with pytest.raises(MemberServiceError) as missing:
        service.delete_member(str(CLUB), str(uuid4()), make_admin(CLUB))
    with pytest.raises(MemberServiceError) as other_club:
        service.delete_member(str(CLUB), str(foreign.id), make_admin(CLUB))

    assert missing.value.status_code == 404
    assert other_club.value.status_code == 404


def test_router_exposes_delete_route() -> None:
    from fastapi.routing import APIRoute

    from app.routers.members import router

    routes = {
        (route.path, method)
        for route in router.routes
        if isinstance(route, APIRoute)
        for method in route.methods or set()
    }

    assert ("/clubs/{club_id}/members/{member_id}", "DELETE") in routes


def test_delete_endpoint_deletes_member_for_admin() -> None:
    row = make_record("Alex Morgan")
    service = service_with(row)
    app.dependency_overrides[get_current_user] = lambda: make_admin(CLUB)
    app.dependency_overrides[get_member_service] = lambda: service
    try:
        response = TestClient(app).delete(f"/clubs/{CLUB}/members/{row.id}")
        remaining = service.list_members(str(CLUB), make_admin(CLUB))
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 204
    assert remaining.total == 0


def test_delete_endpoint_rejects_leader_and_other_club_admin() -> None:
    row = make_record("Alex Morgan")
    app.dependency_overrides[get_member_service] = lambda: service_with(row)
    try:
        app.dependency_overrides[get_current_user] = lambda: make_leader(
            CLUB, DEPARTMENT_A
        )
        leader_response = TestClient(app).delete(f"/clubs/{CLUB}/members/{row.id}")

        app.dependency_overrides[get_current_user] = lambda: make_admin(make_club().id)
        other_club_response = TestClient(app).delete(f"/clubs/{CLUB}/members/{row.id}")
    finally:
        app.dependency_overrides.clear()

    assert leader_response.status_code == 403
    assert leader_response.json()["detail"] == "Only club admins can manage membership"
    assert other_club_response.status_code == 403


def test_delete_endpoint_deletes_manager_and_reports_missing() -> None:
    admin = make_admin(CLUB)
    # keep another admin so last-admin guard does not block
    other_admin = make_record("Other Admin", role="admin", position="president", account_id=uuid4())
    manager = make_record(
        "Maya Chen",
        role="department_leader",
        position="department_leader",
        account_id=uuid4(),
        department_id=DEPARTMENT_A,
        department_name="Engineering",
    )
    service = service_with(other_admin, manager)
    app.dependency_overrides[get_current_user] = lambda: admin
    app.dependency_overrides[get_member_service] = lambda: service
    try:
        client = TestClient(app)
        deleted = client.delete(f"/clubs/{CLUB}/members/{manager.id}")
        missing = client.delete(f"/clubs/{CLUB}/members/{uuid4()}")
    finally:
        app.dependency_overrides.clear()

    assert deleted.status_code == 204
    assert missing.status_code == 404
    assert missing.json()["detail"] == "Member not found"


# ---------- export ----------


def test_build_csv_escapes_and_labels_rows() -> None:
    from app.members.exporter import build_csv

    records = [
        make_record(
            'Doe, Jane "JD"',
            department_name="Engineering",
            email="jane@alder.edu",
            role="department_leader",
            position="co_manager",
        ),
        make_record("No Dept"),
    ]

    text = build_csv(records).decode("utf-8-sig")

    assert text.splitlines()[0] == "Name,Email,Department,Role,Joined"
    assert '"Doe, Jane ""JD""",jane@alder.edu,Engineering,Co-manager,2025-08-24' in text
    assert "No Dept,,,Member,2025-08-24" in text


def test_build_csv_empty_has_header_only() -> None:
    from app.members.exporter import build_csv

    assert build_csv([]).decode("utf-8-sig").splitlines() == [
        "Name,Email,Department,Role,Joined"
    ]


def test_build_pdf_produces_pdf_bytes() -> None:
    from datetime import UTC, datetime

    from app.members.exporter import build_pdf

    content = build_pdf([make_record("Alex Morgan")], datetime.now(UTC))

    assert content.startswith(b"%PDF")
    assert len(content) > 500


def test_export_service_scopes_leader_and_applies_filters() -> None:
    service = service_with(*directory_records())

    leader_csv = service.export_members(
        str(CLUB), make_leader(CLUB, DEPARTMENT_A), export_format="csv"
    )
    leader_text = leader_csv.content.decode("utf-8-sig")
    assert "Maya Chen" in leader_text
    assert "Sofia Patel" not in leader_text
    assert leader_csv.media_type == "text/csv"
    assert leader_csv.filename.endswith(".csv")

    filtered = service.export_members(
        str(CLUB), make_admin(CLUB), search="sofia", export_format="csv"
    )
    assert "Sofia Patel" in filtered.content.decode("utf-8-sig")
    assert "Maya Chen" not in filtered.content.decode("utf-8-sig")


def test_export_service_pdf_and_leader_without_department() -> None:
    service = service_with(*directory_records())
    leader = make_user(CLUB, role="department_leader", department_id=None)

    pdf = service.export_members(str(CLUB), make_admin(CLUB), export_format="pdf")
    empty = service.export_members(str(CLUB), leader, export_format="csv")

    assert pdf.media_type == "application/pdf"
    assert pdf.filename.endswith(".pdf")
    assert pdf.content.startswith(b"%PDF")
    assert empty.content.decode("utf-8-sig").splitlines() == [
        "Name,Email,Department,Role,Joined"
    ]


def test_export_route_returns_csv_download() -> None:
    app.dependency_overrides[get_current_user] = lambda: make_admin(CLUB)
    app.dependency_overrides[get_member_service] = lambda: service_with(
        *directory_records()
    )
    try:
        response = TestClient(app).get(f"/clubs/{CLUB}/members/export")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/csv")
    assert 'attachment; filename="members-' in response.headers["content-disposition"]
    assert "Alex Morgan" in response.text


def test_export_route_returns_pdf_and_scopes_leader() -> None:
    app.dependency_overrides[get_current_user] = lambda: make_leader(CLUB, DEPARTMENT_A)
    app.dependency_overrides[get_member_service] = lambda: service_with(
        *directory_records()
    )
    try:
        response = TestClient(app).get(
            f"/clubs/{CLUB}/members/export", params={"format": "pdf"}
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("application/pdf")
    assert response.content.startswith(b"%PDF")


def test_export_route_validates_format_and_club() -> None:
    app.dependency_overrides[get_member_service] = lambda: service_with()
    try:
        app.dependency_overrides[get_current_user] = lambda: make_admin(CLUB)
        bad_format = TestClient(app).get(
            f"/clubs/{CLUB}/members/export", params={"format": "xlsx"}
        )

        app.dependency_overrides[get_current_user] = lambda: make_admin(make_club().id)
        other_club = TestClient(app).get(f"/clubs/{CLUB}/members/export")
    finally:
        app.dependency_overrides.clear()

    assert bad_format.status_code == 422
    assert other_club.status_code == 403


def test_export_route_requires_token_and_is_not_a_member_id() -> None:
    app.dependency_overrides[get_db] = lambda: None
    try:
        response = TestClient(app).get(f"/clubs/{CLUB}/members/export")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 401
