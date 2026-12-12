"use client";

import { useParams } from "next/navigation";
import { StudentView } from "@/components/dashboard/student-view";
import { useViewer } from "../../parent-provider";

export default function ParentStudent() {
  const { studentKey } = useParams<{ studentKey: string }>();
  const { room, snapshots, selection, select } = useViewer();
  // No class or snapshot IDs in the URL: only use in-memory choices belonging
  // to the current grant. A direct profile URL starts at its latest snapshot.
  const filters = selection?.key === studentKey ? selection.filters : new URLSearchParams();
  return (
    <StudentView
      readOnly
      room={room}
      snapshots={snapshots}
      studentKey={studentKey}
      query={filters}
      onChange={(next) => select({ key: studentKey, filters: next })}
    />
  );
}
