"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { useViewer } from "./parent-provider";

export default function ParentDashboard() {
  const { room, snapshots, selection, select } = useViewer();
  const router = useRouter();
  // Only restore the originating class tab on return. Changing a student’s
  // comparison dates must not move an ordinary ranking visit into dynamics.
  const [origin] = useState(selection);
  const viaDynamics = origin?.filters.get("via") === "dynamics";
  useEffect(() => {
    if (!origin) return;
    const target = viaDynamics ? "comparison" : "ranking";
    const frame = requestAnimationFrame(() => document.getElementById(target)?.scrollIntoView());
    return () => cancelAnimationFrame(frame);
  }, [origin, viaDynamics]);

  return (
    <DashboardView
      readOnly
      room={room}
      snapshots={snapshots}
      initial={viaDynamics ? origin.filters : new URLSearchParams()}
      onStudent={(key, filters) => {
        select({ key, filters });
        router.push(`/parents/student/${key}`);
      }}
    />
  );
}
