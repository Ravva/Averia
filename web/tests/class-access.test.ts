// cd web && node --conditions=react-server --import tsx --test tests/class-access.test.ts
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { Client, TablesDB, Users } from "node-appwrite";
import * as XLSX from "xlsx";
import * as classes from "../app/api/classes/route";
import * as snapshots from "../app/api/snapshots/route";
import * as state from "../app/api/state/route";
import { findStudent, studentKey } from "../lib/student";
import { listSnapshotsForClasses } from "../lib/server/repository";

const when = "2026-09-10T00:00:00.000Z";
const host = "https://unit.invalid/";
const patch = (id: string, changes: object) =>
  new Request(host, { method: "PATCH", body: JSON.stringify({ id, ...changes }) });
const read = (suffix = "") => snapshots.GET(new Request(host + suffix));

type Row = { $id: string; [field: string]: unknown };
type Filter = { method: string; attribute: string; values: string[] };

// Exercise the real Next handlers and SDK query builder. No account, server or database.
function fixture(t: TestContext, actor = "teacher") {
  Object.assign(process.env, {
    APPWRITE_ENDPOINT: host + "v1", APPWRITE_PROJECT_ID: "test", APPWRITE_API_KEY: "not-a-key",
  });
  t.mock.method(globalThis, "fetch", () => assert.fail("Unexpected network request"));
  t.mock.method(Client.prototype, "call", () => assert.fail("Unexpected Appwrite operation"));
  t.mock.method(require("next/headers"), "cookies", async () => ({
    get: (name: string) => name === (actor ? "averia_session" : "averia_parent_view")
      ? { value: "unit" } : undefined,
  }));
  t.mock.method(Users.prototype, "listSessions", async ({ userId }: { userId: string }) =>
    ({ sessions: userId === (actor || "teacher") ? [{ $id: "unit" }] : [] }));

  const room = ($id: string, name: string, teacherIds: string[], deletedAt?: string) =>
    ({ $id, name, grade: 9, letter: name.slice(-1), createdAt: when, teacherIds, deletedAt });
  const slice = ($id: string, classId: string, deletedAt?: string) => ({
    $id, classId, uploadedBy: "teacher", uploadedAt: when, dataDate: "10.09.2026", deletedAt,
    payload: JSON.stringify({ rows: [{ name: classId + "-pupil" }] }),
  });
  const db: Record<string, Row[]> = {
    profiles: ["admin", "teacher", "unassigned", "viewer"].map((id) => ({
      $id: id, userId: id, name: id, email: id + "@example.invalid", createdAt: when,
      role: id === "unassigned" ? "teacher" : id,
    })),
    classes: [
      room("a", "9А", ["teacher", "another", "viewer"]), room("b", "9Б", ["teacher"]),
      room("c", "9В", ["another"]), room("archived", "9Г", ["teacher"], when),
    ],
    snapshots: [slice("A", "a"), slice("B", "b"), slice("C", "c"), slice("D", "archived"), slice("old", "a", when)],
    invites: [{ $id: "invite", invitedBy: "admin", token: "fake" }],
  };
  const rooms: string[] = [], payloads: string[] = [], writes: string[] = [];
  let snapshotQueries = 0, inviteQueries = 0;
  t.mock.method(TablesDB.prototype, "listRows", async ({ tableId, queries }: { tableId: string; queries: string[] }) => {
    const filters = queries.map((q): Filter => JSON.parse(q));
    const selected = filters.find((f) => f.method === "select")?.values;
    if (tableId === "snapshots") {
      snapshotQueries++;
      assert.ok(filters.some((f) => f.method === "equal" && f.attribute === "classId" && f.values.length));
      assert.ok(queries.every((q) => q.length <= 4096));
    }
    if (tableId === "invites") inviteQueries++;
    const rows = db[tableId].filter((row) => filters.every(({ method, attribute, values }) => {
      if (method === "equal") return values.includes(String(row[attribute]));
      if (method === "containsAny") return values.some((v) => (row[attribute] as string[]).includes(v));
      if (method === "isNull") return row[attribute] == null;
      return true;
    }));
    // Record precisely what the database would send, before any app-side filtering.
    if (tableId === "classes") rooms.push(...rows.map((r) => r.$id));
    if (tableId === "snapshots" && !selected) payloads.push(...rows.map((r) => r.$id));
    return { rows: selected ? rows.map((r) => Object.fromEntries(selected.map((k) => [k, r[k]]))) : rows };
  });

  type Input = { tableId: string; rowId: string; data: Record<string, unknown> };
  t.mock.method(TablesDB.prototype, "getRow", async ({ tableId, rowId }: Input) => {
    assert.equal(tableId, "classes");
    return db[tableId].find((r) => r.$id === rowId);
  });
  t.mock.method(TablesDB.prototype, "updateRow", async ({ tableId, rowId, data }: Input) => {
    writes.push(rowId);
    return Object.assign(db[tableId].find((r) => r.$id === rowId)!, data);
  });
  t.mock.method(TablesDB.prototype, "createRow", async ({ tableId, data }: Input) => {
    writes.push(tableId + ":" + String(data.classId));
    return { $id: "created" };
  });
  return { rooms, payloads, writes, reads: () => ({ snapshotQueries, inviteQueries }) };
}

test("teacher state, classes and pupil details use only active assignments", async (t) => {
  const f = fixture(t);
  const data = await (await state.GET()).json();
  assert.deepEqual(f.rooms, ["a", "b"]);
  assert.deepEqual(f.payloads, ["A", "B"]);
  assert.equal(f.reads().inviteQueries, 0);
  assert.deepEqual(data.users, [data.user]);
  assert.deepEqual(data.invites, []);
  assert.deepEqual((await (await classes.GET()).json()).classes, data.classes);
  assert.deepEqual(data.classes[0].teacherIds, ["teacher"]);
  const visible = data.snapshots.filter((s: { classId: string }) => s.classId === "a");
  assert.equal(await findStudent(visible, await studentKey("a", "a-pupil")), "a-pupil");
  assert.equal(await findStudent(visible, await studentKey("c", "c-pupil")), null);
});

test("snapshot reads are scoped before fetching, with and without a class ID", async (t) => {
  const f = fixture(t);
  assert.equal((await read("?classId=c")).status, 404);
  assert.equal((await read("?classId=archived")).status, 404);
  assert.equal((await read("?classId=")).status, 400);
  assert.equal((await read("?classId=a&classId=b")).status, 400);
  assert.equal(f.reads().snapshotQueries, 0);
  assert.equal((await (await read("?classId=a")).json()).snapshots.length, 1);
  assert.deepEqual(f.rooms, ["a"]);
  assert.deepEqual(f.payloads, ["A"]);
  assert.equal((await (await read()).json()).snapshots.length, 2);
  assert.deepEqual(f.payloads, ["A", "A", "B"]);
});

test("empty assignments cause zero reads from the snapshot table", async (t) => {
  const f = fixture(t, "unassigned");
  assert.deepEqual((await (await state.GET()).json()).snapshots, []);
  assert.deepEqual((await (await read()).json()).snapshots, []);
  assert.deepEqual(await listSnapshotsForClasses([]), []);
  assert.equal((await snapshots.PATCH(patch("A", { deletedAt: when }))).status, 404);
  assert.equal(f.reads().snapshotQueries, 0);
});

test("large scopes stay within the SDK query limit without widening access", async (t) => {
  const f = fixture(t);
  const ids = Array.from({ length: 105 }, (_, i) => String(i).padStart(36, "0"));
  const rows = await listSnapshotsForClasses(["a", ...ids, "b"]);
  assert.equal(f.reads().snapshotQueries, 2);
  assert.deepEqual(rows.map((s) => s.id), ["A", "B"]);
  assert.deepEqual(f.payloads, ["A", "B"]);
});

test("only current assignments permit deletion or undo; uploader identity grants no rights", async (t) => {
  const f = fixture(t);
  assert.equal((await classes.PATCH(patch("c", { teacherIds: ["teacher"] }))).status, 403);
  for (const id of ["C", "D"]) {
    assert.equal((await snapshots.PATCH(patch(id, { deletedAt: null }))).status, 404);
  }
  assert.equal((await snapshots.PATCH(patch("A", { deletedAt: when }))).status, 200);
  assert.deepEqual(f.payloads, []);
  assert.equal((await (await read("?classId=a")).json()).snapshots.length, 0);
  assert.equal((await snapshots.PATCH(patch("A", { deletedAt: null }))).status, 200);
  assert.equal((await (await read("?classId=a")).json()).snapshots.length, 1);
  assert.deepEqual(f.writes, ["A", "A"]);
});

test("admin gets the active workspace and can undo class deletion", async (t) => {
  const f = fixture(t, "admin");
  const data = await (await state.GET()).json();
  assert.deepEqual(f.payloads, ["A", "B", "C"]);
  assert.equal(data.users.length, 4);
  assert.equal(data.invites.length, 1);
  assert.equal((await classes.PATCH(patch("c", { deletedAt: when }))).status, 200);
  assert.equal((await read("?classId=c")).status, 404);
  assert.equal((await classes.PATCH(patch("c", { deletedAt: null }))).status, 200);
  assert.equal((await read("?classId=c")).status, 200);
});

function upload(classId: string, preview = false) {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
    ["10.09.2026"], ["01.09.2026"], ["9А"], ["Ученик", "Тест"], ["Синтетика", 4],
  ]));
  const body = new FormData();
  body.set("file", new File([XLSX.write(workbook, { type: "array", bookType: "xlsx" })], "unit.xlsx"));
  body.set("classId", classId);
  return snapshots.POST(new Request(host + (preview ? "?preview=1" : ""), { method: "POST", body }));
}

test("preview and upload enforce the same active-class policy", async (t) => {
  const f = fixture(t);
  assert.equal((await upload("c")).status, 404);
  assert.equal((await upload("archived", true)).status, 404);
  assert.equal(f.reads().snapshotQueries, 0);
  assert.equal((await upload("a", true)).status, 200);
  assert.deepEqual(f.writes, []);
  assert.equal((await upload("a")).status, 200);
  assert.deepEqual(f.writes, ["snapshots:a"]);
  assert.deepEqual(f.payloads, []);
});

for (const [actor, code] of [["", 401], ["viewer", 403]] as const) {
  test((actor ? "unknown role" : "viewer cookie alone") + " cannot read or write staff data", async (t) => {
    const f = fixture(t, actor);
    assert.equal((await state.GET()).status, code);
    assert.equal((await classes.GET()).status, code);
    assert.equal((await read()).status, code);
    assert.equal((await snapshots.PATCH(patch("A", { deletedAt: when }))).status, code);
    assert.equal((await upload("a")).status, code);
    assert.deepEqual(f.rooms, []);
    assert.deepEqual(f.writes, []);
    assert.equal(f.reads().snapshotQueries, 0);
  });
}
