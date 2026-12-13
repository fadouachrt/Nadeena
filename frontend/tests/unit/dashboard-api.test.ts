/**
 * Unit tests of dashboard calculations (src/features/dashboard/api.ts).
 * No dependency: pure functions, no React, no browser.
 * Run from the `frontend` folder with:
 *
 *   node --test "tests/unit/*.test.ts"
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  computeKpis,
  buildAdminQueues,
  buildLeaderQueues,
  type DashboardRawData,
  type QueueItem,
} from "../../src/features/dashboard/api.ts";

function makeEvent(overrides: Partial<{
  id: string;
  status: "suggested" | "approved" | "rejected" | "in_progress" | "finished" | "cancelled";
  department_id: string | null;
  start_time: string;
}> = {}): any {
  return {
    id: overrides.id ?? "evt-1",
    club_id: "club-1",
    department_id: overrides.department_id ?? null,
    title: "Test event",
    description: null,
    start_time: overrides.start_time ?? "2026-12-01T10:00:00Z",
    end_time: "2026-12-01T12:00:00Z",
    status: overrides.status ?? "approved",
    requested_budget: undefined,
    department_name: null,
    department_color: null,
  };
}

function makeTask(overrides: Partial<{
  id: string;
  status: "not_started" | "in_progress" | "done";
}> = {}): any {
  return {
    id: overrides.id ?? "task-1",
    club_id: "club-1",
    event_id: "evt-1",
    title: "Test task",
    description: null,
    status: overrides.status ?? "not_started",
    created_at: "2026-12-01T10:00:00Z",
    assignee_ids: [],
  };
}

const now = new Date("2026-12-09T12:00:00Z");

// ---- computeKpis ------------------------------------------------------------------

test("computeKpis: admin counts all club data", () => {
  const data: DashboardRawData = {
    events: [makeEvent({ status: "suggested" }), makeEvent({ status: "approved" })],
    tasks: [makeTask({ status: "not_started" }), makeTask({ status: "done" })],
    members: [{ id: "m1", full_name: "Alice" }, { id: "m2", full_name: "Bob" }],
  };

  const kpis = computeKpis(data);
  const byLabel = Object.fromEntries(kpis.map((k) => [k.label, k.value]));

  assert.equal(byLabel["Members"], 2);
  assert.equal(byLabel["Events"], 2);
  assert.equal(byLabel["Pending events"], 1);
  assert.equal(byLabel["Active events"], 1);
  assert.equal(byLabel["Tasks"], 2);
  assert.equal(byLabel["Pending tasks"], 1);
  assert.equal(byLabel["Completed tasks"], 1);
});

test("computeKpis: empty data returns zeros", () => {
  const data: DashboardRawData = { events: [], tasks: [], members: [] };
  const kpis = computeKpis(data);

  assert.equal(kpis.length, 7);
  for (const k of kpis) {
    assert.equal(k.value, 0, `${k.label} should be 0`);
  }
});

test("computeKpis: counts only suggested as pending events", () => {
  const data: DashboardRawData = {
    events: [
      makeEvent({ status: "suggested" }),
      makeEvent({ status: "approved" }),
      makeEvent({ status: "rejected" }),
      makeEvent({ status: "in_progress" }),
      makeEvent({ status: "finished" }),
      makeEvent({ status: "cancelled" }),
    ],
    tasks: [],
    members: [],
  };

  const kpis = computeKpis(data);
  const byLabel = Object.fromEntries(kpis.map((k) => [k.label, k.value]));

  assert.equal(byLabel["Pending events"], 1);
  assert.equal(byLabel["Active events"], 2); // approved + in_progress
});

// ---- buildAdminQueues -------------------------------------------------------------

test("buildAdminQueues: includes needs-review when suggested events exist", () => {
  const data: DashboardRawData = {
    events: [makeEvent({ status: "suggested" })],
    tasks: [],
    members: [],
  };

  const queues = buildAdminQueues(data, now);
  assert.ok(queues.some((q) => q.id === "needs-review"));
  assert.equal(queues.find((q) => q.id === "needs-review")!.title, "Needs review");
});

test("buildAdminQueues: excludes needs-review when no suggested events", () => {
  const data: DashboardRawData = {
    events: [makeEvent({ status: "approved" })],
    tasks: [],
    members: [],
  };

  const queues = buildAdminQueues(data, now);
  assert.ok(!queues.some((q) => q.id === "needs-review"));
});

test("buildAdminQueues: always includes all-events", () => {
  const data: DashboardRawData = { events: [], tasks: [], members: [] };
  const queues = buildAdminQueues(data, now);
  assert.ok(queues.some((q) => q.id === "all-events"));
  assert.equal(queues.find((q) => q.id === "all-events")!.subtitle, "0 event(s) in your club");
});

// ---- buildLeaderQueues ------------------------------------------------------------

test("buildLeaderQueues: includes my-tasks when pending tasks exist", () => {
  const data: DashboardRawData = {
    events: [],
    tasks: [makeTask({ status: "not_started" }), makeTask({ status: "in_progress" })],
    members: [],
  };

  const queues = buildLeaderQueues(data, now);
  assert.ok(queues.some((q) => q.id === "my-tasks"));
  assert.equal(queues.find((q) => q.id === "my-tasks")!.title, "My tasks");
});

test("buildLeaderQueues: excludes my-tasks when all tasks are done", () => {
  const data: DashboardRawData = {
    events: [],
    tasks: [makeTask({ status: "done" })],
    members: [],
  };

  const queues = buildLeaderQueues(data, now);
  assert.ok(!queues.some((q) => q.id === "my-tasks"));
});

test("buildLeaderQueues: always includes all-events", () => {
  const data: DashboardRawData = { events: [], tasks: [], members: [] };
  const queues = buildLeaderQueues(data, now);
  assert.ok(queues.some((q) => q.id === "all-events"));
  assert.equal(queues.find((q) => q.id === "all-events")!.subtitle, "0 event(s) in your department");
});

// ---- QueueItem type ------------------------------------------------------------------

test("QueueItem: has required fields", () => {
  const item: QueueItem = {
    id: "q1",
    title: "Test",
    subtitle: "Subtitle",
    action: "View",
    href: "/events",
  };
  assert.equal(item.id, "q1");
  assert.equal(item.title, "Test");
  assert.equal(item.action, "View");
  assert.equal(item.href, "/events");
});
