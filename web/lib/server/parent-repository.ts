import "server-only";
import { AppwriteException } from "node-appwrite";
import { DATABASE_ID, tablesDb } from "./appwrite";
import { listClasses, listSnapshotsForClasses, readClass } from "./repository";
import { getSessionUser } from "./session";
import type { User } from "@/lib/types";

export interface ParentGrant {
  digest: string;
  issuedAt: string;
  expiresAt: string;
}

const row = (classId: string) => ({
  databaseId: DATABASE_ID, tableId: "parent_grants", rowId: classId,
});

function missingRow(error: unknown) {
  // A missing table/column or a transport error is not an empty grant.
  return error instanceof AppwriteException && error.code === 404 &&
    (error.type === "row_not_found" || error.type === "document_not_found");
}

export const parentStore = {
  staff: getSessionUser,
  staffRoom: async (user: User, classId: string) => (await listClasses(user, classId))[0] ?? null,
  async room(classId: string) {
    try {
      return await readClass(classId);
    } catch (error) {
      if (missingRow(error)) return null;
      throw error;
    }
  },
  snapshots: (classId: string) => listSnapshotsForClasses([classId]),

  async grant(classId: string): Promise<ParentGrant | null> {
    try {
      const current = await tablesDb().getRow(row(classId));
      const { digest, issuedAt, expiresAt } = current;
      if (current.$id !== classId || typeof digest !== "string" ||
          typeof issuedAt !== "string" || typeof expiresAt !== "string") {
        throw new Error("Invalid parent grant.");
      }
      return { digest, issuedAt, expiresAt };
    } catch (error) {
      if (missingRow(error)) return null;
      throw error;
    }
  },

  async replace(classId: string, grant: ParentGrant) {
    // Exactly one row per class. Never retry a write over a subsequent rotation.
    await tablesDb().upsertRow({ ...row(classId), data: { ...grant }, permissions: [] });
  },

  async revoke(classId: string) {
    try {
      await tablesDb().deleteRow(row(classId));
    } catch (error) {
      if (!missingRow(error)) throw error;
    }
  },
};
