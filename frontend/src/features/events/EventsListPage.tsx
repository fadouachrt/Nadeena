import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "../../app/router/Link";
import { getDevAccount } from "../../app/session";
import { Button } from "../../shared/ui/Button";
import { StatusBadge } from "../../shared/ui/StatusBadge";
import { EVENT_STATUSES, EVENT_STATUS_META } from "../../shared/ui/statuses";
import type { EventStatus } from "../../shared/ui/statuses";
import { Table } from "../../shared/ui/Table";
import type { TableColumn } from "../../shared/ui/Table";
import { listEvents } from "./api";
import type { EventRow } from "./api";
import { DepartmentCell, formatDate } from "./shared";
import "./events.css";

type ViewTab = "upcoming" | "past" | "suggested" | "calendar";

const pad = (n: number) => String(n).padStart(2, "0");
const toDateInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** This month plus the next three. */
function defaultRange() {
  const now = new Date();
  return {
    from: toDateInput(new Date(now.getFullYear(), now.getMonth() - 1, 1)),
    to: toDateInput(new Date(now.getFullYear(), now.getMonth() + 4, 0)),
  };
}

function isUpcoming(event: EventRow): boolean {
  return event.status === "approved" || event.status === "in_progress";
}

function isPast(event: EventRow): boolean {
  return event.status === "finished" || event.status === "cancelled";
}

function buildMonthGrid(year: number, month: number): Date[] {
  const first = new Date(year, month, 1);
  // Monday = 0 ... Sunday = 6
  const startOffset = (first.getDay() + 6) % 7;
  const start = new Date(year, month, 1 - startOffset);
  return Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
}

function formatTimeShort(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

function dateBoxParts(iso: string): { month: string; day: string } {
  const d = new Date(iso);
  return {
    month: d.toLocaleString(undefined, { month: "short" }),
    day: String(d.getDate()),
  };
}

/**
 * Desktop & Admin Events page (Figma: Administrator · Events - p2 + Desktop · Events calendar).
 * Supports Upcoming cards, Past events table, Suggested events, and Month Calendar views.
 */
export default function EventsListPage() {
  // TEMPORARY: development account. Replace with the real account after login exists.
  const [account] = useState(getDevAccount);

  const [tab, setTab] = useState<ViewTab>("upcoming");
  const [range, setRange] = useState(defaultRange);
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<EventStatus | "">("");
  const [scopeFilter, setScopeFilter] = useState<"own" | "all">(
    account.role === "department_leader" ? "own" : "all",
  );
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const [events, setEvents] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const invalidRange = Boolean(range.from && range.to && range.from > range.to);

  const load = useCallback(() => {
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    if (invalidRange) {
      setLoading(false);
      setError("");
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError("");

    listEvents(account.club_id, {
      from: range.from ? new Date(`${range.from}T00:00:00`) : undefined,
      to: range.to ? new Date(`${range.to}T23:59:59`) : undefined,
      status: statusFilter || undefined,
    })
      .then((rows) => {
        if (!cancelled) setEvents(rows);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Cannot reach the server.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [account.club_id, range.from, range.to, statusFilter, invalidRange, reloadKey]);

  const scopedEvents = useMemo(() => {
    let list =
      account.role === "department_leader" && scopeFilter === "own"
        ? events.filter((e) => e.department_id === account.department_id)
        : events;

    if (deptFilter) {
      list = list.filter((e) => e.department_id === deptFilter);
    }
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          (e.department_name ?? "").toLowerCase().includes(q) ||
          (e.description ?? "").toLowerCase().includes(q),
      );
    }
    return list;
  }, [events, account.role, account.department_id, scopeFilter, deptFilter, search]);

  const departments = useMemo(() => {
    const map = new Map<string, string>();
    for (const e of events) {
      if (e.department_id && e.department_name) {
        map.set(e.department_id, e.department_name);
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [events]);

  const upcomingEvents = useMemo(() => scopedEvents.filter(isUpcoming), [scopedEvents]);
  const pastEvents = useMemo(() => scopedEvents.filter(isPast), [scopedEvents]);
  const suggestedEvents = useMemo(
    () => scopedEvents.filter((e) => e.status === "suggested" || e.status === "rejected"),
    [scopedEvents],
  );

  const tableRows = tab === "past" ? pastEvents : tab === "suggested" ? suggestedEvents : scopedEvents;
  const showBudget = tableRows.some((e) => e.requested_budget !== undefined);

  const tableColumns: TableColumn<EventRow>[] = [
    {
      key: "title",
      header: "Event",
      cell: (e) => <Link to={`/${account.club_id}/events/${e.id}`}>{e.title}</Link>,
    },
    {
      key: "department",
      header: "Department",
      cell: (e) => <DepartmentCell event={e} />,
    },
    { key: "start", header: "Starts", cell: (e) => formatDate(e.start_time) },
    { key: "end", header: "Ends", cell: (e) => formatDate(e.end_time) },
    { key: "status", header: "Status", cell: (e) => <StatusBadge kind="event" status={e.status} /> },
    ...(showBudget
      ? [
          {
            key: "budget",
            header: "Budget",
            align: "end" as const,
            cell: (e: EventRow) =>
              e.requested_budget !== undefined ? Number(e.requested_budget).toFixed(2) : "—",
          },
        ]
      : []),
  ];

  const monthDays = useMemo(
    () => buildMonthGrid(calendarMonth.getFullYear(), calendarMonth.getMonth()),
    [calendarMonth],
  );
  const todayKey = toDateInput(new Date());

  return (
    <div className="ev-page">
      <header className="ev-header">
        <div className="ev-header__row">
          <h1 className="ev-title">Bring your community together.</h1>
          <div className="ev-actions">
            {account.role === "admin" && (
              <Link className="ev-btn" to={`/${account.club_id}/events/review`}>
                Review suggested ({suggestedEvents.filter((e) => e.status === "suggested").length})
              </Link>
            )}
            {account.role === "department_leader" && (
              <Link className="ev-btn ev-btn--primary" to={`/${account.club_id}/events/suggest`}>
                + Suggest event
              </Link>
            )}
          </div>
        </div>
        <p className="ev-subtitle">
          Plan meaningful moments, manage event lifecycles, and coordinate tasks in one place.
        </p>
      </header>

      <nav className="ev-tabs" aria-label="Event views">
        <button
          type="button"
          className={`ev-tab ${tab === "upcoming" ? "is-active" : ""}`}
          onClick={() => setTab("upcoming")}
        >
          Upcoming <span className="ev-tab__count">{upcomingEvents.length}</span>
        </button>
        <button
          type="button"
          className={`ev-tab ${tab === "past" ? "is-active" : ""}`}
          onClick={() => setTab("past")}
        >
          Past events <span className="ev-tab__count">{pastEvents.length}</span>
        </button>
        <button
          type="button"
          className={`ev-tab ${tab === "suggested" ? "is-active" : ""}`}
          onClick={() => setTab("suggested")}
        >
          Suggested <span className="ev-tab__count">{suggestedEvents.length}</span>
        </button>
        <button
          type="button"
          className={`ev-tab ${tab === "calendar" ? "is-active" : ""}`}
          onClick={() => setTab("calendar")}
        >
          Calendar
        </button>
      </nav>

      <div className="ev-toolbar">
        <label className="ev-search">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            type="search"
            className="ev-search__input"
            placeholder="Search events"
            aria-label="Search events"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>

        <div className="ev-filters">
          <select
            className="ev-filter-select"
            aria-label="Filter by department"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
          >
            <option value="">All departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            className="ev-filter-select"
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as EventStatus | "")}
          >
            <option value="">All statuses</option>
            {EVENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {EVENT_STATUS_META[s].label}
              </option>
            ))}
          </select>

          {account.role === "department_leader" && (
            <select
              className="ev-filter-select"
              aria-label="Filter by scope"
              value={scopeFilter}
              onChange={(e) => setScopeFilter(e.target.value as "own" | "all")}
            >
              <option value="own">My department</option>
              <option value="all">All club events</option>
            </select>
          )}

          <input
            type="date"
            className="ev-filter-date"
            aria-label="From date"
            value={range.from}
            onChange={(e) => setRange({ ...range, from: e.target.value })}
          />
          <input
            type="date"
            className="ev-filter-date"
            aria-label="To date"
            value={range.to}
            onChange={(e) => setRange({ ...range, to: e.target.value })}
          />
        </div>
      </div>

      {invalidRange && (
        <p role="alert">The start date must be before or equal to the end date.</p>
      )}

      {error && !invalidRange && (
        <div role="alert" className="ev-actions">
          <span>{error}</span>
          <Button size="sm" variant="secondary" onClick={load}>
            Retry
          </Button>
        </div>
      )}

      {!error && !invalidRange && loading && (
        <p role="status" className="ev-subtitle">
          Loading events…
        </p>
      )}

      {!error && !invalidRange && !loading && tab === "upcoming" && (
        <>
          {upcomingEvents.length === 0 ? (
            <div className="ev-empty-box">
              No upcoming events match these filters. Try adjusting the date range or suggest a new event.
            </div>
          ) : (
            <div className="ev-cards-grid">
              {upcomingEvents.map((event) => {
                const tint = event.department_color ? `${event.department_color}1f` : "#e7e6f5";
                const accent = event.department_color ?? "#38368d";
                return (
                  <article key={event.id} className="ev-card">
                    <div className="ev-card__cover" style={{ background: tint }}>
                      <span className="ev-card__eyebrow" style={{ color: accent }}>
                        {event.department_name ?? "Club event"}
                      </span>
                      <h2 className="ev-card__cover-title" style={{ color: accent }}>
                        {event.title}
                      </h2>
                    </div>

                    <div className="ev-card__body">
                      <div className="ev-card__badges">
                        <StatusBadge kind="event" status={event.status} />
                        {event.requested_budget !== undefined && (
                          <span className="ev-subtitle">
                            Budget: {Number(event.requested_budget).toFixed(2)}
                          </span>
                        )}
                      </div>

                      <div className="ev-card__mobile-head">
                        <div className="ev-date-box" aria-hidden="true">
                          <span className="ev-date-box__month">{dateBoxParts(event.start_time).month}</span>
                          <span className="ev-date-box__day">{dateBoxParts(event.start_time).day}</span>
                        </div>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <h3 className="ev-card__title">{event.title}</h3>
                          <div className="ev-card__meta">
                            <span>{formatDate(event.start_time)}</span>
                            <span>
                              <DepartmentCell event={event} />
                            </span>
                          </div>
                        </div>
                      </div>

                      <h3 className="ev-card__title ev-card__title--desktop">{event.title}</h3>

                      <div className="ev-card__meta ev-card__title--desktop">
                        <span>{formatDate(event.start_time)}</span>
                        <span>
                          <DepartmentCell event={event} />
                        </span>
                      </div>

                      <div className="ev-card__footer">
                        <Link className="ev-btn ev-btn--sm" to={`/${account.club_id}/events/${event.id}`}>
                          Manage event
                        </Link>
                        <Link className="ev-link" to={`/${account.club_id}/events/${event.id}`}>
                          Tasks &amp; details →
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {pastEvents.length > 0 && (
            <>
              <div className="ev-section-head">
                <h2 className="ev-section-title">Recently wrapped up</h2>
                <button
                  type="button"
                  className="ev-link"
                  style={{ background: "none", border: "none", cursor: "pointer" }}
                  onClick={() => setTab("past")}
                >
                  View all past events →
                </button>
              </div>
              <div className="ev-table-card">
                <Table
                  caption="Recently wrapped up events"
                  hideCaption
                  columns={tableColumns}
                  rows={pastEvents.slice(0, 5)}
                  getRowKey={(e) => e.id}
                />
              </div>
            </>
          )}
        </>
      )}

      {!error && !invalidRange && !loading && (tab === "past" || tab === "suggested") && (
        <div className="ev-table-card">
          <Table
            caption={tab === "past" ? "Past events" : "Suggested events"}
            hideCaption
            columns={tableColumns}
            rows={tableRows}
            getRowKey={(e) => e.id}
            emptyMessage={
              tab === "past"
                ? "No finished or cancelled events in this range."
                : "No suggested or rejected events in this range."
            }
          />
        </div>
      )}

      {!error && !invalidRange && !loading && tab === "calendar" && (
        <>
          <div className="ev-calendar-header">
            <div className="ev-calendar-nav">
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  setCalendarMonth(
                    (d) => new Date(d.getFullYear(), d.getMonth() - 1, 1),
                  )
                }
              >
                ‹
              </Button>
              <h2 className="ev-calendar-month">
                {calendarMonth.toLocaleString(undefined, { month: "long", year: "numeric" })}
              </h2>
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  setCalendarMonth(
                    (d) => new Date(d.getFullYear(), d.getMonth() + 1, 1),
                  )
                }
              >
                ›
              </Button>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                const now = new Date();
                setCalendarMonth(new Date(now.getFullYear(), now.getMonth(), 1));
              }}
            >
              Today
            </Button>
          </div>

          <div className="ev-calendar">
            <div className="ev-calendar__weekdays">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
                <div key={day} className="ev-calendar__weekday">
                  {day}
                </div>
              ))}
            </div>
            <div className="ev-calendar__grid">
              {monthDays.map((day) => {
                const key = toDateInput(day);
                const inMonth = day.getMonth() === calendarMonth.getMonth();
                const dayEvents = scopedEvents.filter((e) => toDateInput(new Date(e.start_time)) === key);
                return (
                  <div
                    key={key}
                    className={`ev-calendar__cell ${inMonth ? "" : "is-outside"}`}
                  >
                    <span className={`ev-calendar__day ${key === todayKey ? "is-today" : ""}`}>
                      {day.getDate()}
                    </span>
                    {dayEvents.map((ev) => (
                      <Link
                        key={ev.id}
                        to={`/${account.club_id}/events/${ev.id}`}
                        className="ev-calendar__pill"
                        style={{
                          borderLeftColor: ev.department_color ?? undefined,
                        }}
                      >
                        <span className="ev-calendar__pill-title">{ev.title}</span>
                        <span className="ev-calendar__pill-meta">
                          {formatTimeShort(ev.start_time)} · {EVENT_STATUS_META[ev.status].label}
                        </span>
                      </Link>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
