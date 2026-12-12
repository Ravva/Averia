// node --import tsx --test tests/parent-entry.test.ts
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { AccessDenied } from "../app/parents/parent-check";
import { attemptSignal, changedHash, finishExchange, POST_OPTIONS } from "../app/parents/parent-entry";

const grant = { classId: "demo.1", expiresAt: new Date(Date.now() + 60_000).toISOString() };
const failure = (status: number) => new Response(null, { status });

function fixture(t: TestContext, responses: (Response | null)[]) {
  const delays: number[] = [];
  const controller = new AbortController();
  t.mock.method(globalThis, "setTimeout", (fn: () => void, ms: number) => {
    delays.push(ms);
    queueMicrotask(fn);
  });
  const post = t.mock.fn(async () => responses.shift() ?? null);
  const entry = { classId: grant.classId, first: post(), post, controller };
  return { entry, delays, attempts: () => post.mock.callCount() };
}

test("the same exchange retries transport failures, service errors and non-JSON responses", async t => {
  for (const [label, first] of [
    ["connection", null], ["rate limit", failure(429)], ["Appwrite", failure(503)], ["HTML", new Response("<html>")],
  ] as const) {
    await t.test(label, async child => {
      const f = fixture(child, [first, Response.json(grant)]);
      assert.deepEqual(await finishExchange(f.entry), grant);
      assert.equal(f.attempts(), 2);
      assert.deepEqual(f.delays, [2_000]);
      assert.equal(f.entry.controller.signal.aborted, true);
    });
  }
});

test("retries are bounded, then the exchange is discarded", async t => {
  const f = fixture(t, [failure(503), null, failure(500), Response.json(grant)]);
  await assert.rejects(finishExchange(f.entry));
  assert.equal(f.attempts(), 3);
  assert.deepEqual(f.delays, [2_000, 5_000]);
  assert.equal(f.entry.controller.signal.aborted, true);
});

test("a denial, wrong class or cancellation cannot be retried", async t => {
  for (const response of [failure(401), failure(403), failure(404), Response.json({ ...grant, classId: "B" })]) {
    const f = fixture(t, [response, Response.json(grant)]);
    await assert.rejects(finishExchange(f.entry), AccessDenied);
    assert.equal(f.attempts(), 1);
  }
  const f = fixture(t, [failure(503), Response.json(grant)]);
  const result = finishExchange(f.entry);
  f.entry.controller.abort();
  await assert.rejects(result);
  assert.equal(f.attempts(), 1);
});

test("each attempt has its own deadline without AbortSignal.any, and cancellation ends the active request", async () => {
  const owner = new AbortController();
  const first = attemptSignal(owner, 5);
  await new Promise(resolve => setTimeout(resolve, 20));
  assert.equal(first.aborted, true);
  assert.equal(owner.signal.aborted, false);
  const retry = attemptSignal(owner, 10_000);
  assert.equal(retry.aborted, false);
  owner.abort();
  assert.equal(retry.aborted, true);
});

test("the exchange is same-origin only, with no path or fragment in Referer", () => {
  assert.equal(POST_OPTIONS.mode, "same-origin");
  assert.equal(POST_OPTIONS.credentials, "same-origin");
  assert.equal(POST_OPTIONS.redirect, "error");
  assert.equal(POST_OPTIONS.referrerPolicy, "origin");
});

test("a hashchange queued during hydration survives URL cleanup but cannot override a newer fragment", t => {
  const page = new URL("https://test.invalid/parents");
  Object.defineProperty(globalThis, "location", { configurable: true, value: page });
  t.after(() => { Reflect.deleteProperty(globalThis, "location"); });
  const event = (newURL: string) => ({ newURL }) as HashChangeEvent;
  const queued = event(page.href + "#second");
  assert.equal(changedHash(queued), "#second");
  assert.equal(changedHash(event("https://other.invalid/parents#ignored")), "");
  assert.equal(changedHash(event("https://test.invalid/login#ignored")), "");
  page.hash = "#third";
  assert.equal(changedHash(queued), "");
  assert.equal(changedHash(event(page.href)), "#third");
});
