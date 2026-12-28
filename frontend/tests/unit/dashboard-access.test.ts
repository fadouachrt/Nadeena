/**
 * Unit tests of dashboard role access and department isolation.
 * Uses P3-04 evaluateAccess to verify route protection.
 *
 * Run from the `frontend` folder with:
 *
 *   node --test "tests/unit/*.test.ts"
 */
import test from "node:test";
import assert from "node:assert/strict";
import { evaluateAccess } from "../../src/app/guard/evaluateAccess.ts";
import type { RouteMatch } from "../../src/app/routes/findRoute.ts";

type Account = Parameters<typeof evaluateAccess>[0]["account"];

const admin: Account = { role: "admin", club_id: "club-1", department_id: null };
const leader: Account = { role: "department_leader", club_id: "club-1", department_id: "dept-1" };
const anonymous: Account | null = null;

function match(params: Record<string, string>, roles?: ("admin" | "department_leader")[]): RouteMatch {
  return { route: { id: "test", path: "/x", component: () => null, roles }, params } as RouteMatch;
}

function decide(account: Account | null, m: RouteMatch | null, pathname = "/anything") {
  return evaluateAccess({ account, match: m, pathname });
}

// ---- Anonymous access -----------------------------------------------------------------

test("anonymous: admin dashboard → unauthenticated (redirect to /login)", () => {
  const d = decide(anonymous, match({ club_id: "club-1" }, ["admin"]), "/club-1/dashboard");
  assert.equal(d.status, "unauthenticated");
  assert.equal(d.redirectTo, "/login");
});

test("anonymous: leader dashboard → unauthenticated (redirect to /login)", () => {
  const d = decide(anonymous, match({ club_id: "club-1", department_id: "dept-1" }, ["department_leader"]), "/club-1/dept-1/dashboard");
  assert.equal(d.status, "unauthenticated");
  assert.equal(d.redirectTo, "/login");
});

// ---- Admin vs Leader role separation --------------------------------------------------

test("admin: own club admin dashboard → allowed", () => {
  const d = decide(admin, match({ club_id: "club-1" }, ["admin"]), "/club-1/dashboard");
  assert.equal(d.status, "allowed");
});

test("admin: leader dashboard → 403 (role)", () => {
  const d = decide(admin, match({ club_id: "club-1", department_id: "dept-1" }, ["department_leader"]), "/club-1/dept-1/dashboard");
  assert.equal(d.status, "forbidden");
  assert.equal(d.reason, "role");
});

test("leader: own department leader dashboard → allowed", () => {
  const d = decide(leader, match({ club_id: "club-1", department_id: "dept-1" }, ["department_leader"]), "/club-1/dept-1/dashboard");
  assert.equal(d.status, "allowed");
});

test("leader: admin dashboard → 403 (role)", () => {
  const d = decide(leader, match({ club_id: "club-1" }, ["admin"]), "/club-1/dashboard");
  assert.equal(d.status, "forbidden");
  assert.equal(d.reason, "role");
});

// ---- Department isolation -------------------------------------------------------------

test("leader: another department of own club → 403 (department)", () => {
  const d = decide(leader, match({ club_id: "club-1", department_id: "dept-2" }, ["department_leader"]), "/club-1/dept-2/dashboard");
  assert.equal(d.status, "forbidden");
  assert.equal(d.reason, "department");
});

test("leader: another club → 403 (club)", () => {
  const d = decide(leader, match({ club_id: "club-2", department_id: "dept-3" }, ["department_leader"]), "/club-2/dept-3/dashboard");
  assert.equal(d.status, "forbidden");
  assert.equal(d.reason, "club");
});

test("admin: another club's admin dashboard → 403 (club)", () => {
  const d = decide(admin, match({ club_id: "club-2" }, ["admin"]), "/club-2/dashboard");
  assert.equal(d.status, "forbidden");
  assert.equal(d.reason, "club");
});

test("leader without department: any department address → 403 (department)", () => {
  const broken: Account = { role: "department_leader", club_id: "club-1", department_id: null };
  const d = decide(broken, match({ club_id: "club-1", department_id: "dept-1" }, ["department_leader"]), "/club-1/dept-1/dashboard");
  assert.equal(d.status, "forbidden");
  assert.equal(d.reason, "department");
});

// ---- Refusal safety -------------------------------------------------------------------

test("refusal carries only reason code, never other club/department ids", () => {
  const d = decide(leader, match({ club_id: "secret-club", department_id: "secret-dept" }, ["department_leader"]), "/secret-club/secret-dept/dashboard");
  const json = JSON.stringify(d);
  assert.ok(!json.includes("secret-club"));
  assert.ok(!json.includes("secret-dept"));
});
