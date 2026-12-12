"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import type { AvailablePoint, StudentPoint } from "@/lib/student";
import { cn, fmtDelta, fmtNum, fmtPct } from "@/lib/utils";
import styles from "./student-charts.module.css";

const GRADES = ["5", "4", "3", "2"] as const;
const BARS = { "5": "bg-m5", "4": "bg-m4", "3": "bg-m3", "2": "bg-m2" };

function GradeBadge({ grade }: { grade: typeof GRADES[number] }) {
  return (
    <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-md font-bold",
      BARS[grade], grade === "2" ? "text-pillink2" : "text-pillink")}>
      <span className="sr-only">Оценка </span>{grade}
    </span>
  );
}

function DistributionComparison({ previous, current }: {
  previous: AvailablePoint;
  current: AvailablePoint;
}) {
  const reduced = useReducedMotion();
  const columns = [previous, current];
  const peak = Math.max(1, ...columns.flatMap(({ row }) => GRADES.map((grade) => row.counts[grade])));

  return (
    <section className="@container glass-surface min-w-0 px-2 py-4 min-[22rem]:px-4 sm:p-6">
      <h2 className="text-xl font-bold tracking-tight">Распределение оценок</h2>
      <p className="mt-1 text-sm text-ink2">Число предметов с каждой оценкой</p>
      <p className="mt-1 text-sm text-ink2 @min-[23rem]:hidden">{previous.label} → {current.label}</p>
      <table className="mt-4 w-full table-fixed text-center">
        <caption className="sr-only">Число оценённых предметов по оценкам</caption>
        <thead className="border-b border-rule text-sm tracking-tight text-ink2">
          <tr>
            <th scope="col" className="w-16 pb-2 text-left">Оценка</th>
            {columns.map(({ label, snapshot }, i) => (
              <th scope="col" key={snapshot.id} className="pb-2">
                {i === 0 ? "Было" : "Стало"}
                <span className="hidden text-xs font-normal @min-[23rem]:block">{label}</span>
              </th>
            ))}
            <th scope="col" className="w-24 pb-2">Изменение</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-rule2">
          {GRADES.map((grade, index) => {
            const delta = current.row.counts[grade] - previous.row.counts[grade];
            return (
              <tr key={grade}>
                <th scope="row" className="py-2"><GradeBadge grade={grade} /></th>
                {columns.map(({ snapshot, row }) => (
                  <td key={snapshot.id} className="px-1 font-semibold @min-[23rem]:px-2">
                    {row.counts[grade]}
                    <span aria-hidden="true" className="mt-1 block h-2 rounded-full bg-band">
                      <motion.span
                        className={cn("block h-full origin-left rounded-full", BARS[grade])}
                        style={{ width: `${100 * row.counts[grade] / peak}%` }}
                        initial={reduced ? false : { scaleX: 0 }}
                        whileInView={{ scaleX: 1 }}
                        viewport={{ once: true }}
                        transition={{ duration: reduced ? 0 : 0.45, delay: reduced ? 0 : index * 0.04, ease: "easeOut" }}
                      />
                    </span>
                  </td>
                ))}
                <td>
                  <span className={cn("inline-block min-w-10 rounded-md px-2 py-0.5 font-semibold",
                    delta ? "bg-band text-ink" : "text-ink2")}>
                    {fmtDelta(delta, 0)}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot className="border-t border-rule font-bold">
          <tr>
            <th scope="row" className="pt-3 text-left text-sm">Всего</th>
            <td className="pt-3">{previous.row.total}</td>
            <td className="pt-3">{current.row.total}</td>
            <td className="pt-3">{fmtDelta(current.row.total - previous.row.total, 0)}</td>
          </tr>
        </tfoot>
      </table>
    </section>
  );
}

export function StudentDistribution({ current, previous }: {
  current: AvailablePoint;
  previous?: AvailablePoint;
}) {
  const reduced = useReducedMotion();
  if (previous) return <DistributionComparison previous={previous} current={current} />;

  return (
    <section className="glass-surface min-w-0 p-5 sm:p-7">
      <h2 className="text-xl font-bold tracking-tight">Распределение оценок</h2>
      <p className="mt-1 text-sm text-ink2">
        Число предметов и доля среди оценённых
      </p>
      <div className="mt-6 grid gap-5">
        {GRADES.map((grade, index) => {
          const count = current.row.counts[grade];
          const share = current.row.total ? count / current.row.total : null;
          const total = Math.max(current.row.total, 1);
          return (
            <div key={grade} className="flex items-center gap-3">
              <GradeBadge grade={grade} />
              <div aria-hidden="true" className="grid min-w-0 flex-1 gap-1">
                <span className="h-2.5 rounded-full bg-band">
                  <motion.span
                    className={cn("block h-full origin-left rounded-full", BARS[grade])}
                    style={{ width: `${100 * count / total}%` }}
                    initial={reduced ? false : { scaleX: 0 }}
                    whileInView={{ scaleX: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: reduced ? 0 : 0.6, delay: reduced ? 0 : index * 0.06, ease: "easeOut" }}
                  />
                </span>
              </div>
              <span className="flex min-w-20 items-center justify-end gap-2">
                <strong>{count}</strong>
                <span className="w-16 text-right text-sm text-ink2">{fmtPct(share)}</span>
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function StudentHistory({ points, current }: {
  points: StudentPoint[];
  current: AvailablePoint;
}) {
  const reduced = useReducedMotion();
  const viewport = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [highlighted, setHighlighted] = useState<number | null>(null);
  const averages = points.map((p) => p.row?.avg).filter((v): v is number => v != null && Number.isFinite(v));
  const hasData = averages.length > 0;
  const spacing = points.some((point) => point.label.includes("№")) ? 104 : 74;
  const minWidth = Math.max(196, points.length * spacing);
  const w = Math.max(width, minWidth);
  const x = (index: number) => points.length === 1 ? w / 2 : spacing / 2 + (w - spacing) * index / (points.length - 1);
  const selectedX = x(points.indexOf(current));

  useLayoutEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasData]);
  useLayoutEffect(() => {
    if (viewport.current) viewport.current.scrollLeft = selectedX - width / 2;
  }, [selectedX, width, hasData]);

  if (!hasData) {
    return (
      <section className="glass-surface min-w-0 p-5 sm:p-7">
        <h2 className="text-xl font-bold tracking-tight">История среднего балла</h2>
        <p className="mt-4 text-ink2">За выбранный период нет данных о среднем балле.</p>
      </section>
    );
  }

  // Keep a full grade even for a flat line at an integer, including 5.00.
  const low = Math.min(4, Math.floor(Math.min(...averages)));
  const high = Math.max(low + 1, Math.ceil(Math.max(...averages)));
  const steps = (high - low) * 10;
  const ticks = Array.from({ length: steps + 1 }, (_, i) => (high * 10 - i) / 10);
  const plotHeight = Math.max(200, steps * 8);
  const top = 36;
  const bottom = top + plotHeight;
  const height = bottom + 36;
  const y = (value: number) => top + (high - value) * plotHeight / (high - low);
  const highlightedAvg = highlighted === null ? null : points[highlighted]?.row?.avg;

  function focusPoint(index: number) {
    const el = viewport.current;
    const cx = x(index);
    if (el && (cx - spacing / 2 < el.scrollLeft || cx + spacing / 2 > el.scrollLeft + el.clientWidth)) {
      el.scrollLeft = cx - el.clientWidth / 2;
    }
    setHighlighted(index);
  }

  // A missing pupil or a blank average interrupts the line, not a dip to zero.
  const path = points.map((point, i) => {
    if (point.row?.avg == null) return "";
    const command = points[i - 1]?.row?.avg == null ? "M" : "L";
    return `${command}${x(i)} ${y(point.row.avg)}`;
  }).join(" ");

  return (
    <section className="glass-surface min-w-0 p-5 sm:p-7">
      <h2 className="text-xl font-bold tracking-tight">История среднего балла</h2>
      <p className="mt-1 text-sm text-ink2">{points[0].label} → {points[points.length - 1].label}</p>
      <div className="mt-4 flex min-w-0">
        <svg data-axis="average" className="shrink-0" width={40} height={height} aria-hidden="true">
          {ticks.map((grade, i) => i % 5 === 0 && (
            <text key={grade} className="chart-axis-text" x={32} y={y(grade) + 4} textAnchor="end">
              {fmtNum(grade, Number.isInteger(grade) ? 0 : 1)}
            </text>
          ))}
        </svg>
        {/* Reserve a native scrollbar inside the padding. Only the data, not a
            delayed measurement of the container, may force horizontal scrolling. */}
        <div ref={viewport} className="-mb-5 min-w-0 flex-1 overflow-x-auto" style={{ minHeight: `calc(${height}px + 1.25rem)` }}>
          <svg width="100%" style={{ minWidth }} height={height} viewBox={`0 0 ${w} ${height}`}
            preserveAspectRatio="none" role="group" aria-label="Средний балл по срезам">
            <g className={styles.grid} aria-hidden="true">
              {ticks.map((grade) => (
                <line key={grade} className="chart-grid" data-direction="horizontal"
                  x1={0} x2={w} y1={y(grade)} y2={y(grade)} />
              ))}
              {points.map(({ snapshot }, i) => (
                <line key={snapshot.id} className="chart-grid" data-direction="vertical"
                  x1={x(i)} x2={x(i)} y1={top} y2={bottom} />
              ))}
            </g>
            {highlighted !== null && highlightedAvg != null && (
              <g aria-hidden="true" stroke="var(--ink-2)" strokeDasharray="3 4" opacity={0.65}>
                <line x1={0} x2={x(highlighted)} y1={y(highlightedAvg)} y2={y(highlightedAvg)} />
                <line x1={x(highlighted)} x2={x(highlighted)} y1={y(highlightedAvg)} y2={bottom} />
              </g>
            )}
            {path.trim() && (
              <motion.path d={path} fill="none" stroke="var(--m5)" strokeWidth={3} strokeLinecap="round"
                initial={reduced ? false : { pathLength: 0 }}
                whileInView={{ pathLength: 1 }}
                viewport={{ once: true }}
                transition={{ duration: reduced ? 0 : 0.75, ease: [0.16, 1, 0.3, 1] }} />
            )}
            {points.map(({ row, snapshot, label }, i) => {
              const active = snapshot.id === current.snapshot.id;
              const inspecting = highlighted === i;
              const avg = row?.avg;
              return (
                <g key={snapshot.id} className={styles.point} data-highlighted={inspecting || undefined}>
                  {avg != null ? (
                    <>
                      {(active || inspecting) && <circle cx={x(i)} cy={y(avg)} r={12} fill="var(--m5)" opacity={0.18} />}
                      <circle data-point-dot cx={x(i)} cy={y(avg)} r={active ? 5 : 4}
                        fill="var(--paper-2)" stroke="var(--m5)" strokeWidth={3} />
                      <text className="chart-bar-value" data-point-value x={x(i)} y={y(avg) - 13} textAnchor="middle">
                        {fmtNum(avg)}
                      </text>
                      <circle data-point-hit cx={x(i)} cy={y(avg)} r={22} fill="transparent" tabIndex={0}
                        role="graphics-symbol" aria-label={`${label}: ${fmtNum(avg)}`}
                        onPointerEnter={(e) => { if (e.pointerType !== "touch") setHighlighted(i); }}
                        onPointerLeave={(e) => { if (e.pointerType !== "touch") setHighlighted(null); }}
                        onFocus={() => focusPoint(i)}
                        onBlur={() => setHighlighted(null)}
                        onClick={(e) => { e.currentTarget.focus(); focusPoint(i); }}
                        onKeyDown={(e) => { if (e.key === "Escape") setHighlighted(null); }}
                      />
                    </>
                  ) : <text className="chart-axis-text" x={x(i)} y={y((high + low) / 2)} textAnchor="middle">—</text>}
                  <text className={cn("chart-axis-text", (active || inspecting) && "font-bold")} x={x(i)} y={height - 8} textAnchor="middle">
                    {label.slice(0, 5)}{label.slice(10)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
        <ol className="sr-only">
          {points.map(({ row, snapshot, label }) => (
            <li key={snapshot.id}>{label}: {row?.avg == null ? "нет данных" : fmtNum(row.avg)}</li>
          ))}
        </ol>
      </div>
    </section>
  );
}
