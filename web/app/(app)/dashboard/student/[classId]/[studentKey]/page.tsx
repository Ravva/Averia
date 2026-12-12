"use client";

import { useMemo } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { classSnapshots, useStore } from "@/lib/store";
import { byDataDate } from "@/lib/student";
import { StudentView } from "@/components/dashboard/student-view";

export default function StudentPage() {
  const query = useSearchParams();
  const { classId, studentKey } = useParams<{ classId: string; studentKey: string }>();
  const { currentUser, visibleClasses, state } = useStore();
  const room = visibleClasses.find((c) => c.id === classId &&
    (currentUser?.role === "admin" || (currentUser && c.teacherIds.includes(currentUser.id))),
  );
  const snapshots = useMemo(
    () => room ? classSnapshots(state, room.id).sort(byDataDate) : [],
    [state, room],
  );
  return (
    <StudentView
      readOnly={false}
      room={room}
      snapshots={snapshots}
      studentKey={studentKey}
      query={query}
      onChange={(next) => window.history.replaceState(null, "", `?${next}`)}
    />
  );
}
