import type { ClassRoom, Snapshot } from "@/lib/types";
import { byDataDate } from "@/lib/student";

export type Grant = { classId: string; expiresAt: string };
export type ParentData = { room: ClassRoom; snapshots: Snapshot[]; expiresAt: string };

export const RECHECK_MS = 60 * 60 * 1000;
export const RETRY_MS = [2_000, 5_000, 15_000, 30_000, 60_000] as const;

// Only a confirmed denial ends an established visit. A broken response never
// grants access, but must not be reported as a revoked link either.
export class AccessDenied extends Error {
  constructor(readonly status?: number) { super(); }
}

export async function readReply(pending: Promise<Response | null | "invalid">): Promise<unknown> {
  const response = await pending;
  if (response === "invalid") throw new AccessDenied();
  if (response && [401, 403, 404].includes(response.status)) throw new AccessDenied(response.status);
  if (response?.status !== 200) throw new Error("Session check unavailable");
  return response.json();
}

export function checkedGrant(value: unknown, expected?: Grant): Grant {
  const grant = value as Partial<Grant> | null;
  if (!grant || typeof grant.classId !== "string" || !grant.classId ||
      typeof grant.expiresAt !== "string" || !Number.isFinite(Date.parse(grant.expiresAt))) {
    throw new Error("Invalid session response");
  }
  if (Date.parse(grant.expiresAt) <= Date.now() ||
      (expected && (grant.classId !== expected.classId || grant.expiresAt !== expected.expiresAt))) {
    throw new AccessDenied();
  }
  return { classId: grant.classId, expiresAt: grant.expiresAt };
}

export function checkedData(value: unknown, grant: Grant): ParentData {
  const state = value as Partial<ParentData> | null;
  checkedGrant({ classId: state?.room?.id, expiresAt: state?.expiresAt }, grant);
  if (!state?.room || !Array.isArray(state.snapshots)) throw new Error("Invalid class response");
  if (state.room.deletedAt || state.snapshots.some(s => s?.classId !== grant.classId || s.deletedAt)) {
    throw new AccessDenied();
  }
  return { room: state.room, snapshots: [...state.snapshots].sort(byDataDate), expiresAt: grant.expiresAt };
}
