/**
 * Unit tests of the route access rules (src/app/guard/evaluateAccess.ts).
 * No dependency: they use Node's built-in test runner. Run from the `frontend` folder with:
 *
 *   node --test "tests/unit/*.test.ts"
 *
 * (Node 22.18 or newer runs .ts files directly. evaluateAccess.ts has no import at run time, which
 * is why it can be tested this way.)
 */
import test from "node:test";
import assert from "node:assert/strict";
import { evaluateAccess, DEFAULT_LOGIN_PATH, DEFAULT_PUBLIC_ROUTES } from "../../src/app/guard/evaluateAccess.ts";

type Account = Parameters<typeof evaluateAccess>[0]["account"];
type Match = Parameters<typeof evaluateAccess>[0]["match"];

const admin: Account = { role: "admin", club_id: "club-1", department_id: null };
const leader: Account = { role: "department_leader", club_id: "club-1", department_id: "dept-1" };

/** Builds a route match without React: only `route.roles` and `params` matter to the rules. */
function match(params: Record<string, string>, roles?: ("admin" | "department_leader")[]): Match {
  return { route: { id: "test", path: "/x", component: () => null, roles }, params } as Match;
}

function decide(account: Account, m: Match, pathname = "/anything") {
  return evaluateAccess({ account, match: m, pathname });
}

// ---- 1. Nobody signed in ------------------------------------------------------------------
test("nobody signed in on a public route: allowed (renders the auth page)", () => {
  const login = match({});
  login.route.path = "/login";
  assert.deepEqual(decide(null, login, "/login"), { status: "allowed" });

  const register = match({});
  register.route.path = "/register";
  assert.deepEqual(decide(null, register, "/register"), { status: "allowed" });

  const forgot = match({});
  forgot.route.path = "/forgot-password";
  assert.deepEqual(decide(null, forgot, "/forgot-password"), { status: "allowed" });
});

test("nobody signed in on a protected route: redirect to the sign-in page", () => {
  assert.deepEqual(decide(null, match({ club_id: "club-1" })), {
    status: "unauthenticated",
    redirectTo: "/login",
    shouldRedirect: true,
  });
});

test("nobody signed in: an unknown address also asks to sign in (it does not reveal 404)", () => {
  assert.equal(decide(null, null, "/club-1/nothing").status, "unauthenticated");
});

test("nobody signed in, already on a public route: no redirect loop", () => {
  for (const path of ["/login", "/register", "/forgot-password", "/auth", "/auth/join"]) {
    const d = decide(null, null, path);
    assert.equal(d.status, "unauthenticated");
    assert.equal(d.status === "unauthenticated" && d.shouldRedirect, false, path);
  }
});

test("'/authors' is not part of the sign-in area", () => {
  const d = decide(null, null, "/authors");
  assert.equal(d.status === "unauthenticated" && d.shouldRedirect, true);
});

test("the sign-in address can be changed", () => {
  const d = evaluateAccess({ account: null, match: null, pathname: "/x", loginPath: "/signin" });
  assert.deepEqual(d, { status: "unauthenticated", redirectTo: "/signin", shouldRedirect: true });
  assert.equal(DEFAULT_LOGIN_PATH, "/login");
});

test("default public routes are /login, /register, /forgot-password and /reset-password", () => {
  assert.deepEqual(DEFAULT_PUBLIC_ROUTES, ["/login", "/register", "/forgot-password", "/reset-password"]);
});

// ---- 2. Unknown address -------------------------------------------------------------------
test("signed in, no page for the address: 404", () => {
  assert.deepEqual(decide(admin, null), { status: "not_found" });
  assert.deepEqual(decide(leader, null), { status: "not_found" });
});

// ---- 3. Allowed ---------------------------------------------------------------------------
test("own club page: allowed", () => {
  assert.deepEqual(decide(admin, match({ club_id: "club-1" })), { status: "allowed" });
  assert.deepEqual(decide(leader, match({ club_id: "club-1" })), { status: "allowed" });
});

test("page without club or department parameter: allowed for any signed-in user", () => {
  assert.deepEqual(decide(admin, match({})), { status: "allowed" });
  assert.deepEqual(decide(leader, match({})), { status: "allowed" });
});

test("leader: own department page: allowed", () => {
  assert.deepEqual(decide(leader, match({ club_id: "club-1", department_id: "dept-1" }, ["department_leader"])), {
    status: "allowed",
  });
});

test("route open to the account's role: allowed", () => {
  assert.deepEqual(decide(admin, match({ club_id: "club-1" }, ["admin", "department_leader"])), { status: "allowed" });
});

test("admin: any department address of his own club (the backend checks the department)", () => {
  assert.deepEqual(decide(admin, match({ club_id: "club-1", department_id: "dept-9" })), { status: "allowed" });
});

// ---- 4. 403: another club ----------------------------------------------------------------
test("another club's address: 403 (club), for every role", () => {
  assert.deepEqual(decide(admin, match({ club_id: "club-2" })), { status: "forbidden", reason: "club" });
  assert.deepEqual(decide(leader, match({ club_id: "club-2" })), { status: "forbidden", reason: "club" });
});

test("another club wins over a department or role problem", () => {
  const d = decide(leader, match({ club_id: "club-2", department_id: "dept-2" }, ["admin"]));
  assert.deepEqual(d, { status: "forbidden", reason: "club" });
});

// ---- 5. 403: another department ----------------------------------------------------------
test("leader: another department of his own club: 403 (department)", () => {
  assert.deepEqual(decide(leader, match({ club_id: "club-1", department_id: "dept-2" })), {
    status: "forbidden",
    reason: "department",
  });
});

test("leader without a department: every department address is refused", () => {
  const broken: Account = { role: "department_leader", club_id: "club-1", department_id: null };
  assert.deepEqual(decide(broken, match({ club_id: "club-1", department_id: "dept-1" })), {
    status: "forbidden",
    reason: "department",
  });
});

// ---- 6. 403: role mismatch ---------------------------------------------------------------
test("leader on an admin-only page: 403 (role)", () => {
  assert.deepEqual(decide(leader, match({ club_id: "club-1" }, ["admin"])), { status: "forbidden", reason: "role" });
});

test("admin on a leader-only page: 403 (role)", () => {
  assert.deepEqual(decide(admin, match({ club_id: "club-1", department_id: "dept-1" }, ["department_leader"])), {
    status: "forbidden",
    reason: "role",
  });
});

// ---- 7. Safety of the answer -------------------------------------------------------------
test("a refusal carries only a reason code, never the ids of the other club or department", () => {
  const d = decide(leader, match({ club_id: "secret-club", department_id: "secret-dept" }));
  assert.ok(!JSON.stringify(d).includes("secret"));
});

test("decisions are deterministic and do not change their inputs", () => {
  const account: Account = { ...leader! };
  const m = match({ club_id: "club-1" });
  const before = JSON.stringify([account, m?.params]);
  evaluateAccess({ account, match: m, pathname: "/x" });
  evaluateAccess({ account, match: m, pathname: "/x" });
  assert.equal(JSON.stringify([account, m?.params]), before);
});
