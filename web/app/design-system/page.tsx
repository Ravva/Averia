"use client";

import { useState } from "react";
import { useTheme } from "next-themes";
import { Moon, Sun, Check, Copy, Orbit } from "lucide-react";
import { Button } from "@ui-sdk/react/button";
import { Toggle } from "@ui-sdk/react/toggle";
import { Switch, SwitchThumb } from "@ui-sdk/react/switch";
import { Checkbox, CheckboxIndicator } from "@ui-sdk/react/checkbox";
import { Tabs, TabsList, TabsTab, TabsPanel } from "@ui-sdk/react/tabs";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
  DialogClose,
} from "@ui-sdk/react/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/react/select";
import { Popover, PopoverContent, PopoverTrigger, PopoverTitle } from "@ui-sdk/react/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@ui-sdk/react/tooltip";
import { Meter, MeterTrack, MeterIndicator, MeterLabel, MeterValue } from "@ui-sdk/react/meter";
import { Field, FieldLabel, FieldDescription } from "@ui-sdk/react/field";
import { Input } from "@ui-sdk/react/input";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SubjectsChart, DistributionBar } from "@/components/design-system/charts";
import { DynamicsLineChart, IsometricLayers } from "@/components/design-system/advanced-charts";

const demoClasses = ["9-Ю", "7-Б", "10-В"];
const secondaryAction = cn(buttonVariants({ variant: "outline" }));

const sections = [
  { id: "color", label: "Цвет" },
  { id: "type", label: "Типографика" },
  { id: "space", label: "Сетка и формы" },
  { id: "components", label: "Компоненты" },
  { id: "charts", label: "Графики" },
  { id: "themes", label: "Темы" },
];

const neutralRamp = [
  { token: "--paper", name: "Paper", note: "фон страницы" },
  { token: "--paper-2", name: "Surface", note: "карточки, панели" },
  { token: "--band", name: "Band", note: "заливка, hover" },
  { token: "--zebra", name: "Zebra", note: "чередование строк" },
  { token: "--rule", name: "Rule", note: "основные линии" },
  { token: "--rule-2", name: "Rule soft", note: "тонкие разделители" },
  { token: "--ink", name: "Ink", note: "основной текст" },
  { token: "--ink-2", name: "Ink soft", note: "вторичный текст" },
];

const grades = [
  { token: "--m5", mark: "5", name: "Отлично", light: "#4C9A6A", dark: "#5FB584", count: 212 },
  { token: "--m4", mark: "4", name: "Хорошо", light: "#C9A227", dark: "#DCBB42", count: 211 },
  { token: "--m3", mark: "3", name: "Удовлетворительно", light: "#C77B3C", dark: "#DB9155", count: 21 },
  { token: "--m2", mark: "2", name: "Неудовлетворительно", light: "#DC2626", dark: "#EB514A", count: 1 },
];

const typeScale = [
  { name: "Display", size: "44 / 1.05", weight: 600, sample: "4,41", cls: "text-[44px] leading-none font-semibold tracking-tight" },
  { name: "Title", size: "30 / 1.15", weight: 600, sample: "Анализ успеваемости", cls: "text-3xl font-semibold tracking-tight" },
  { name: "Heading", size: "20 / 1.3", weight: 600, sample: "Средний балл по предметам", cls: "text-xl font-semibold" },
  { name: "Body", size: "16 / 1.5", weight: 400, sample: "Доля учеников, имеющих только оценки 4 и 5.", cls: "text-base" },
  { name: "Caption", size: "16 / 1.43", weight: 400, sample: "Источник: averageMarks.xlsx, класс 9-Ю.", cls: "text-sm" },
  { name: "Label", size: "16 / 1.33", weight: 600, sample: "КАЧЕСТВО ЗНАНИЙ", cls: "text-xs font-semibold uppercase tracking-[0.08em]" },
];

function Swatch({ token, name, note }: { token: string; name: string; note: string }) {
  return (
    <div className="group wrap-anywhere">
      <div
        className="h-16 w-full rounded-lg border border-rule2"
        style={{ background: `var(${token})` }}
      />
      <div className="mt-2 text-sm font-medium">{name}</div>
      <div className="font-mono text-xs text-ink2">{token}</div>
      <div className="text-xs text-ink2">{note}</div>
    </div>
  );
}

function SectionHeading({ id, title, note }: { id: string; title: string; note?: string }) {
  return (
    <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 border-b border-rule pb-3" id={id}>
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      {note && <span className="text-sm text-ink2">{note}</span>}
    </div>
  );
}

export default function DesignSystemPage() {
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  const [region, setRegion] = useState<string | null>(demoClasses[0]);

  return (
    <div className="min-h-screen bg-paper text-ink">
      {/* masthead */}
      <header className="sticky top-0 z-30 border-b border-rule bg-paper/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-2 px-4 py-3.5 sm:px-8">
          <div className="flex items-baseline gap-3">
            <span className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight"><Orbit className="size-5 text-brand" />Averia</span>
            <span className="hidden h-3.5 w-px bg-rule md:block" />
            <span className="hidden text-sm text-ink2 md:block">Дизайн-система «Luminous Atlas»</span>
          </div>
          <button
            type="button"
            onClick={() => setTheme(dark ? "light" : "dark")}
            className={secondaryAction}
          >
            <span className="inline-flex items-center gap-2 dark:hidden"><Moon /> Тёмная тема</span>
            <span className="hidden items-center gap-2 dark:inline-flex"><Sun /> Светлая тема</span>
          </button>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1200px] grid-cols-[180px_1fr] gap-10 px-4 py-10 max-lg:grid-cols-1 sm:px-8">
        {/* rail */}
        <nav className="sticky top-24 self-start max-lg:static" aria-label="Содержание">
          <ul className="space-y-1 text-sm max-lg:flex max-lg:flex-wrap max-lg:gap-2">
            {sections.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="block rounded-md px-2.5 py-1.5 text-ink2 transition-colors hover:bg-band hover:text-ink"
                >
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <main className="min-w-0 space-y-16">
          {/* intro */}
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">Дизайн-система Averia</h1>
            <p className="mt-3 max-w-[62ch] text-sm leading-relaxed text-ink2">
              Световые поверхности и ясная типографика помогают читать школьную аналитику.
              Цвета оценок — единственные цвета рядов данных; голубой акцент оставлен
              для управления. Компоненты построены на ui-sdk, графики ниже иллюстративные.
            </p>
          </div>

          {/* COLOR */}
          <section aria-labelledby="color">
            <SectionHeading id="color" title="Цвет" note="Токены — единственный источник цвета" />
            <h3 className="micro-label mb-4">Нейтральная шкала</h3>
            <div className="grid grid-cols-2 gap-5 md:grid-cols-4">
              {neutralRamp.map((n) => (
                <Swatch key={n.token} token={n.token} name={n.name} note={n.note} />
              ))}
            </div>

            <h3 className="micro-label mb-4 mt-10">Палитра оценок</h3>
            <div className="grid grid-cols-2 gap-5 md:grid-cols-4">
              {grades.map((g) => (
                <div key={g.token} className="wrap-anywhere">
                  <div
                    className="flex h-16 items-center justify-between rounded-lg px-2 sm:px-4"
                    style={{ background: `var(${g.token})` }}
                  >
                    <span className="text-2xl font-semibold text-white">{g.mark}</span>
                    <span className="font-mono text-xs text-white/85">{g.count} оц.</span>
                  </div>
                  <div className="mt-2 text-sm font-medium">{g.name}</div>
                  <div className="font-mono text-xs text-ink2">
                    {g.light} · dark {g.dark}
                  </div>
                </div>
              ))}
            </div>

            <h3 className="micro-label mb-4 mt-10">Акцент</h3>
            <div className="grid grid-cols-2 gap-5 md:grid-cols-4">
              <Swatch token="--accent" name="Accent" note="интерактив, фокус, выделение" />
              <Swatch token="--accent-soft" name="Accent soft" note="подложка акцентных элементов" />
            </div>
            <p className="mt-6 max-w-[62ch] text-sm leading-relaxed text-ink2">
              Цвет никогда не единственный носитель смысла: каждая оценка подписана числом и текстом.
              Контраст текста соответствует WCAG AA в обеих темах.
            </p>
          </section>

          {/* TYPE */}
          <section aria-labelledby="type">
            <SectionHeading id="type" title="Типографика" note="Golos Text · табличные цифры" />
            <div className="divide-y divide-rule2 border-y border-rule2">
              {typeScale.map((t) => (
                <div key={t.name} className="flex items-baseline gap-6 py-4 max-md:flex-col max-md:gap-1">
                  <div className="w-28 shrink-0">
                    <div className="text-sm font-medium">{t.name}</div>
                    <div className="font-mono text-xs text-ink2">{t.size}</div>
                  </div>
                  <div className={`${t.cls} min-w-0 max-w-full wrap-anywhere`}>{t.sample}</div>
                </div>
              ))}
            </div>
            <p className="mt-4 text-sm text-ink2">
              Числа в данных — <span className="font-mono">моноширинные</span> и табличные
              (<code className="rounded bg-band px-1 py-0.5 font-mono text-xs">font-variant-numeric: tabular-nums</code>),
              чтобы колонки не прыгали.
            </p>
          </section>

          {/* SPACE */}
          <section aria-labelledby="space">
            <SectionHeading id="space" title="Сетка и формы" note="8px базовый шаг" />
            <div className="grid grid-cols-2 gap-8 max-md:grid-cols-1">
              <div>
                <h3 className="micro-label mb-4">Радиусы</h3>
                <div className="flex flex-wrap items-end gap-5">
                  {[4, 6, 8, 12].map((r) => (
                    <div key={r} className="text-center">
                      <div
                        className="h-14 w-14 border border-rule bg-paper2"
                        style={{ borderRadius: r }}
                      />
                      <div className="mt-2 font-mono text-xs text-ink2">{r}px</div>
                    </div>
                  ))}
                </div>
                <p className="mt-4 text-sm text-ink2">
                  8 px — для кнопок, вкладок и выпадающих меню. Остальные радиусы — для других поверхностей.
                </p>
              </div>
              <div>
                <h3 className="micro-label mb-4">Линии</h3>
                <div className="space-y-4">
                  <div className="border-t border-rule pt-2 text-sm text-ink2">1px · Rule — разделы, таблицы</div>
                  <div className="border-t border-rule2 pt-2 text-sm text-ink2">1px · Rule soft — строки, тонкие разделители</div>
                  <div className="border-t-2 border-ink pt-2 text-sm text-ink2">2px · Ink — верхняя линия мастхеда</div>
                </div>
              </div>
            </div>
          </section>

          {/* COMPONENTS */}
          <section aria-labelledby="components">
            <SectionHeading id="components" title="Компоненты" note="ui-sdk · без стилей по умолчанию" />

            <div className="space-y-10">
              {/* buttons */}
              <div>
                <h3 className="micro-label mb-4">Кнопки и переключатели</h3>
                <div className="flex flex-wrap items-center gap-4">
                  <Button className={buttonVariants()}>
                    Основное действие
                  </Button>
                  <Button className={secondaryAction}>
                    Вторичное
                  </Button>
                  <Button disabled className={buttonVariants({ className: "data-disabled:opacity-100" })}>
                    Недоступно
                  </Button>
                  <Toggle className={cn(secondaryAction, "data-pressed:bg-brand data-pressed:text-brand-ink")}>
                    Закладка
                  </Toggle>
                </div>
              </div>

              {/* switch + checkbox */}
              <div className="flex flex-wrap items-center gap-10">
                <label className="flex cursor-pointer items-center gap-3 text-sm">
                  <Switch
                    defaultChecked
                    className="flex h-5 w-9 items-center rounded-full border-0 bg-input p-0.5 transition-colors data-checked:bg-brand"
                  >
                    <SwitchThumb className="size-4 rounded-full bg-paper2 shadow data-checked:bg-brand-ink" />
                  </Switch>
                  Уведомления о срезах
                </label>
                <label className="flex cursor-pointer items-center gap-2.5 text-sm">
                  <Checkbox
                    defaultChecked
                    className="flex size-4.5 items-center justify-center rounded border border-input bg-paper2 data-checked:border-brand data-checked:bg-brand"
                  >
                    <CheckboxIndicator>
                      <Check className="size-3.5 text-brand-ink" strokeWidth={3} />
                    </CheckboxIndicator>
                  </Checkbox>
                  Показывать учеников без оценок
                </label>
              </div>

              {/* select + input */}
              <div className="grid grid-cols-2 gap-6 max-md:grid-cols-1">
                <div>
                  <h3 className="micro-label mb-3">Выбор класса</h3>
                  <Select items={demoClasses} value={region} onValueChange={setRegion}>
                    <SelectTrigger aria-label="Выбор класса" className="flex h-9 w-full items-center justify-between rounded-control border border-input bg-paper2 px-3 py-2 text-sm text-ink hover:border-ink2 data-open:border-brand">
                      <SelectValue placeholder="Выберите класс" />
                    </SelectTrigger>
                    <SelectContent className="rounded-control border border-input bg-paper2 p-1 text-ink shadow-2">
                      {demoClasses.map((c) => (
                        <SelectItem
                          key={c}
                          value={c}
                          className="cursor-pointer rounded-control px-3 py-1.5 text-sm data-highlighted:bg-brand-soft data-selected:font-semibold"
                        >
                          {c}<SelectItemIndicator className="ml-auto text-brand" />
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Field name="teacher">
                  <FieldLabel className="micro-label mb-3 block">Классный руководитель</FieldLabel>
                  <Input
                    placeholder="Учитель Иванова"
                    className="h-9 w-full rounded-control border border-input bg-paper2 px-3 py-2 text-sm text-ink placeholder:text-ink2 hover:border-ink2"
                  />
                  <FieldDescription className="mt-2 text-xs text-ink2">
                    Отображается в шапке отчёта для родительского собрания.
                  </FieldDescription>
                </Field>
              </div>

              {/* tabs */}
              <div>
                <h3 className="micro-label mb-3">Вкладки</h3>
                <Tabs defaultValue="current">
                  <TabsList className="flex gap-1 overflow-x-auto rounded-control border-b border-rule">
                    {[
                      ["current", "Текущий срез"],
                      ["dynamics", "Динамика"],
                      ["history", "История"],
                    ].map(([v, l]) => (
                      <TabsTab
                        key={v}
                        value={v}
                        className="rounded-control border-b-2 border-transparent px-3 py-2 text-sm text-ink2 transition-colors data-selected:border-brand data-selected:text-ink"
                      >
                        {l}
                      </TabsTab>
                    ))}
                  </TabsList>
                  <TabsPanel value="current" className="pt-4 text-sm text-ink2">
                    Срез на 09.11.2026 · 28 учеников · 16 предметов.
                  </TabsPanel>
                  <TabsPanel value="dynamics" className="pt-4 text-sm text-ink2">
                    Сравнение с предыдущим срезом: средний балл +0,14.
                  </TabsPanel>
                  <TabsPanel value="history" className="pt-4 text-sm text-ink2">
                    Все загруженные срезы класса за учебный год.
                  </TabsPanel>
                </Tabs>
              </div>

              {/* overlays */}
              <div>
                <h3 className="micro-label mb-3">Оверлеи и подсказки</h3>
                <div className="flex flex-wrap items-center gap-4">
                  <Dialog>
                    <DialogTrigger className={secondaryAction}>
                      Открыть диалог
                    </DialogTrigger>
                    <DialogContent className="fixed left-1/2 top-1/2 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-rule bg-paper2 p-6 shadow-2">
                      <DialogTitle className="text-lg font-semibold">Удалить срез?</DialogTitle>
                      <DialogDescription className="mt-2 text-sm text-ink2">
                        Срез от 09.11.2026 будет удалён из истории класса 9-Ю. Действие нельзя отменить.
                      </DialogDescription>
                      <div className="mt-5 flex justify-end gap-3">
                        <DialogClose className={secondaryAction}>Отмена</DialogClose>
                        <DialogClose className={buttonVariants({ variant: "destructive" })}>
                          Удалить
                        </DialogClose>
                      </div>
                    </DialogContent>
                  </Dialog>

                  <Popover>
                    <PopoverTrigger className={secondaryAction}>
                      Всплывающее окно
                    </PopoverTrigger>
                    <PopoverContent sideOffset={8} className="w-64 rounded-lg border border-rule bg-paper2 p-4 shadow-2">
                      <PopoverTitle className="text-sm font-semibold">Качество знаний</PopoverTitle>
                      <p className="mt-1.5 text-sm leading-relaxed text-ink2">
                        Доля учеников, имеющих только оценки 4 и 5. Для 9-Ю — 64,3%.
                      </p>
                    </PopoverContent>
                  </Popover>

                  <Tooltip>
                    <TooltipTrigger className={secondaryAction}>
                      Наведите курсор
                    </TooltipTrigger>
                    <TooltipContent sideOffset={6} className="rounded-md bg-ink px-2.5 py-1.5 text-xs text-paper shadow-1">
                      Средний балл по всем предметам
                    </TooltipContent>
                  </Tooltip>
                </div>
              </div>

              {/* meter */}
              <div className="max-w-sm">
                <h3 className="micro-label mb-3">Шкала показателя</h3>
                <Meter value={64.3} min={0} max={100}>
                  <div className="mb-2 flex items-baseline justify-between">
                    <MeterLabel className="text-sm">Качество знаний</MeterLabel>
                    <MeterValue className="font-mono text-sm font-medium" />
                  </div>
                  <MeterTrack className="h-2 overflow-hidden rounded-full bg-band">
                    <MeterIndicator className="h-full rounded-full bg-m5" />
                  </MeterTrack>
                </Meter>
              </div>
            </div>
          </section>

          {/* CHARTS */}
          <section aria-labelledby="charts">
            <SectionHeading id="charts" title="Графики" note="Иллюстративные данные · не отчёт класса" />
            <div className="grid grid-cols-1 gap-10 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
              <div>
                <h3 className="micro-label mb-4">Средний балл по предметам</h3>
                <div className="overflow-x-auto"><SubjectsChart /></div>
              </div>
              <div>
                <h3 className="micro-label mb-4">Распределение оценок</h3>
                <DistributionBar />
                <p className="mt-5 text-sm leading-relaxed text-ink2">
                  Каждый график дублирует цвет числом и подписью. Цвет столбца следует шкале
                  среднего балла: зелёный — от 4,50, жёлтый — от 4,00, оранжевый — от 3,50.
                </p>
              </div>
            </div>

            <div className="mt-12">
              <h3 className="micro-label mb-4">Динамика среднего балла</h3>
              <p className="mb-5 max-w-[62ch] text-sm leading-relaxed text-ink2">
                Плавная кривая (сплайн Catmull-Rom) по срезам за учебный год. Область под линией
                залита зелёным градиентом оценки «5», точки — иллюстративные срезы.
              </p>
              <div className="overflow-x-auto"><DynamicsLineChart /></div>
            </div>

            <div className="mt-12">
              <h3 className="micro-label mb-4">Состав класса · изометрия</h3>
              <p className="mb-5 max-w-[62ch] text-sm leading-relaxed text-ink2">
                Слоистая изометрическая диаграмма в стиле vercel/docs-diagrams: парящие плоскости,
                тонкие соединительные линии и выноски. Каждый слой — группа оценок с предметами
                и числом учеников. Значения условные, не срез класса.
              </p>
              <div className="overflow-x-auto"><IsometricLayers /></div>
            </div>
          </section>

          {/* THEMES */}
          <section aria-labelledby="themes">
            <SectionHeading id="themes" title="Темы" note="Светлая и тёмная — равноправные · пример 4,41" />
            <div className="grid grid-cols-2 gap-6 max-md:grid-cols-1">
              <div className="rounded-xl border border-rule bg-[#e9edf4] p-5 text-[#132136]">
                <div className="micro-label mb-3" style={{ color: "#51647c" }}>Светлая</div>
                <div className="text-2xl font-semibold tracking-tight">4,41</div>
                <div className="mt-1 text-sm" style={{ color: "#51647c" }}>средний балл класса</div>
                <div className="mt-4 flex gap-1.5">
                  {grades.map((g) => (
                    <span key={g.token} className="h-3 flex-1 rounded-sm" style={{ background: g.light }} />
                  ))}
                </div>
              </div>
              <div className="rounded-xl border border-[#476181] bg-[#080f1e] p-5 text-[#f3f7ff]">
                <div className="micro-label mb-3" style={{ color: "#b5c7e2" }}>Тёмная</div>
                <div className="text-2xl font-semibold tracking-tight">4,41</div>
                <div className="mt-1 text-sm" style={{ color: "#b5c7e2" }}>средний балл класса</div>
                <div className="mt-4 flex gap-1.5">
                  {grades.map((g) => (
                    <span key={g.token} className="h-3 flex-1 rounded-sm" style={{ background: g.dark }} />
                  ))}
                </div>
              </div>
            </div>
            <p className="mt-5 max-w-[62ch] text-sm leading-relaxed text-ink2">
              Тёмная тема сохраняет глубину и световые акценты, а не инвертирует белую страницу.
              Цвета оценок становятся ярче; голубой акцент остаётся только у элементов управления.
            </p>
          </section>
        </main>
      </div>
    </div>
  );
}
