import { NextResponse } from "next/server";
import { AuthError, requireUser } from "@/lib/server/session";
import { getClassData, listInvites, listUsers } from "@/lib/server/repository";

/**
 * Single read of the whole workspace state. Teachers only see their own classes.
 */
export async function GET() {
  try {
    const user = await requireUser();
    const [{ classes, snapshots }, users, invites] = await Promise.all([
      getClassData(user),
      user.role === "admin" ? listUsers() : [user],
      user.role === "admin" ? listInvites() : [],
    ]);
    return NextResponse.json({ user, classes, users, invites, snapshots });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }
}
