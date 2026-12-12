// node --conditions=react-server --import tsx --test tests/parent-availability.test.ts
import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import { AppwriteException, TablesDB } from "node-appwrite";
import { AccessDenied, checkedData, checkedGrant, readReply } from "../app/parents/parent-check";
import * as session from "../app/api/parents/session/route";
import { rotate } from "../lib/server/parent-access";
import { parentStore, type ParentGrant } from "../lib/server/parent-repository";

test("only explicit denial ends a session; an unavailable or malformed response never grants access", async () => {
  const temporary = (e: unknown) => e instanceof Error && !(e instanceof AccessDenied);
  for (const status of [401, 403, 404]) {
    await assert.rejects(readReply(Promise.resolve(new Response(null, { status }))), AccessDenied);
  }
  for (const status of [204, 408, 429, 500, 503]) {
    await assert.rejects(readReply(Promise.resolve(new Response(null, { status }))), temporary);
  }
  await assert.rejects(readReply(Promise.reject(new DOMException("Timeout", "TimeoutError"))), temporary);
  await assert.rejects(readReply(Promise.resolve(new Response("not JSON"))), temporary);
  assert.throws(() => checkedGrant({}), temporary);
  assert.throws(() => checkedGrant({ classId: "A", expiresAt: "invalid" }), temporary);
});

test("recovery requires exactly the original class and expiry, including the final state read", t => {
  const end = Date.parse("2030-01-02T00:00:00Z");
  let now = end - 1;
  t.mock.method(Date, "now", () => now);
  const grant = { classId: "A", expiresAt: new Date(end).toISOString() };
  const state = { room: { id: "A" }, expiresAt: grant.expiresAt, snapshots: [] };
  assert.deepEqual(checkedGrant(grant, grant), grant);
  assert.deepEqual(checkedData(state, grant), state);
  assert.throws(() => checkedGrant({ ...grant, classId: "B" }, grant), AccessDenied);
  assert.throws(() => checkedGrant({ ...grant, expiresAt: new Date(end + 1).toISOString() }, grant), AccessDenied);
  assert.throws(() => checkedData({ ...state, snapshots: [{ classId: "B" }] }, grant), AccessDenied);
  now = end;
  assert.throws(() => checkedGrant(grant), AccessDenied);
  assert.throws(() => checkedData(state, grant), AccessDenied);
});

test("a class read failure is 503, not revoked; a deleted or missing class stays denied", async t => {
  const origin = "https://school.example.invalid";
  Object.assign(process.env, {
    APPWRITE_ENDPOINT: origin + "/v1", APPWRITE_PROJECT_ID: "test", APPWRITE_API_KEY: "test",
    AVERIA_PARENT_VIEW_ORIGIN: origin, AVERIA_PARENT_VIEW_ENABLED: "1",
  });
  t.mock.method(globalThis, "fetch", () => assert.fail("Unexpected network request"));
  let grant: ParentGrant | null = null;
  t.mock.method(parentStore, "replace", async (_id: string, value: ParentGrant) => { grant = value; });
  t.mock.method(parentStore, "grant", async () => grant);
  let failure: Error | undefined;
  let deleted = false;
  t.mock.method(TablesDB.prototype, "getRow", async () => {
    if (failure) throw failure;
    return { $id: "A", deletedAt: deleted ? "deleted" : null };
  });
  const link = await rotate("A");
  const url = origin + "/api/parents/session";
  const exchanged = await session.POST(new NextRequest(url, {
    method: "POST", headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify({ code: link.path.split("#")[1] }),
  }));
  assert.equal(exchanged.status, 200);
  const cookie = exchanged.headers.get("set-cookie")!.split(";")[0];
  const check = () => session.GET(new NextRequest(url, { headers: { cookie } }));
  for (failure of [new Error(), new AppwriteException("", 429), new AppwriteException("", 404, "table_not_found")]) {
    assert.equal((await check()).status, 503);
  }
  failure = undefined;
  assert.equal((await check()).status, 200);
  deleted = true;
  assert.equal((await check()).status, 401);
  failure = new AppwriteException("", 404, "row_not_found");
  assert.equal((await check()).status, 401);
});
