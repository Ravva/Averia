"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type { MarkCounts, Payload } from "@/lib/types";
import { cn, fmtNum, fmtPct } from "@/lib/utils";

const MARKS: (keyof MarkCounts)[] = ["5", "4", "3", "2"];

function MarkCells({ counts, bold = false }: { counts: MarkCounts; bold?: boolean }) {
  const reduceMotion = useReducedMotion();
  return MARKS.map((mk, i) => {
    const count = counts[mk];
    if (count <= 0) return <td key={mk} className="cnt z">{count}</td>;

    return (
      <motion.td
        key={mk}
        className={cn("cnt", `m${mk}`, bold && "has")}
        initial={false}
        whileInView={reduceMotion ? undefined : { scale: [0.45, 1, 0.94, 1] }}
        viewport={{ once: true, amount: 0.35 }}
        transition={{ duration: 0.55, delay: i * 0.08, times: [0, 0.6, 0.8, 1], ease: "easeOut" }}
      >
        {count}
      </motion.td>
    );
  });
}

type Sort = { field: string; dir: 1 | -1 };

function SortTh({
  label,
  field,
  sort,
  onSort,
  className,
}: {
  label: string;
  field: string;
  sort: Sort;
  onSort: (f: string) => void;
  className?: string;
}) {
  const active = sort.field === field;
  const Icon = active ? (sort.dir === 1 ? ArrowUp : ArrowDown) : ArrowUpDown;
  return (
    <th className={className}>
      <button
        onClick={() => onSort(field)}
        className={cn(
          "inline-flex cursor-pointer items-center gap-1 rounded-control transition-colors hover:text-ink",
          active && "text-ink",
        )}
      >
        {label}
        <Icon className="size-3" />
      </button>
    </th>
  );
}

export function SubjectsTable({ payload }: { payload: Payload }) {
  const [sort, setSort] = useState<Sort>({ field: "avg", dir: -1 });
  const onSort = (field: string) =>
    setSort((s) => (s.field === field ? { field, dir: s.dir === 1 ? -1 : 1 } : { field, dir: -1 }));

  const rows = useMemo(() => {
    const val = (s: Payload["subjects"][number]) => {
      switch (sort.field) {
        case "name": return s.name;
        case "quality": return s.quality ?? -1;
        default: return s.avg ?? -1;
      }
    };
    return [...payload.subjects].sort((a, b) => {
      const va = val(a);
      const vb = val(b);
      const cmp = typeof va === "string" ? va.localeCompare(vb as string, "ru") : (va as number) - (vb as number);
      return cmp * sort.dir;
    });
  }, [payload.subjects, sort]);

  return (
    <div className="glass-surface overflow-x-auto p-3 sm:p-5">
      <table className="atlas-table min-w-[44rem]">
        <thead>
          <tr>
            <SortTh label="Предмет" field="name" sort={sort} onSort={onSort} className="w-[34%]" />
            <SortTh label="Средний балл" field="avg" sort={sort} onSort={onSort} className="w-[20%] text-right" />
            {MARKS.map((mk) => (
              <th key={mk} className="cnt w-[7%]">{mk}</th>
            ))}
            <SortTh label="Качество" field="quality" sort={sort} onSort={onSort} className="w-[18%] text-right" />
          </tr>
        </thead>
        <tbody className="text-base">
          {rows.map((s) => (
            <tr key={s.name}>
              <td className="truncate font-medium" title={s.name}>{s.name}</td>
              <td className="av">{fmtNum(s.avg)}</td>
              <MarkCells counts={s.counts} />
              <td className="pc">{fmtPct(s.quality)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function RankingTable({
  payload,
  onSelect,
}: {
  payload: Payload;
  onSelect: (name: string) => void;
}) {
  return (
    <div className="glass-surface overflow-x-auto p-3 sm:p-5">
      <table className="atlas-table min-w-[40rem]">
        <thead>
          <tr>
            <th className="w-[14%]">Место</th>
            <th className="w-[34%]">Обучающийся</th>
            <th className="w-[18%] text-right">Средний</th>
            {MARKS.map((mk) => (
              <th key={mk} className="cnt w-[8.5%]">{mk}</th>
            ))}
          </tr>
        </thead>
        <tbody className="text-base">
          {payload.ranking.map((r) => (
            <tr key={r.name} className="cursor-pointer" onClick={() => onSelect(r.name)}>
              <td className={cn("text-ink2", r.place <= 3 && "font-bold text-ink")}>
                {r.place}
              </td>
              <td className="font-medium">
                <button type="button" className="block w-full cursor-pointer truncate rounded-control text-left hover:underline" title={r.name}>
                  {r.name}
                </button>
              </td>
              <td className="av">{fmtNum(r.avg)}</td>
              <MarkCells counts={r.counts} bold />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
