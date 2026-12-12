"use client";

import Link from "next/link";
import { ArrowLeft, GraduationCap } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { dashboardHref, formatStudentDelta, type AvailablePoint, type StudentPoint } from "@/lib/student";
import type { ClassRoom } from "@/lib/types";
import { fmtNum } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StudentDistribution, StudentHistory } from "./student-charts";
import { StudentSubjects } from "./student-subjects";

function SnapshotSelect({ label, points, point, onChange }: {
  label: string;
  points: AvailablePoint[];
  point: AvailablePoint;
  onChange: (id: string) => void;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <span className="text-sm font-medium text-ink2">{label}</span>
      <Select value={point.snapshot.id} onValueChange={onChange}>
        <SelectTrigger aria-label={label} className="w-44 max-w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {points.map(({ snapshot, label }) => (
            <SelectItem key={snapshot.id} value={snapshot.id}>{label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function StudentSummary({ name, room, current, previous }: {
  name: string;
  room: ClassRoom;
  current: AvailablePoint;
  previous?: AvailablePoint;
}) {
  const { row, place, snapshot } = current;
  const delta = previous && row.avg !== null && previous.row.avg !== null
    ? row.avg - previous.row.avg : null;
  const metrics = [
    {
      title: "Средний балл",
      value: fmtNum(row.avg),
      note: previous
        ? (delta === null ? "Нет сравнения" : `${fmtNum(previous.row.avg)} → ${fmtNum(row.avg)} (${formatStudentDelta(delta).text})`)
        : `По классу: ${fmtNum(snapshot.payload.kpis.avg)}`,
    },
    {
      title: "Место в классе",
      value: place ?? "—",
      note: previous ? `Было: ${previous.place ?? "—"}` : `В рейтинге: ${snapshot.payload.ranking.length}`,
    },
    {
      title: "С оценкой",
      value: row.total,
      note: previous ? `Было: ${previous.row.total}` : `Предметов: ${snapshot.payload.subjectNames.length}`,
    },
  ];

  return (
    <header className="scene-panel grid min-w-0 items-center gap-6 p-5 sm:p-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
      <div className="relative min-w-0">
        <p className="flex flex-wrap items-center gap-2 text-sm text-[#c9dcf6]">
          <GraduationCap className="size-5" />
          <span>Класс {room.name}</span>
          <span>·</span>
          <span>{previous ? `${previous.label} → ${current.label}` : current.label}</span>
        </p>
        <h1 className="mt-4 text-[clamp(1.75rem,3vw,3rem)] leading-[1.12] font-bold tracking-tight wrap-anywhere">
          {name}
        </h1>
        <p className="mt-3 text-sm text-[#c9dcf6]">
          {previous && previous.row.category !== row.category ? `${previous.row.category} → ` : ""}
          {row.category}
        </p>
      </div>
      <dl className="relative grid min-w-0 grid-cols-2 gap-4 border-t border-white/20 pt-5 sm:grid-cols-3">
        {metrics.map((item, index) => (
          <div key={item.title} className={index === 0 ? "col-span-2 sm:col-span-1" : undefined}>
            <dt className="text-sm text-[#c9dcf6]">{item.title}</dt>
            <dd className="mt-2 text-[clamp(2rem,4vw,3.75rem)] leading-none font-semibold tracking-tight">{item.value}</dd>
            <dd className="mt-2 text-sm text-[#c9dcf6]">{item.note}</dd>
          </div>
        ))}
      </dl>
    </header>
  );
}

export type StudentViewOptions = {
  readOnly: boolean;
  query: Pick<URLSearchParams, "get" | "toString">;
  onChange: (selection: URLSearchParams) => void;
};

export function StudentProfile({ room, name, points, readOnly, query, onChange }: StudentViewOptions & {
  room: ClassRoom;
  name: string;
  points: StudentPoint[];
}) {
  const reduceMotion = useReducedMotion();
  const available = points.filter((p): p is AvailablePoint => p.row !== null);
  const last = available.length - 1;
  const find = (key: string) => available.findIndex((p) => p.snapshot.id === query.get(key));
  const selected = available[find("at")] ?? available[last];
  const comparing = last > 0 && query.get("view") === "dynamics";
  const from = find("from");
  const to = find("to");
  const ordered = from >= 0 && to >= 0 && from !== to;
  const end = ordered ? Math.max(from, to) : Math.max(1, available.indexOf(selected));
  const start = ordered ? Math.min(from, to) : end - 1;
  const previous = comparing ? available[start] : undefined;
  const current = comparing ? available[end] : selected;
  const history = previous ? points.slice(points.indexOf(previous), points.indexOf(current) + 1) : points;
  const viaDynamics = query.get("via") === "dynamics" && last > 0;
  const back = readOnly ? "/parents" : viaDynamics
    ? dashboardHref(room.id, available[start].snapshot.id, available[end].snapshot.id)
    : dashboardHref(room.id);

  function update(changes: Record<string, string>) {
    const next = new URLSearchParams(query.toString());
    for (const [key, value] of Object.entries(changes)) next.set(key, value);
    onChange(next);
  }

  const report = (
    <motion.div
      key={`${previous?.snapshot.id ?? ""}:${current.snapshot.id}`}
      initial={reduceMotion ? false : { opacity: 0.75, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.32, ease: [0.16, 1, 0.3, 1] }}
      className="min-w-0 space-y-4"
    >
      <StudentSummary name={name} room={room} current={current} previous={previous} />
      <div className={last > 0 ? "grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" : undefined}>
        {last > 0 && <StudentHistory points={history} current={current} />}
        <StudentDistribution current={current} previous={previous} />
      </div>
      <StudentSubjects current={current} previous={previous} />
    </motion.div>
  );

  return (
    <div className="min-w-0">
      <Link href={back} replace prefetch={readOnly ? false : undefined} className="mb-5 inline-flex items-center gap-2 font-semibold text-ink2 hover:text-ink">
        <ArrowLeft className="size-4" /> {viaDynamics ? "Назад к динамике" : "Назад к рейтингу"}
      </Link>
      {last === 0 ? report : (
        <Tabs
          value={comparing ? "dynamics" : "snapshot"}
          onValueChange={(view) => update({ view, from: available[start].snapshot.id, to: available[end].snapshot.id })}
        >
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <TabsList aria-label="Режим отчёта">
              <TabsTrigger value="snapshot">Срез</TabsTrigger>
              <TabsTrigger value="dynamics">Динамика</TabsTrigger>
            </TabsList>
            {previous ? (
              <div className="flex min-w-0 flex-wrap items-center gap-3">
                <SnapshotSelect label="От" points={available.slice(0, end)} point={previous}
                  onChange={(from) => update({ from, to: current.snapshot.id })} />
                <SnapshotSelect label="До" points={available.slice(start + 1)} point={current}
                  onChange={(to) => update({ to, from: previous.snapshot.id })} />
              </div>
            ) : (
              <SnapshotSelect label="Срез" points={available} point={selected}
                onChange={(at) => update({ at })} />
            )}
          </div>
          <TabsContent value="snapshot">{!comparing && report}</TabsContent>
          <TabsContent value="dynamics">{comparing && report}</TabsContent>
        </Tabs>
      )}
    </div>
  );
}
