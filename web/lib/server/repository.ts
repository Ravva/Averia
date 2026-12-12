import "server-only";
import { Query } from "node-appwrite";
import { tablesDb, DATABASE_ID, TABLES, withRetry } from "./appwrite";
import type { ClassRoom, Invite, InviteStatus, Payload, Role, Snapshot, User } from "@/lib/types";

interface Row {
  $id: string;
  [key: string]: unknown;
}

function toUser(row: Row) {
  return {
    id: String(row.userId),
    name: String(row.name),
    email: String(row.email),
    role: String(row.role) as Role,
    createdAt: String(row.createdAt),
  };
}

function toClass(row: Row): ClassRoom {
  return {
    id: row.$id,
    name: String(row.name),
    grade: Number(row.grade),
    letter: String(row.letter),
    teacherIds: Array.isArray(row.teacherIds) ? (row.teacherIds as string[]) : [],
    createdAt: String(row.createdAt),
    deletedAt: row.deletedAt ? String(row.deletedAt) : undefined,
  };
}

function toInvite(row: Row): Invite {
  return {
    id: row.$id,
    email: String(row.email),
    classIds: Array.isArray(row.classIds) ? (row.classIds as string[]) : [],
    token: String(row.token),
    createdAt: String(row.createdAt),
    expiresAt: String(row.expiresAt),
    status: String(row.status) as InviteStatus,
    invitedBy: String(row.invitedBy),
    role: (row.role ? String(row.role) : "teacher") as Role,
  };
}

function toSnapshot(row: Row): Snapshot {
  return {
    id: row.$id,
    classId: String(row.classId),
    fileName: "",
    dataDate: String(row.dataDate),
    periodStart: row.periodStart ? String(row.periodStart) : "",
    uploadedAt: String(row.uploadedAt),
    uploadedBy: String(row.uploadedBy),
    payload: (typeof row.payload === "string" ? JSON.parse(row.payload) : row.payload) as Payload,
    deletedAt: row.deletedAt ? String(row.deletedAt) : undefined,
  };
}

export async function listUsers() {
  const rows = await withRetry(() =>
    tablesDb().listRows({
      databaseId: DATABASE_ID,
      tableId: TABLES.profiles,
      queries: [Query.orderAsc("createdAt"), Query.limit(200)],
    }),
  );
  return (rows.rows as unknown as Row[]).map(toUser);
}

export function canAccessClass(user: User, room: ClassRoom) {
  return Boolean(user.id && !room.deletedAt && (
    user.role === "admin" || (user.role === "teacher" && room.teacherIds.includes(user.id))
  ));
}

/** Scope at the database, then verify the exact assignment before using any IDs. */
export async function listClasses(user: User, classId?: string) {
  if (!user.id || (user.role !== "admin" && user.role !== "teacher")) return [];
  if (classId !== undefined && !classId) return [];
  const queries = [Query.isNull("deletedAt"), Query.orderAsc("name"), Query.limit(500)];
  if (user.role === "teacher") queries.push(Query.containsAny("teacherIds", [user.id]));
  if (classId !== undefined) queries.push(Query.equal("$id", classId));
  const rows = await withRetry(() =>
    tablesDb().listRows({
      databaseId: DATABASE_ID,
      tableId: TABLES.classes,
      queries,
    }),
  );
  return (rows.rows as unknown as Row[])
    .map(toClass)
    .filter((room) => (classId === undefined || room.id === classId) && canAccessClass(user, room))
    .map((room) => user.role === "admin" ? room : { ...room, teacherIds: [user.id] });
}

export async function listInvites() {
  const rows = await withRetry(() =>
    tablesDb().listRows({
      databaseId: DATABASE_ID,
      tableId: TABLES.invites,
      queries: [Query.orderDesc("createdAt"), Query.limit(500)],
    }),
  );
  return (rows.rows as unknown as Row[]).map(toInvite);
}

// Every snapshot read, including lookup for restore, needs an explicit scope.
// 100 Appwrite row IDs (<=36 chars each) fit the 4096-character query limit.
async function snapshotRows(classIds: readonly string[], queries: string[]) {
  const result: Row[] = [];
  for (let i = 0; i < classIds.length; i += 100) {
    const ids = classIds.slice(i, i + 100);
    const rows = await withRetry(() =>
      tablesDb().listRows({
        databaseId: DATABASE_ID,
        tableId: TABLES.snapshots,
        queries: [Query.equal("classId", ids), ...queries],
      }),
    );
    for (const row of rows.rows as unknown as Row[]) {
      if (typeof row.classId === "string" && ids.includes(row.classId)) result.push(row);
    }
  }
  return result;
}

/** Callers must derive these IDs from authorized classes, never raw request data. */
export async function listSnapshotsForClasses(classIds: readonly string[]) {
  const rows = await snapshotRows(classIds, [
    Query.isNull("deletedAt"), Query.orderAsc("uploadedAt"), Query.limit(1000),
  ]);
  return rows.filter((row) => !row.deletedAt).map(toSnapshot)
    .sort((a, b) => a.uploadedAt.localeCompare(b.uploadedAt));
}

export async function getClassData(user: User, classId?: string) {
  const classes = await listClasses(user, classId);
  const snapshots = await listSnapshotsForClasses(classes.map((room) => room.id));
  return { classes, snapshots };
}

export async function canManageSnapshot(user: User, snapshotId: string) {
  const classes = await listClasses(user);
  const rows = await snapshotRows(classes.map((room) => room.id), [
    Query.equal("$id", snapshotId), Query.select(["$id", "classId"]), Query.limit(1),
  ]);
  return rows.some((row) => row.$id === snapshotId);
}

export async function getInviteByToken(token: string): Promise<Invite | null> {
  const rows = await withRetry(() =>
    tablesDb().listRows({
      databaseId: DATABASE_ID,
      tableId: TABLES.invites,
      queries: [Query.equal("token", token), Query.limit(1)],
    }),
  );
  const row = rows.rows[0] as unknown as Row | undefined;
  return row ? toInvite(row) : null;
}

export async function readClass(id: string): Promise<ClassRoom> {
  const row = await tablesDb().getRow({
    databaseId: DATABASE_ID,
    tableId: TABLES.classes,
    rowId: id,
  });
  return toClass(row as unknown as Row);
}

export async function getClass(id: string): Promise<ClassRoom | null> {
  return readClass(id).catch(() => null);
}
