import { currentViewer, parentApi, privateJson } from "@/lib/server/parent-access";
import { parentStore } from "@/lib/server/parent-repository";
import type { ClassRoom, Snapshot } from "@/lib/types";

export const GET = parentApi(async (request) => {
  // Neither route parameters nor the staff session can supply the scope of this read.
  const { room: scope } = await currentViewer(request);
  const rows = await parentStore.snapshots(scope.id);
  // Do not release a long-running read if the link was rotated/revoked during the query.
  const { room, expiresAt } = await currentViewer(request);
  const visibleRoom: ClassRoom = {
    id: room.id, name: room.name, grade: room.grade, letter: room.letter,
    createdAt: room.createdAt, teacherIds: [],
  };
  const snapshots: Snapshot[] = rows
    .filter(row => row.classId === room.id && !row.deletedAt)
    .map(({ id, classId, dataDate, periodStart, uploadedAt, payload }) => ({
      id, classId, dataDate, periodStart, uploadedAt, payload,
      fileName: "", uploadedBy: "",
    }));
  return privateJson({ room: visibleRoom, snapshots, expiresAt });
});
