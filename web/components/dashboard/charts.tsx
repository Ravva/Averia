"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import type { Payload, Snapshot } from "@/lib/types";
import { fmtNum, plural } from "@/lib/utils";

const TONE_VAR: Record<string, string> = {
  m5: "var(--m5)",
  m4: "var(--m4)",
  m3: "var(--m3)",
  m2: "var(--m2)",
};

/* The bar shows an average, not a single mark, so the colour follows the
   level of the average: 4,50 and above is the "five" zone, below 3,50 is
   the failing one. */
function avgTone(avg: number): string {
  if (avg >= 4.5) return TONE_VAR.m5;
  if (avg >= 4.0) return TONE_VAR.m4;
  if (avg >= 3.5) return TONE_VAR.m3;
  return TONE_VAR.m2;
}

function trunc(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

// Keep one SVG unit per CSS pixel, including in narrow dashboard columns.
function usePlotWidth(minWidth: number) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(minWidth);

  /* Measure only for SVG coordinates. CSS sizes the plot in the same frame
     as its container, without waiting for a ResizeObserver callback. */
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { wrapRef, width: Math.max(minWidth, width) };
}

export function SubjectsBarChart({ payload }: { payload: Payload }) {
  const reduceMotion = useReducedMotion();
  const [active, setActive] = useState<number | null>(null);
  const { wrapRef, width: W } = usePlotWidth(720);

  const subjects = [...payload.subjects]
    .filter((s) => s.avg !== null)
    .sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0));
  if (subjects.length === 0) return null;

  const minAvg = Math.min(...subjects.map((s) => s.avg ?? 5));
  const maxAvg = Math.max(...subjects.map((s) => s.avg ?? 5));
  const lo = Math.min(3.5, Math.floor(minAvg * 2) / 2);
  const hi = Math.max(5, maxAvg);
  const ticks: number[] = [];
  for (let t = lo; t <= hi + 1e-9; t += 0.5) ticks.push(Number(t.toFixed(1)));

  const labelRight = 330;
  const plotLeft = 346;
  const plotRight = W - 92;
  const plotW = plotRight - plotLeft;
  const top = 14;
  const rowH = 30;
  const barH = 10;
  const plotBottom = top + subjects.length * rowH;
  const height = plotBottom + 26;
  const x = (v: number) => plotLeft + ((Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * plotW;
  const valueRight = W - 14;

  return (
    // Reserve room for a native scrollbar within the card's bottom padding.
    <div ref={wrapRef} className="-mb-5 overflow-x-auto" style={{ minHeight: `calc(${height}px + 1.25rem)` }}>
    <svg
      viewBox={`0 0 ${W} ${height}`}
      width="100%"
      preserveAspectRatio="none"
      height={height}
      role="img"
      aria-label="Средний балл по предметам"
      className="block min-w-[720px]"
    >
      {ticks.map((t) => (
        <g key={t}>
          <line className="chart-grid" x1={x(t)} y1={top} x2={x(t)} y2={plotBottom} />
          <text className="chart-axis-text" x={x(t)} y={height - 7} textAnchor="middle">
            {t.toLocaleString("ru-RU", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
          </text>
        </g>
      ))}

      {subjects.map((s, i) => {
        const avg = s.avg ?? 0;
        const y = top + i * rowH;
        const w = Math.max(0, x(avg) - plotLeft);
        const tone = avgTone(avg);
        return (
          <g key={s.name} onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)}>
            {active === i && <rect x={0} y={y} width={W} height={rowH} rx={6} fill="var(--band)" />}
            <text className="chart-bar-label" x={labelRight} y={y + 19} textAnchor="end" fill={active === i ? "var(--ink)" : undefined}>
              {trunc(s.name, 32)}
              <title>{s.name}</title>
            </text>
            <motion.rect x={plotLeft} y={y + 9} width={w} height={barH} rx={3} fill={tone}
              initial={reduceMotion ? false : { scaleX: 0, opacity: 0.6 }}
              whileInView={{ scaleX: 1, opacity: 1 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: reduceMotion ? 0 : 0.85, delay: reduceMotion ? 0 : Math.min(i * 0.035, 0.5), ease: [0.16, 1, 0.3, 1] }}
              style={{ transformBox: "fill-box", transformOrigin: "left center", filter: active === i ? `drop-shadow(0 0 5px ${tone})` : undefined }}
            >
              <title>{`${s.name} — ${fmtNum(avg)} · ${s.graded} ${plural(s.graded, "оценка", "оценки", "оценок")}`}</title>
            </motion.rect>
            <text className="chart-bar-value" x={valueRight} y={y + 20} textAnchor="end">
              {fmtNum(avg)}
            </text>
            <rect x={0} y={y} width={W} height={rowH} fill="transparent" tabIndex={0}
              role="graphics-symbol" aria-label={`${s.name}: ${fmtNum(avg)}`}
              onFocus={() => setActive(i)} onBlur={() => setActive(null)} />
          </g>
        );
      })}
    </svg>
    </div>
  );
}

type Point = { label: string; value: number };

/* One hand-drawn metric line with a dashed reference line on the key
   threshold (4,50 for the average; 100% for success/quality). */
function MetricLine({
  title,
  points,
  lo,
  hi,
  refValue,
  refLabel,
  format,
}: {
  title: string;
  points: Point[];
  lo: number;
  hi: number;
  refValue: number;
  refLabel: string;
  format: (v: number) => string;
}) {
  const gid = useId();
  const reduceMotion = useReducedMotion();
  const [active, setActive] = useState<number | null>(null);
  const H = 188;
  const padL = 58;
  const padR = 28;
  const padT = 32;
  const padB = 32;
  const minWidth = Math.max(240, padL + padR + (points.length - 1) * 52);
  const { wrapRef, width: W } = usePlotWidth(minWidth);
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const n = points.length;
  const x = (i: number) => (n <= 1 ? padL + plotW / 2 : padL + (i / (n - 1)) * plotW);
  const y = (v: number) => padT + ((hi - v) / (hi - lo)) * plotH;

  const yTicks = [lo, (lo + hi) / 2, hi];
  const line = points.map((p, i) => `${x(i)},${y(p.value)}`).join(" ");
  const area = `${padL},${padT + plotH} ${line} ${x(n - 1)},${padT + plotH}`;
  const refY = y(Math.min(hi, Math.max(lo, refValue)));
  const lastY = y(points[n - 1].value);
  const refTextY = lastY < refY + 18 ? refY + 22 : refY - 8;

  return (
    <div className="glass-surface min-w-0 p-5">
      <h3 className="micro-label mb-2">{title}</h3>
      <div ref={wrapRef} className="-mb-5 overflow-x-auto" style={{ minHeight: `calc(${H}px + 1.25rem)` }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} style={{ minWidth }}
        preserveAspectRatio="none" role="img" aria-label={title}>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--m5)" stopOpacity="0.10" />
            <stop offset="100%" stopColor="var(--m5)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {yTicks.map((t) => (
          <g key={t}>
            <line className="chart-grid" x1={padL} y1={y(t)} x2={W - padR} y2={y(t)} />
            <text className="chart-axis-text" x={padL - 6} y={y(t) + 4} textAnchor="end">
              {format(t)}
            </text>
          </g>
        ))}
        <polygon points={area} fill={`url(#${gid})`} />
        <line className="chart-ref" x1={padL} y1={refY} x2={W - padR} y2={refY} stroke="var(--m5)" />
        <text className="chart-ref-text" x={W - padR} y={refTextY} textAnchor="end" fill="var(--m5)">
          {refLabel}
        </text>
        <motion.polyline points={line} fill="none" stroke="var(--m5)" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round"
          initial={reduceMotion ? false : { pathLength: 0 }} whileInView={{ pathLength: 1 }}
          viewport={{ once: true, amount: 0.1 }}
          transition={{ duration: reduceMotion ? 0 : 1.1, ease: [0.16, 1, 0.3, 1] }} />
        {active !== null && <line x1={x(active)} x2={x(active)} y1={padT} y2={H - padB} className="chart-grid" pointerEvents="none" />}
        {points.map((p, i) => (
          <g key={i} onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)}>
            <circle cx={x(i)} cy={y(p.value)} r={active === i ? 6 : 3.25} fill="var(--paper-2)" stroke="var(--m5)" strokeWidth={2} pointerEvents="none" />
            {active === i && (
              <text className="chart-bar-value" x={x(i)} y={y(p.value) - 10} textAnchor="middle">
                {format(p.value)}
              </text>
            )}
            <text className="chart-axis-text" x={x(i)} y={H - 8} textAnchor="middle">
              {p.label}
            </text>
            <circle cx={x(i)} cy={y(p.value)} r={16} fill="transparent" tabIndex={0} role="graphics-symbol"
              aria-label={`${p.label}: ${format(p.value)}`} onFocus={() => setActive(i)} onBlur={() => setActive(null)} />
          </g>
        ))}
      </svg>
      </div>
    </div>
  );
}

export function HistoryChart({ snapshots }: { snapshots: Snapshot[] }) {
  const pts = (get: (s: Snapshot) => number) =>
    snapshots.map((s) => ({ label: s.dataDate.slice(0, 5), value: get(s) }));

  const avg = pts((s) => s.payload.kpis.avg ?? 0);
  const success = pts((s) => (s.payload.kpis.success ?? 0) * 100);
  const quality = pts((s) => (s.payload.kpis.quality ?? 0) * 100);

  const avgLo = Math.min(3.5, Math.floor(Math.min(...avg.map((p) => p.value)) * 2) / 2);
  const pctLo = (vals: Point[]) => Math.max(0, Math.floor((Math.min(...vals.map((p) => p.value)) - 5) / 10) * 10);

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <MetricLine
        title="Средний балл"
        points={avg}
        lo={avgLo}
        hi={5}
        refValue={4.5}
        refLabel="4,50"
        format={(v) => fmtNum(v)}
      />
      <MetricLine
        title="Успеваемость"
        points={success}
        lo={pctLo(success)}
        hi={100}
        refValue={100}
        refLabel="100% — цель"
        format={(v) => `${fmtNum(v, 0)}%`}
      />
      <MetricLine
        title="Качество знаний"
        points={quality}
        lo={pctLo(quality)}
        hi={100}
        refValue={100}
        refLabel="100% — цель"
        format={(v) => `${fmtNum(v, 0)}%`}
      />
    </div>
  );
}
