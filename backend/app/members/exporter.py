"""File builders for the members directory export.

Pure functions from validated ``MemberRecord`` rows to downloadable bytes:
CSV (UTF-8 with BOM, spreadsheet-friendly) and PDF (reportlab table).

The PDF uses reportlab's standard fonts, which cannot shape Arabic text:
non-Latin-1 characters are replaced so generation never fails, at the cost
of losing Arabic names in the PDF (the CSV keeps them intact). A font with
Arabic support is a possible follow-up.
"""

import csv
import io
from dataclasses import dataclass
from datetime import datetime
from typing import Literal

from app.members.models import MemberRecord

ExportFormat = Literal["csv", "pdf"]

CSV_MEDIA_TYPE = "text/csv"
PDF_MEDIA_TYPE = "application/pdf"


@dataclass(frozen=True)
class ExportedFile:
    """One generated export file, ready to return as a download."""

    content: bytes
    media_type: str
    filename: str


_POSITION_LABELS: dict[str, str] = {
    "president": "President / Admin",
    "vice_president": "Vice President",
    "general_secretary": "General Secretary",
    "department_leader": "Department Leader",
    "co_manager": "Co-manager",
}

_ROLE_LABELS: dict[str, str] = {
    "admin": "Admin",
    "department_leader": "Department Leader",
    "member": "Member",
}

_HEADERS = ["Name", "Email", "Department", "Role", "Joined"]


def role_label(record: MemberRecord) -> str:
    """Return the display role label for a member (same mapping as the UI).

    Args:
        record: Member record to label.

    Returns:
        The position label when the member has a known position, otherwise
        the effective role label.

    """
    if record.position:
        return _POSITION_LABELS.get(record.position, record.position)
    return _ROLE_LABELS.get(record.role, record.role)


def _row_values(record: MemberRecord) -> list[str]:
    """Return one export row as cell strings.

    Args:
        record: Member record to export.

    Returns:
        Name, email, department, role label, and ISO joined date. Missing
        email/department become empty strings.

    """
    return [
        record.full_name,
        record.email or "",
        record.department_name or "",
        role_label(record),
        record.joined_at.isoformat(),
    ]


def build_csv(records: list[MemberRecord]) -> bytes:
    """Build the members export as CSV bytes.

    The output starts with a UTF-8 BOM so spreadsheet apps open accented
    and Arabic names correctly.

    Args:
        records: Members to export, already visibility-scoped and filtered.

    Returns:
        CSV content encoded as UTF-8 with BOM, including the header row.

    """
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(_HEADERS)
    for record in records:
        writer.writerow(_row_values(record))
    return output.getvalue().encode("utf-8-sig")


def _pdf_safe(text: str) -> str:
    """Replace characters the standard PDF fonts cannot render.

    Args:
        text: Cell or title text.

    Returns:
        Text with non-Latin-1 characters (for example Arabic) replaced by
        ``?`` so PDF generation never fails.

    """
    return text.encode("latin-1", errors="replace").decode("latin-1")


def build_pdf(records: list[MemberRecord], generated_at: datetime) -> bytes:
    """Build the members export as a PDF table document.

    The document has a title, the generation date, the member count, one
    table row per member, and page numbers in the footer.

    Args:
        records: Members to export, already visibility-scoped and filtered.
        generated_at: Moment stamped in the title block.

    Returns:
        PDF bytes.

    """
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import getSampleStyleSheet
    from reportlab.lib.units import mm
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

    buffer = io.BytesIO()
    document = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=15 * mm,
        rightMargin=15 * mm,
        topMargin=15 * mm,
        bottomMargin=18 * mm,
        title="Club members",
    )
    styles = getSampleStyleSheet()

    story = [
        Paragraph(_pdf_safe("Club members"), styles["Title"]),
        Paragraph(
            _pdf_safe(
                f"Generated {generated_at:%Y-%m-%d %H:%M} UTC - {len(records)} member(s)"
            ),
            styles["Normal"],
        ),
        Spacer(1, 6 * mm),
    ]

    data: list[list[object]] = [
        [Paragraph(_pdf_safe(header), styles["Normal"]) for header in _HEADERS]
    ]
    for record in records:
        data.append(
            [Paragraph(_pdf_safe(value), styles["Normal"]) for value in _row_values(record)]
        )

    table = Table(
        data,
        colWidths=[38 * mm, 52 * mm, 35 * mm, 32 * mm, 23 * mm],
        repeatRows=1,
    )
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#ECEFF3")),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#D5DAE1")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story.append(table)

    def _footer(canvas: object, doc: object) -> None:
        """Draw the page number footer on every page.

        Args:
            canvas: ReportLab canvas for the current page.
            doc: Platypus document being built (provides the page number).

        """
        canvas.saveState()  # type: ignore[attr-defined]
        canvas.setFont("Helvetica", 9)  # type: ignore[attr-defined]
        canvas.drawString(15 * mm, 12 * mm, f"Page {doc.page}")  # type: ignore[attr-defined]
        canvas.restoreState()  # type: ignore[attr-defined]

    document.build(story, onFirstPage=_footer, onLaterPages=_footer)
    return buffer.getvalue()
