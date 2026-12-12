import type { Snapshot, StudentRow } from "./types";
import { dataDateKey, fmtDelta, fmtNum } from "./utils";

export function formatStudentDelta(value: number | null) {
  if (value === null) return { text: "—", sign: 0 };
  if (Math.abs(value) < 0.005) return { text: fmtNum(0), sign: 0 };
  return { text: fmtDelta(value), sign: Math.sign(value) };
}

export function byDataDate(a: Snapshot, b: Snapshot) {
  return dataDateKey(a.dataDate).localeCompare(dataDateKey(b.dataDate)) ||
    a.uploadedAt.localeCompare(b.uploadedAt) || a.id.localeCompare(b.id);
}

// Snapshot rows have no permanent student ID. Keep the name out of URLs and
// match only within one authorised class; the digest isn't an access check.
export async function studentKey(classId: string, name: string) {
  const bytes = new TextEncoder().encode(JSON.stringify([classId, name]));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, "0")).join("");
}

export async function findStudent(snapshots: Snapshot[], key: string) {
  if (!snapshots.length || !/^[0-9a-f]{64}$/.test(key)) return null;
  const names = new Set(snapshots.flatMap((s) => s.payload.rows.map((r) => r.name)));
  const matches = await Promise.all([...names].map(async (name) =>
    (await studentKey(snapshots[0].classId, name)) === key ? name : null,
  ));
  return matches.find((name) => name !== null) ?? null;
}

export function dashboardHref(classId: string, from?: string, to?: string) {
  const q = new URLSearchParams({ class: classId });
  if (from && to) {
    q.set("from", from);
    q.set("to", to);
  }
  return `/dashboard?${q}#${from && to ? "comparison" : "ranking"}`;
}

export interface StudentPoint {
  snapshot: Snapshot;
  label: string;
  row: StudentRow | null;
  place: number | null;
}

export type AvailablePoint = StudentPoint & { row: StudentRow };

export function studentHistory(snapshots: Snapshot[], name: string): StudentPoint[] {
  const totals = new Map<string, number>();
  const sequence = new Map<string, number>();
  for (const { dataDate } of snapshots) totals.set(dataDate, (totals.get(dataDate) ?? 0) + 1);
  return snapshots.map((snapshot) => {
    const { dataDate, payload } = snapshot;
    const index = (sequence.get(dataDate) ?? 0) + 1;
    sequence.set(dataDate, index);
    const rows = payload.rows.filter((r) => r.name === name);
    const row = rows.length === 1 ? rows[0] : null;
    return {
      snapshot,
      label: totals.get(dataDate) === 1 ? dataDate : `${dataDate} · №${index}`,
      row,
      place: row ? payload.ranking.find((r) => r.name === name)?.place ?? null : null,
    };
  });
}

export interface SubjectMark {
  mark: number | null;
  raw: number | null;
}

function bySubject(point: AvailablePoint) {
  return new Map(point.snapshot.payload.subjectNames.map((subject, i) => [
    subject,
    { mark: point.row.marks[i] ?? null, raw: point.row.raw?.[i] ?? null },
  ]));
}

export function studentSubjects(current: AvailablePoint, previous?: AvailablePoint) {
  const before = previous ? bySubject(previous) : new Map<string, SubjectMark>();
  const after = bySubject(current);
  return [...new Set([...after.keys(), ...before.keys()])].map((name) => {
    const was = before.get(name);
    const now = after.get(name);
    const delta = was?.raw != null && now?.raw != null ? now.raw - was.raw : null;
    return { name, was, now, delta };
  });
}
