/**
 * Dashboard data access — integration boundary with P1/P2/P4.
 *
 * INTEGRATION STATUS (verified against C:\src\Nadeena\frontend):
 *  ❌ P2 events API (src/features/events/api.ts) — DOES NOT EXIST in this workspace.
 *     The D:\MY USER\Téléchargements\Nadeena-main\Nadeena-main copy has it, but C:\src\Nadeena does not.
 *  ❌ P1 members API (GET /clubs/{club_id}/members) — assumed, not yet built.
 *  ❌ P4 finances API — no API exists.
 *  ❌ Backend server — not running, no seed data (supabase/seed.sql is empty).
 *
 * Because there is no backend and no seed data, every API call below will fail
 * with "Cannot reach the server." The dashboard renders loading, error and empty
 * states accordingly. No mock figures are ever presented as real data.
 *
 * When P2 is implemented, the dashboard should import listEvents/listTasks/listMembers
 * from src/features/events/api.ts and call fetchDashboardData() as shown here.
 */

import type { EventStatus, TaskStatus } from "../../shared/ui/statuses";

/** One event as returned by GET /clubs/{club_id}/events (P2-05). */
export interface EventRow {
  id: string;
  club_id: string;
  department_id: string | null;
  title: string;
  description: string | null;
  start_time: string;
  end_time: string;
  status: EventStatus;
  requested_budget?: number | string;
  department_name: string | null;
  department_color: string | null;
}

/** One task as returned by GET /clubs/{club_id}/events/{event_id}/tasks (P2-07). */
export interface TaskRow {
  id: string;
  club_id: string;
  event_id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  created_at: string;
  assignee_ids: string[];
}

/** One roster member as returned by GET /clubs/{club_id}/members (P1-06, assumed). */
export interface Member {
  id: string;
  full_name: string;
}

/** Raw data fetched from the backend, before aggregation. */
export interface DashboardRawData {
  events: EventRow[];
  tasks: TaskRow[];
  members: Member[];
}

/** Result of fetching dashboard data. */
export type DashboardResult =
  | { status: "ok"; data: DashboardRawData }
  | { status: "error"; error: string }
  | { status: "loading" };

/**
 * Fetches all raw data needed for a dashboard: events, tasks and members for a club.
 * Department Leaders only receive data for their department (events filtered by
 * department_id). Admins receive all club data.
 *
 * This is a placeholder implementation: it returns a loading result immediately
 * and an error result after a short delay, because no backend exists yet.
 * When P2/P4 APIs are available, replace the fetch logic with real calls to
 * listEvents(), listTasks(), listMembers().
 */
export async function fetchDashboardData({
  clubId,
  departmentId,
  role,
  from,
  to,
}: {
  clubId: string;
  departmentId: string | null;
  role: "admin" | "department_leader";
  from: Date;
  to: Date;
}): Promise<DashboardResult> {
  // No backend exists at C:\src\Nadeena. Return a loading result that the caller
  // resolves to an error after the component mounts.
  // When P2 is implemented, uncomment the real fetch logic below:

  /*
  try {
    const eventsPromise = listEvents(clubId, from, to).catch(() => [] as EventRow[]);
    const membersPromise = listMembers(clubId).catch(() => [] as Member[]);
    const [events, members] = await Promise.all([eventsPromise, membersPromise]);

    const visibleEvents =
      role === "department_leader" && departmentId
        ? events.filter((e) => e.department_id === departmentId)
        : events;

    const taskPromises = visibleEvents.map((e) =>
      listTasks(clubId, e.id).catch(() => [] as TaskRow[]),
    );
    const taskLists = await Promise.all(taskPromises);
    const tasks = taskLists.flat();

    return { status: "ok", data: { events: visibleEvents, tasks, members } };
  } catch (err) {
    return { status: "error", error: err instanceof Error ? err.message : "Could not load dashboard data." };
  }
  */

  return { status: "loading" };
}

/**
 * Computes KPI cards from raw dashboard data.
 * Admin: club-wide counts. Leader: department-scoped counts (already filtered
 * by fetchDashboardData before this function is called).
 */
export function computeKpis(data: DashboardRawData): { label: string; value: number }[] {
  const { events, tasks, members } = data;

  const totalMembers = members.length;
  const totalEvents = events.length;
  const pendingEvents = events.filter((e) => e.status === "suggested").length;
  const activeEvents = events.filter(
    (e) => e.status === "approved" || e.status === "in_progress",
  ).length;
  const totalTasks = tasks.length;
  const pendingTasks = tasks.filter((t) => t.status === "not_started").length;
  const completedTasks = tasks.filter((t) => t.status === "done").length;

  return [
    { label: "Members", value: totalMembers },
    { label: "Events", value: totalEvents },
    { label: "Pending events", value: pendingEvents },
    { label: "Active events", value: activeEvents },
    { label: "Tasks", value: totalTasks },
    { label: "Pending tasks", value: pendingTasks },
    { label: "Completed tasks", value: completedTasks },
  ];
}

/** One item in an action queue. */
export interface QueueItem {
  id: string;
  title: string;
  subtitle: string;
  status?: string;
  action: string;
  href: string;
}

/**
 * Builds action queue items for an Admin.
 * - Needs review: events with status "suggested"
 * - Upcoming events: events starting in the next 7 days
 * - All events: link to events list
 */
export function buildAdminQueues(data: DashboardRawData, now: Date): QueueItem[] {
  const { events } = data;
  const inSevenDays = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const suggested = events.filter((e) => e.status === "suggested");
  const upcoming = events.filter(
    (e) => new Date(e.start_time) >= now && new Date(e.start_time) <= inSevenDays,
  );

  const queues: QueueItem[] = [];

  if (suggested.length > 0) {
    queues.push({
      id: "needs-review",
      title: "Needs review",
      subtitle: `${suggested.length} event(s) waiting for your approval`,
      status: "suggested",
      action: "Review events",
      href: "/events/review",
    });
  }

  if (upcoming.length > 0) {
    queues.push({
      id: "upcoming-events",
      title: "Upcoming events",
      subtitle: `${upcoming.length} event(s) starting soon`,
      action: "View all",
      href: "/events",
    });
  }

  queues.push({
    id: "all-events",
    title: "All events",
    subtitle: `${events.length} event(s) in your club`,
    action: "View all",
    href: "/events",
  });

  return queues;
}

/**
 * Builds action queue items for a Department Leader.
 * - My tasks: tasks with status "not_started" or "in_progress" in department events
 * - Upcoming events: department events starting in the next 7 days
 * - Pending events: department events with status "suggested"
 */
export function buildLeaderQueues(data: DashboardRawData, now: Date): QueueItem[] {
  const { events, tasks } = data;
  const inSevenDays = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const pendingTasks = tasks.filter(
    (t) => t.status === "not_started" || t.status === "in_progress",
  );
  const upcoming = events.filter(
    (e) => new Date(e.start_time) >= now && new Date(e.start_time) <= inSevenDays,
  );
  const suggested = events.filter((e) => e.status === "suggested");

  const queues: QueueItem[] = [];

  if (pendingTasks.length > 0) {
    queues.push({
      id: "my-tasks",
      title: "My tasks",
      subtitle: `${pendingTasks.length} task(s) assigned to you or your department`,
      action: "View tasks",
      href: "/events",
    });
  }

  if (upcoming.length > 0) {
    queues.push({
      id: "upcoming-events",
      title: "Upcoming events",
      subtitle: `${upcoming.length} event(s) starting soon`,
      action: "View all",
      href: "/events",
    });
  }

  if (suggested.length > 0) {
    queues.push({
      id: "pending-events",
      title: "Pending events",
      subtitle: `${suggested.length} event(s) awaiting review`,
      action: "View all",
      href: "/events",
    });
  }

  queues.push({
    id: "all-events",
    title: "All events",
    subtitle: `${events.length} event(s) in your department`,
    action: "View all",
    href: "/events",
  });

  return queues;
}
