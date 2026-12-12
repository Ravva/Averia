"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FileSpreadsheet, Upload } from "lucide-react";
import { toast } from "sonner";
import { classSnapshots, useStore } from "@/lib/store";
import { byDataDate, dashboardHref } from "@/lib/student";
import type { Snapshot } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ParentLinkControl } from "./parent-link-control";
import { DashboardView } from "./dashboard-view";

export function StaffDashboard({ parentLinksEnabled }: { parentLinksEnabled: boolean }) {
  const { state, hydrated, visibleClasses, currentUser, deleteSnapshot, restoreSnapshot } = useStore();
  const router = useRouter();
  const query = useSearchParams();
  const [classId, setClassId] = useState(() =>
    visibleClasses.find((c) => c.id === query.get("class"))?.id ?? "",
  );
  useEffect(() => {
    if (!classId && visibleClasses.length > 0) {
      if (currentUser) {
        const owned = visibleClasses.find((c) => c.teacherIds.includes(currentUser.id));
        if (owned) {
          setClassId(owned.id);
          return;
        }
      }
      if (currentUser?.role === "admin") {
        const withData = visibleClasses.find((c) => classSnapshots(state, c.id).length > 0);
        if (withData) {
          setClassId(withData.id);
          return;
        }
      }
      setClassId(visibleClasses[0].id);
    }
  }, [visibleClasses, classId, currentUser, state]);

  const room = visibleClasses.find((c) => c.id === classId) ?? null;
  const datedSnapshots = useMemo(
    () => (room ? classSnapshots(state, room.id).sort(byDataDate) : []),
    [state, room],
  );
  if (!hydrated) return null;

  if (visibleClasses.length === 0) {
    return (
      <div className="glass-surface flex min-h-[60vh] flex-col items-center justify-center gap-4 p-8 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-band text-ink2">
          <FileSpreadsheet className="size-7" />
        </span>
        <h1 className="font-display text-2xl font-semibold">Пока нет классов</h1>
        <p className="max-w-sm text-sm text-ink2">
          {currentUser?.role === "admin"
            ? "Создайте класс в разделе «Классы», затем загрузите экспорт средних баллов."
            : "Администратор ещё не назначил вам класс. Попросите доступ или дождитесь приглашения."}
        </p>
        {currentUser?.role === "admin" && (
          <Button asChild>
            <Link href="/classes">Создать класс</Link>
          </Button>
        )}
      </div>
    );
  }

  if (!room) return null;
  const canDelete = currentUser?.role === "admin" || room.teacherIds.includes(currentUser?.id ?? "");

  const onDelete = async (s: Snapshot) => {
    try {
      await deleteSnapshot(s.id);
      toast(`Срез ${s.dataDate} удалён`, {
        action: {
          label: "Вернуть",
          onClick: () => restoreSnapshot(s.id),
        },
        duration: 6000,
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Не удалось удалить срез.");
    }
  };

  return (
    <DashboardView
      readOnly={false}
      room={room}
      snapshots={datedSnapshots}
      initial={query}
      onStudent={(key, params) => {
        const back = dashboardHref(room.id, params.get("from") ?? undefined, params.get("to") ?? undefined);
        window.history.replaceState(null, "", back);
        router.push(`/dashboard/student/${encodeURIComponent(room.id)}/${key}?${params}`);
      }}
      onDelete={canDelete ? onDelete : undefined}
      actions={
        <div className="flex flex-wrap items-center gap-3">
          <Select value={classId} onValueChange={setClassId}>
            <SelectTrigger className="w-32" aria-label="Класс">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {visibleClasses.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {parentLinksEnabled && (
            <ParentLinkControl key={room.id} classId={room.id} className="w-full sm:w-auto" />
          )}
          <Button asChild variant="outline">
            <Link href="/upload"><Upload /> Загрузить</Link>
          </Button>
        </div>
      }
      emptyAction={
        <Button asChild>
          <Link href="/upload"><Upload /> Загрузить файл</Link>
        </Button>
      }
    />
  );
}
