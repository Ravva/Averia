"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { findStudent, studentHistory } from "@/lib/student";
import type { ClassRoom, Snapshot } from "@/lib/types";
import { Skeleton } from "@/components/ui/skeleton";
import { StudentProfile, type StudentViewOptions } from "./student-profile";

export function StudentView({ room, snapshots, studentKey, ...options }: StudentViewOptions & {
  room?: ClassRoom;
  snapshots: Snapshot[];
  studentKey: string;
}) {
  const [match, setMatch] = useState<{ snapshots: Snapshot[]; key: string; name: string | null }>();

  useEffect(() => {
    let active = true;
    findStudent(snapshots, studentKey)
      .catch(() => null)
      .then((name) => {
        if (active) setMatch({ snapshots, key: studentKey, name });
      });
    return () => { active = false; };
  }, [snapshots, studentKey]);

  if (match?.key !== studentKey || match.snapshots !== snapshots) {
    return <Skeleton className="h-64 w-full" aria-label="Загрузка данных ученика" />;
  }

  const points = match.name ? studentHistory(snapshots, match.name) : [];
  if (!room || !match.name || !points.some((p) => p.row)) {
    return (
      <div className="glass-surface space-y-4 p-8">
        <h1 className="text-2xl font-bold">Страница ученика недоступна</h1>
        <p className="text-ink2">Нет доступа или не удалось однозначно определить ученика по доступным срезам.</p>
        <Link href={options.readOnly ? "/parents" : "/dashboard"} prefetch={options.readOnly ? false : undefined} className="inline-flex items-center gap-2 font-semibold text-brand">
          <ArrowLeft className="size-4" /> Вернуться к дашборду
        </Link>
      </div>
    );
  }

  return <StudentProfile room={room} name={match.name} points={points} {...options} />;
}
