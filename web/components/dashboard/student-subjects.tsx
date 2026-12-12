"use client";

import { motion, useReducedMotion } from "motion/react";
import { formatStudentDelta, studentSubjects, type AvailablePoint, type SubjectMark } from "@/lib/student";
import { cn, fmtNum, markTone } from "@/lib/utils";

const colors = {
  m5: "bg-m5 text-pillink", m4: "bg-m4 text-pillink",
  m3: "bg-m3 text-pillink", m2: "bg-m2 text-pillink2",
};

function Grade({ value }: { value?: number | null }) {
  const reduced = useReducedMotion();
  if (value == null) return <span className="text-sm text-ink2">Нет оценки</span>;
  return (
    <motion.span
      className={cn("inline-flex size-8 items-center justify-center rounded-md font-semibold", colors[markTone(value)])}
      initial={false}
      whileInView={reduced ? undefined : { scale: [0.55, 1, 0.95, 1] }}
      viewport={{ once: true, amount: 0.35 }}
      transition={{ duration: 0.45, times: [0, 0.6, 0.8, 1], ease: "easeOut" }}
    >
      {value}
    </motion.span>
  );
}

function DeltaCell({ value }: { value: number | null }) {
  const { text, sign } = formatStudentDelta(value);
  return (
    <td className={cn("px-3 py-2.5 font-semibold", sign > 0 && "text-m5", sign < 0 && "text-m2")}>
      {text}
    </td>
  );
}

function ComparisonCell({ result }: { result?: SubjectMark }) {
  return (
    <td className="px-3 py-2.5 text-right">
      {result ? (
        <span className="inline-flex items-center gap-3">
          <span>{fmtNum(result.raw)}</span>
          <Grade value={result.mark} />
        </span>
      ) : <span className="text-sm text-ink2">Нет предмета</span>}
    </td>
  );
}

export function StudentSubjects({ current, previous }: {
  current: AvailablePoint;
  previous?: AvailablePoint;
}) {
  const subjects = studentSubjects(current, previous);
  const groups = previous ? [
    { title: "Оценки в обоих срезах", rows: subjects.filter((s) => s.was?.mark != null && s.now?.mark != null) },
    { title: "Появились оценки", rows: subjects.filter((s) => s.was?.mark == null && s.now?.mark != null) },
    { title: "Оценки больше нет", rows: subjects.filter((s) => s.was?.mark != null && s.now?.mark == null) },
    { title: "Нет оценок в обоих срезах", rows: subjects.filter((s) => s.was?.mark == null && s.now?.mark == null) },
  ] : [{ title: "", rows: subjects }];

  return (
    <section className="glass-surface min-w-0 p-4 sm:p-7">
      <h2 className="text-xl font-bold tracking-tight">
        {previous ? "Изменения по предметам" : "Оценки по предметам"}
      </h2>
      <p className="mt-1 text-sm text-ink2">
        {previous
          ? "В каждом срезе показаны средний балл и округлённая оценка. Изменение рассчитано по среднему баллу."
          : "Средний балл из журнала и оценка по правилам округления для класса."}
      </p>
      <div className="mt-5 overflow-x-auto">
        <table className={cn("w-full border-collapse text-right", previous ? "min-w-[43rem]" : "min-w-[29rem]")}>
          <caption className="sr-only">
            {previous ? `Оценки с ${previous.label} по ${current.label}` : `Оценки на ${current.label}`}
          </caption>
          <thead className="border-b border-rule text-sm text-ink2">
            <tr>
              <th scope="col" className="px-3 py-3 text-left">Предмет</th>
              {previous ? (
                <>
                  <th scope="col" className="px-3 py-3">Было · {previous.label}</th>
                  <th scope="col" className="px-3 py-3">Стало · {current.label}</th>
                  <th scope="col" className="px-3 py-3">Изменение</th>
                </>
              ) : (
                <>
                  <th scope="col" className="px-3 py-3">Средний балл</th>
                  <th scope="col" className="px-3 py-3">Оценка</th>
                </>
              )}
            </tr>
          </thead>
          {groups.map(({ title, rows }) => rows.length > 0 && (
            <tbody key={title} className="divide-y divide-rule2">
              {title && (
                <tr>
                  <th scope="rowgroup" colSpan={4} className="bg-band px-3 py-2.5 text-left text-sm font-semibold">
                    {title} · {rows.length}
                  </th>
                </tr>
              )}
              {rows.map(({ name, was, now, delta }) => (
                <tr key={name} className="hover:bg-band">
                  <th scope="row" className="max-w-[26rem] px-3 py-2.5 text-left font-medium wrap-anywhere">{name}</th>
                  {previous ? (
                    <>
                      <ComparisonCell result={was} />
                      <ComparisonCell result={now} />
                      <DeltaCell value={delta} />
                    </>
                  ) : (
                    <>
                      <td className="px-3 py-2.5">{fmtNum(now?.raw)}</td>
                      <td className="px-3 py-2.5"><Grade value={now?.mark} /></td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </section>
  );
}
