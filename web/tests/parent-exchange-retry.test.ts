
import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { NextRequest } from "next/server";
import { AppwriteException, TablesDB } from "node-appwrite";
import { POST } from "../app/api/parents/session/route";
import { rotate } from "../lib/server/parent-access";
import { parentStore, type ParentGrant } from "../lib/server/parent-repository";

const origin = "https://school.example.invalid";
const classroom = "qa-A";
const timeout = () => new DOMException("Test timeout", "TimeoutError");

async function fixture(t: TestContext) {
  Object.assign(process.env, {
    APPWRITE_ENDPOINT: origin + "/v1", APPWRITE_PROJECT_ID: "test", APPWRITE_API_KEY: "test",
    AVERIA_PARENT_VIEW_ORIGIN: origin, AVERIA_PARENT_VIEW_ENABLED: "1",
  });
  t.mock.method(globalThis, "fetch", () => assert.fail("Unexpected network request"));
  let grant: ParentGrant | null = null;
  let grantReads = 0;
  let classReads = 0;
  let classRead = async (_count: number): Promise<void> => {};
  t.mock.method(parentStore, "replace", async (_id: string, value: ParentGrant) => { grant = value; });
  t.mock.method(parentStore, "grant", async () => { grantReads++; return grant; });
  t.mock.method(TablesDB.prototype, "getRow", async () => {
    await classRead(++classReads);
    return { $id: classroom, deletedAt: null };
  });
  const link = await rotate(classroom);
  const code = link.path.split("#")[1];
  return {
    link,
    post: (value = code) => POST(new NextRequest(origin + "/api/parents/session", {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json", "Sec-Fetch-Site": "same-origin" },
      body: JSON.stringify({ code: value }),
    })),
    failClassUsing: (fn: typeof classRead) => { classRead = fn; },
    revoke: () => { grant = null; },
    counts: () => [grantReads, classReads],
  };
}

test("first exchange retries one timeout and keeps the original deadline and protected cookie", async t => {
  const mock = await fixture(t);
  mock.failClassUsing(async count => { if (count === 1) throw timeout(); });
  const result = await mock.post();
  assert.equal(result.status, 200);
  assert.deepEqual(mock.counts(), [2, 2]);
  assert.deepEqual(await result.json(), { classId: classroom, expiresAt: mock.link.expiresAt });
  const flags = (result.headers.get("set-cookie") ?? "").split(";").slice(1).map(flag => flag.trim().toLowerCase());
  for (const flag of ["httponly", "secure", "samesite=strict", "path=/api/parents"]) assert.ok(flags.includes(flag));
  assert.match(result.headers.get("cache-control") ?? "", /no-store/);
});

test("rotation during a timeout invalidates the original exchange before issuing any cookie", async t => {
  const mock = await fixture(t);
  mock.failClassUsing(async () => { await rotate(classroom); throw timeout(); });
  const result = await mock.post();
  assert.equal(result.status, 401);
  assert.equal(result.headers.get("set-cookie"), null);
  assert.deepEqual(mock.counts(), [2, 1]);
});

test("continued server failure stops after the second read and grants no session", async t => {
  const mock = await fixture(t);
  mock.failClassUsing(async () => { throw new AppwriteException("Test unavailable", 503, "general_server_error"); });
  const result = await mock.post();
  assert.equal(result.status, 503);
  assert.equal(result.headers.get("set-cookie"), null);
  assert.deepEqual(mock.counts(), [2, 2]);
});

test("revoked and genuinely missing grants are not retried", async t => {
  const mock = await fixture(t);
  mock.revoke();
  const result = await mock.post();
  assert.equal(result.status, 401);
  assert.equal(result.headers.get("set-cookie"), null);
  assert.deepEqual(mock.counts(), [1, 0]);
});
