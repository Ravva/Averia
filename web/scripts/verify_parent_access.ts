// Run from web/: node --conditions=react-server --import tsx --test scripts/verify_parent_access.ts
// Invoke the actual route handlers, but replace every persistence and session operation.
import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import * as links from "../app/api/parents/links/route";
import * as session from "../app/api/parents/session/route";
import * as state from "../app/api/parents/state/route";
import { parentStore, type ParentGrant } from "../lib/server/parent-repository";
import { buildPayload } from "../lib/arith";
import type { ClassRoom, Snapshot, User } from "../lib/types";

const origin = "https://school.example.test";
const start = Date.parse("2026-03-26T14:15:16.123Z");
const end = start + 168 * 3600_000;
const a = "demo.1", b = "demo.2";
const iso = (ms: number) => new Date(ms).toISOString();
const teacher: User = { id: "staff-only", role: "teacher", name: "Test", email: "", createdAt: iso(start) };
const room = (id: string): ClassRoom => ({
  id, grade: 9, name: "Test " + id, letter: "A", teacherIds: id === a ? [teacher.id] : [], createdAt: iso(start),
});
const row = (classId: string): Snapshot => ({
  id: "snapshot-" + classId, classId, fileName: "staff-only.xlsx", uploadedBy: teacher.id,
  periodStart: "", uploadedAt: iso(start), dataDate: "26.03.2026",
  payload: buildPayload({ students: ["Fixture " + classId], subjects: ["Example"], grid: [[4]] },
    "Test " + classId, "26.03.2026", 9),
});

function req(path: string, method = "GET", data?: object, cookie = "", from = origin) {
  const headers = new Headers();
  if (cookie) headers.set("Cookie", cookie);
  if (data) headers.set("Content-Type", "application/json");
  if (method !== "GET" && from) headers.set("Origin", from);
  return new NextRequest(origin + "/api/parents/" + path, { method, headers, body: JSON.stringify(data) });
}

test("parent routes: no real service or data", async t => {
  const network = t.mock.method(globalThis, "fetch", async () => { throw new Error("Network forbidden"); });
  let now = start;
  t.mock.method(Date, "now", () => now);
  let user: User | null = teacher;
  let archived = false, missingSchema = false, revokeDuringRead = false;
  const storage = new Map<string, ParentGrant>();
  const staff = t.mock.method(parentStore, "staff", async () => user);
  t.mock.method(parentStore, "staffRoom", async (_user: User, id: string) =>
    [a, b].includes(id) ? { ...room(id), deletedAt: archived ? iso(start) : undefined } : null);
  t.mock.method(parentStore, "room", async (id: string) =>
    [a, b].includes(id) ? { ...room(id), deletedAt: archived ? iso(start) : undefined } : null);
  const grants = t.mock.method(parentStore, "grant", async (id: string) => {
    if (missingSchema) throw new Error("staff-only");
    return storage.get(id) ?? null;
  });
  const writes = t.mock.method(parentStore, "replace", async (id: string, value: ParentGrant) => {
    storage.set(id, value);
  });
  const removals = t.mock.method(parentStore, "revoke", async (id: string) => { storage.delete(id); });
  const grades = t.mock.method(parentStore, "snapshots", async (id: string) => {
    if (revokeDuringRead) storage.delete(id);
    // Include deliberately extraneous rows to check the final response projection too.
    return [row(id), row(b), { ...row(id), id: "archived", deletedAt: iso(start) }];
  });
  process.env.AVERIA_PARENT_VIEW_ORIGIN = origin;
  delete process.env.AVERIA_PARENT_VIEW_ENABLED;
  const issue = (classId = a) => links.POST(req("links", "POST", { classId }));
  const exchange = (code: string) => session.POST(req("session", "POST", { code }));
  const status = (cookie: string) => session.GET(req("session", "GET", undefined, cookie));
  const read = (cookie: string) => state.GET(req("state?classId=" + b, "GET", undefined, cookie));
  const summary = () => links.GET(req("links?classId=" + a));
  const cookieOf = (res: Response) => res.headers.get("set-cookie")?.split(";")[0] ?? "";
  const policy = (res: Response) => {
    assert.match(res.headers.get("cache-control") ?? "", /no-store/);
    assert.equal(res.headers.get("referrer-policy"), "no-referrer");
    assert.match(res.headers.get("x-robots-tag") ?? "", /noindex/);
    assert.equal(res.headers.get("access-control-allow-origin"), null);
  };
  let code = "", cookie = "";

  await t.test("disabled by default, both sides fail closed without storage reads", async () => {
    for (const res of [await issue(), await summary(), await exchange("invalid"), await status(""), await read("")]) {
      assert.equal(res.status, 404);
      policy(res);
    }
    assert.equal(staff.mock.callCount() + grants.mock.callCount() + grades.mock.callCount(), 0);
    process.env.AVERIA_PARENT_VIEW_ENABLED = "1";
  });

  await t.test("production requires a pinned HTTPS origin; local Next URLs need an exact override", async () => {
    const env: Record<string, string | undefined> = process.env;
    const before = env.NODE_ENV;
    try {
      env.NODE_ENV = "production";
      delete env.AVERIA_PARENT_VIEW_ORIGIN;
      assert.equal((await summary()).status, 503);
      env.AVERIA_PARENT_VIEW_ORIGIN = "http://school.example.test";
      assert.equal((await issue()).status, 503);
      env.NODE_ENV = "development";
      const local = "http://127.0.0.1:3000";
      const localRequest = () => new NextRequest(local + "/api/parents/session", {
        method: "POST", headers: { Origin: local, "Content-Type": "application/json" },
        body: JSON.stringify({ code: "invalid" }),
      });
      delete env.AVERIA_PARENT_VIEW_ORIGIN;
      assert.equal((await session.POST(localRequest())).status, 403);
      env.AVERIA_PARENT_VIEW_ORIGIN = local;
      assert.equal((await session.POST(localRequest())).status, 401);
    } finally {
      env.AVERIA_PARENT_VIEW_ORIGIN = origin;
      if (before === undefined) delete env.NODE_ENV;
      else env.NODE_ENV = before;
    }
  });

  await t.test("only assigned staff or admin; mutations require a same-origin JSON request", async () => {
    assert.equal((await issue(b)).status, 403);
    assert.equal((await links.GET(req("links?classId=" + b))).status, 403);
    assert.equal((await links.DELETE(req("links", "DELETE", { classId: b }))).status, 403);
    for (const from of ["", "https://unrelated.example.test"]) {
      assert.equal((await links.POST(req("links", "POST", { classId: a }, "", from))).status, 403);
      assert.equal((await session.POST(req("session", "POST", { code: "invalid" }, "", from))).status, 403);
    }
    assert.equal(writes.mock.callCount(), 0);
    user = { ...teacher, role: "admin" };
    assert.equal((await issue(b)).status, 200);
    user = teacher;
    assert.equal(await (await summary()).json(), null);
    const result = await issue();
    policy(result);
    const link = await result.json();
    assert.equal(link.expiresAt, iso(end));
    assert.match(link.path, /^\/parents#demo\.1\.[A-Za-z0-9_-]{43}$/);
    code = link.path.slice("/parents#".length);
    const saved = storage.get(a)!;
    assert.deepEqual(Object.keys(saved).sort(), ["digest", "expiresAt", "issuedAt"]);
    assert.match(saved.digest, /^[0-9a-f]{64}$/);
    assert.deepEqual(await (await summary()).json(), { issuedAt: iso(start), expiresAt: iso(end) });
    assert.equal((await read("averia_session=staff-only")).status, 401);
  });

  await t.test("exchange binds the exact key and class; polling reads no grades and never refreshes TTL", async () => {
    user = null;
    now = start + 5 * 86400_000;
    for (const bad of ["", code + ".", code.replace(a, b), a + "." + "A".repeat(43)]) {
      assert.equal((await exchange(bad)).status, 401);
    }
    const result = await exchange(code);
    const set = result.headers.get("set-cookie")!;
    cookie = cookieOf(result);
    policy(result);
    assert.match(cookie, /^averia_parent_view=/);
    assert.ok(!set.includes(code) && !set.includes(storage.get(a)!.digest));
    assert.ok(set.includes("Expires=" + new Date(end).toUTCString()));
    assert.match(set, /Path=\/api\/parents;/);
    for (const flag of ["HttpOnly", "SameSite=strict", "Secure"]) assert.ok(set.toLowerCase().includes(flag.toLowerCase()));
    assert.deepEqual(await result.json(), { classId: a, expiresAt: iso(end) });
    const ping = await status(cookie);
    assert.deepEqual(await ping.json(), { classId: a, expiresAt: iso(end) });
    assert.equal(ping.headers.get("set-cookie"), null);
    assert.equal(grades.mock.callCount(), 0);
  });

  await t.test("only active snapshots of the authenticated class and no management metadata or writes", async () => {
    const result = await read(cookie);
    policy(result);
    const dto = await result.json();
    assert.deepEqual(Object.keys(dto).sort(), ["expiresAt", "room", "snapshots"]);
    assert.equal(dto.room.id, a);
    assert.deepEqual(dto.room.teacherIds, []);
    assert.deepEqual(dto.snapshots.map((s: Snapshot) => s.id), ["snapshot-" + a]);
    assert.deepEqual(dto.snapshots[0].payload, row(a).payload);
    assert.doesNotMatch(JSON.stringify(dto), /staff-only|demo\.2|archived/);
    assert.deepEqual(grades.mock.calls[0].arguments, [a]);
    assert.deepEqual(Object.keys(state), ["GET"]);
    for (const fn of [links.POST, links.DELETE]) {
      assert.equal((await fn(req("links", fn === links.POST ? "POST" : "DELETE", { classId: a }, cookie))).status, 401);
    }
    assert.equal(writes.mock.callCount(), 2);
    assert.equal(removals.mock.callCount(), 0);
    archived = true;
    assert.equal((await read(cookie)).status, 401);
    assert.equal((await exchange(code)).status, 401);
    assert.equal(grades.mock.callCount(), 1);
    archived = false;
  });

  await t.test("exact 168-hour boundary, rotation and revocation also invalidate existing cookies", async () => {
    now = end - 1;
    assert.equal((await status(cookie)).status, 200);
    now = end;
    assert.equal((await status(cookie)).status, 401);
    assert.equal((await read(cookie)).status, 401);
    assert.equal((await exchange(code)).status, 401);
    user = teacher;
    assert.equal(await (await summary()).json(), null);
    const nextCode = async () => (await (await issue()).json()).path.slice("/parents#".length);
    const prior = await nextCode();
    const existing = cookieOf(await exchange(prior));
    const next = await nextCode();
    assert.equal(storage.size, 2);
    assert.equal((await exchange(prior)).status, 401);
    assert.equal((await status(existing)).status, 401);
    assert.equal((await read(existing)).status, 401);
    const current = cookieOf(await exchange(next));
    assert.equal((await status(current)).status, 200);
    assert.equal((await links.DELETE(req("links", "DELETE", { classId: a }))).status, 200);
    assert.equal((await status(current)).status, 401);
    assert.equal((await exchange(next)).status, 401);
    const pending = cookieOf(await exchange(await nextCode()));
    revokeDuringRead = true;
    assert.equal((await read(pending)).status, 401);
  });

  await t.test("missing schema never releases backend errors or enables a fallback", async () => {
    missingSchema = true;
    for (const res of [await summary(), await status(cookie), await read(cookie)]) {
      assert.equal(res.status, 503);
      assert.doesNotMatch(await res.text(), /staff-only|stack/);
      policy(res);
    }
    assert.equal(network.mock.callCount(), 0);
  });
});
