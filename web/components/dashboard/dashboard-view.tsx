"use client";

import { useState, type ReactNode } from "react";
import type { ClassRoom, Snapshot } from "@/lib/types";
import { AnimatePresence, motion } from "motion/react";
import { CalendarDays, School, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { studentKey } from "@/lib/student";
import { dataDateKey, fmtDateTime } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Section } from "@/components/dashboard/section";
import { AnimatedNumber } from "@/components/animated-number";
import {
  AbsentCard,
  CategoriesCard,
  GroupsCard,
  KpiBand,
  MarksCard,
  StrongWeak,
  SubjectsCard,
} from "@/components/dashboard/current";
import { RankingTable, SubjectsTable } from "@/components/dashboard/tables";
import { DynamicsView } from "@/components/dashboard/dynamics";
import { HistoryView } from "@/components/dashboard/history";

type DashboardProps = {
  room: ClassRoom;
  /** Already scoped to this class and ordered by data date. */
  snapshots: Snapshot[];
  initial: Pick<URLSearchParams, "get">;
  onStudent: (key: string, selection: URLSearchParams) => void;
} & (
  | { readOnly: true; actions?: never; emptyAction?: never; onDelete?: never }
  | { readOnly: false; actions: ReactNode; emptyAction: ReactNode; onDelete?: (snapshot: Snapshot) => void }
);

export function DashboardView({
  room, snapshots: datedSnapshots, initial, readOnly, actions, emptyAction, onDelete, onStudent,
}: DashboardProps) {
  const [tab, setTab] = useState(() =>
    initial.get("from") && initial.get("to") && datedSnapshots.length >= 2 ? "dynamics" : "current",
  );
  const [prevId, setPrevId] = useState(initial.get("from") ?? "");
  const [currId, setCurrId] = useState(initial.get("to") ?? "");
  const curr = datedSnapshots[datedSnapshots.length - 1] ?? null;
  const prev = datedSnapshots[datedSnapshots.length - 2] ?? null;
  const selectedPrev = datedSnapshots.find((s) => s.id === prevId) ?? prev;
  const selectedCurr = datedSnapshots.find((s) => s.id === currId) ?? curr;

  const pickPrev = (id: string) => {
    const picked = datedSnapshots.find((s) => s.id === id);
    const current = selectedCurr;
    if (!picked) return;
    if (current && dataDateKey(picked.dataDate) > dataDateKey(current.dataDate)) {
      // Выбран более поздний срез — меняем их местами.
      setCurrId(picked.id);
      setPrevId(current.id);
      return;
    }
    setPrevId(id);
  };

  const pickCurr = (id: string) => {
    const picked = datedSnapshots.find((s) => s.id === id);
    const previous = selectedPrev;
    if (!picked) return;
    if (previous && dataDateKey(picked.dataDate) < dataDateKey(previous.dataDate)) {
      // Выбран более ранний срез — меняем их местами.
      setPrevId(picked.id);
      setCurrId(previous.id);
      return;
    }
    setCurrId(id);
  };

  const dynPrev =
    selectedPrev && selectedCurr &&
    dataDateKey(selectedPrev.dataDate) > dataDateKey(selectedCurr.dataDate)
      ? selectedCurr
      : selectedPrev;
  const dynCurr =
    selectedPrev && selectedCurr &&
    dataDateKey(selectedPrev.dataDate) > dataDateKey(selectedCurr.dataDate)
      ? selectedPrev
      : selectedCurr;

  const openStudent = async (name: string) => {
    if (!curr) return;
    const params = new URLSearchParams({ at: curr.id });
    if (tab === "dynamics" && dynPrev && dynCurr) {
      params.set("at", dynCurr.id);
      params.set("view", "dynamics");
      params.set("from", dynPrev.id);
      params.set("to", dynCurr.id);
      params.set("via", "dynamics");
    }
    try {
      const key = await studentKey(room.id, name);
      onStudent(key, params);
    } catch {
      toast.error("Не удалось открыть страницу ученика. Проверьте защищённое подключение.");
    }
  };

  return (
    <div>
      {/* page header */}
      <div className="mb-7 flex flex-wrap items-end justify-between gap-5">
        <div>
          <h1 className="text-[clamp(2rem,4vw,3.5rem)] leading-tight font-bold tracking-[-.035em]">
            Анализ успеваемости
          </h1>
          <p className="mt-1 text-base text-ink2">
            {curr
              ? `Данные на ${curr.dataDate} · период с ${curr.periodStart || "—"} · загружено ${fmtDateTime(curr.uploadedAt)}`
              : "Нет загруженных данных"}
          </p>
        </div>
        {readOnly ? (
          <span className="inline-flex items-center gap-2 rounded-control border border-rule2 bg-paper2 px-4 py-2 text-sm font-semibold">
            <School aria-hidden className="size-4 text-brand" /> Класс {room.name}
          </span>
        ) : actions}
      </div>

      {!curr ? (
        <div className="glass-surface flex flex-col items-center gap-4 border-dashed py-16 text-center">
          <CalendarDays className="size-8 text-ink2" />
          <p className="text-sm text-ink2">
            Для класса {room.name} ещё нет срезов.{!readOnly && " Загрузите XLSX-экспорт «Averagemarks»."}
          </p>
          {!readOnly && emptyAction}
        </div>
      ) : (
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="mb-6 max-w-full overflow-x-auto">
            <TabsTrigger value="current">Текущий срез</TabsTrigger>
            <TabsTrigger value="dynamics" disabled={datedSnapshots.length < 2}>
              Динамика
            </TabsTrigger>
            <TabsTrigger value="history">История</TabsTrigger>
          </TabsList>

          <AnimatePresence mode="wait">
            <motion.div
              key={tab + room.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <TabsContent value="current">
                <div className="scene-panel mb-4 grid min-h-[330px] grid-cols-1 items-end gap-7 p-7 sm:p-10 lg:grid-cols-[1fr_auto] lg:p-12">
                  <div className="relative z-10 max-w-[700px]">
                    <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-sm font-medium backdrop-blur-xl">
                      <Sparkles className="size-4 text-white" /> Класс {room.name} · данные на {curr.dataDate}
                    </div>
                    <h2 className="text-[clamp(2.3rem,5vw,5rem)] leading-[1.05] font-bold tracking-[-.035em]">Весь класс.<br />Вся картина.</h2>
                    <p className="mt-5 max-w-[58ch] text-base leading-relaxed text-[#c9dcf6]">Оценки, предметы и динамика — на одном экране. Каждый показатель можно проверить в подробных данных ниже.</p>
                  </div>
                  <div className="relative z-10 flex w-full flex-col rounded-2xl border border-white/20 bg-white/10 p-6 backdrop-blur-2xl lg:w-[260px]">
                    <span className="text-sm text-[#c9dcf6]">Средний балл класса</span>
                    <span className="mt-3 text-[clamp(3.75rem,6vw,5.5rem)] leading-none font-semibold tracking-[-.04em]">{curr.payload.kpis.avg === null ? "—" : <AnimatedNumber value={curr.payload.kpis.avg} digits={2} />}</span>
                    <span className="mt-5 border-t border-white/20 pt-4 text-sm text-[#c9dcf6]">{curr.payload.definitions.avg}</span>
                  </div>
                </div>
                <KpiBand payload={curr.payload} />
                <div className="mt-4 grid gap-4 lg:grid-cols-2">
                  <MarksCard payload={curr.payload} />
                  <CategoriesCard payload={curr.payload} />
                </div>
                <Section title="Сильные и слабые предметы" note="по среднему баллу">
                  <StrongWeak payload={curr.payload} />
                </Section>
                <div className="mt-4">
                  <SubjectsCard payload={curr.payload} />
                </div>
                <Section title="По предметам" note="качество — доля оценок 4 и 5">
                  <SubjectsTable payload={curr.payload} />
                </Section>
                <Section id="ranking" className="scroll-mt-20" title="Рейтинг учеников" note="нажмите на строку — страница ученика">
                  <RankingTable payload={curr.payload} onSelect={openStudent} />
                </Section>
                <Section title="Группы внимания">
                  <GroupsCard payload={curr.payload} />
                </Section>
                <div className="mt-4">
                  <AbsentCard payload={curr.payload} />
                </div>
              </TabsContent>

              <TabsContent value="dynamics">
                {dynPrev && dynCurr ? (
                  <>
                    <div id="comparison" className="mb-6 flex scroll-mt-20 flex-wrap items-center gap-3 text-sm">
                      <span className="text-ink2">{readOnly ? "От" : "Сравниваем"}</span>
                      <Select value={dynPrev.id} onValueChange={pickPrev}>
                        <SelectTrigger className="w-40" aria-label={readOnly ? "От" : "Предыдущий срез"}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {datedSnapshots.map((s) => (
                            <SelectItem key={s.id} value={s.id}>{s.dataDate}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <span className="text-ink2">{readOnly ? "До" : "с"}</span>
                      <Select value={dynCurr.id} onValueChange={pickCurr}>
                        <SelectTrigger className="w-40" aria-label={readOnly ? "До" : "Новый срез"}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {datedSnapshots.map((s) => (
                            <SelectItem key={s.id} value={s.id}>{s.dataDate}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <DynamicsView prev={dynPrev} curr={dynCurr} onSelectStudent={openStudent} />
                  </>
                ) : (
                  <p className="py-12 text-center text-sm text-ink2">
                    Нужно минимум два среза для сравнения.
                  </p>
                )}
              </TabsContent>

              <TabsContent value="history">
                <HistoryView
                  snapshots={datedSnapshots}
                  canDelete={!readOnly && !!onDelete}
                  onDelete={readOnly ? undefined : onDelete}
                />
              </TabsContent>
            </motion.div>
          </AnimatePresence>
        </Tabs>
      )}

    </div>
  );
}
