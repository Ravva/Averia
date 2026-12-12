"use client";

import { Activity, createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Check, Copy, Link2Off } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AccessDenied, checkedData, checkedGrant, readReply, RECHECK_MS, RETRY_MS, type Grant, type ParentData } from "./parent-check";
import { changedHash, consumeEntry, SESSION_ENDPOINT } from "./parent-entry";

type Selection = { key: string; filters: URLSearchParams };
type Viewer = ParentData & { selection?: Selection; select: (next: Selection) => void };
const ViewerContext = createContext<Viewer | null>(null);

export function useViewer() {
  const viewer = useContext(ViewerContext);
  if (!viewer) throw new Error("Parent access required.");
  return viewer;
}

function request(endpoint: typeof SESSION_ENDPOINT | "/api/parents/state") {
  return fetch(endpoint, {
    method: "GET", mode: "same-origin", credentials: "same-origin", redirect: "error",
    referrerPolicy: "no-referrer", cache: "no-store", signal: AbortSignal.timeout?.(10000),
  });
}

function startVisit(hash?: string) {
  return consumeEntry(hash) ?? { result: readReply(request(SESSION_ENDPOINT)), cancel: undefined };
}

function Closed() {
  const [copied, setCopied] = useState<boolean>();
  const message = "Здравствуйте! Пришлите, пожалуйста, новую ссылку для просмотра успеваемости класса.";
  return (
    <main className="relative z-10 grid min-h-dvh place-items-center p-5">
      <section className="glass-surface w-full max-w-md space-y-4 p-7 text-center sm:p-9">
        <Link2Off aria-hidden className="mx-auto size-8 text-ink2" />
        <h1 className="text-2xl font-bold" role="status">Просмотр недоступен</h1>
        <p className="text-sm leading-relaxed text-ink2">
          Ссылка недействительна, отозвана или срок её действия истёк. Попросите классного руководителя прислать новую.
        </p>
        <Button className="h-auto whitespace-normal" onClick={async () => {
          try { await navigator.clipboard.writeText(message); setCopied(true); }
          catch { setCopied(false); }
        }}>
          {copied ? <><Check /> Запрос скопирован</> : <><Copy /> Скопировать запрос новой ссылки</>}
        </Button>
        {copied === false && <p className="select-text text-sm" role="status">{message}</p>}
      </section>
    </main>
  );
}

const messages = {
  retry: "Данные временно скрыты. Повторим проверку автоматически.",
  reopen: "Откройте полную исходную ссылку из сообщения ещё раз. Обновление этой страницы не поможет.",
  browser: "Откройте полную исходную ссылку из сообщения в Safari или Chrome.",
  missing: "На этой странице нет ключа доступа. Откройте полную исходную ссылку из сообщения.",
};
type Pause = "checking" | keyof typeof messages;

function entryNotice(error: unknown, exchange: boolean) {
  if (error instanceof AccessDenied) {
    if (!exchange && error.status === 401) return "missing";
    if (exchange && error.status === 403) return "browser";
  } else if (exchange) return "reopen";
}

export function ParentProvider({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [data, setData] = useState<ParentData | null>();
  const [pause, setPause] = useState<Pause>();
  const [selection, select] = useState<Selection>();
  const entry = useRef<ReturnType<typeof startVisit> | null>(null);
  const check = useRef<(() => void) | null>(null);
  const protectedView = useRef<HTMLDivElement>(null);
  const scroll = useRef<number | null>(null);

  useLayoutEffect(() => {
    if (data && !pause && scroll.current !== null) {
      if (protectedView.current) protectedView.current.hidden = false;
      window.scrollTo({ top: scroll.current, behavior: "instant" });
      scroll.current = null;
    }
  }, [data, pause]);

  useEffect(() => {
    let generation = 0;
    let expiry: number | undefined;
    let timer: number | undefined;
    let suspended = false;
    const stop = () => {
      generation++;
      check.current = null;
      window.clearTimeout(expiry);
      window.clearTimeout(timer);
    };
    const hide = () => {
      if (protectedView.current) {
        scroll.current ??= window.scrollY;
        protectedView.current.hidden = true;
      }
    };
    const reveal = () => {
      if (suspended) return;
      if (protectedView.current) protectedView.current.hidden = false;
      setPause(undefined);
    };
    const close = () => {
      hide();
      stop();
      scroll.current = null;
      entry.current = null;
      select(undefined);
      setData(null);
    };
    const start = (hash?: string) => {
      hide();
      stop();
      scroll.current = null;
      select(undefined);
      setData(undefined);
      setPause("checking");

      const version = generation;
      let grant: Grant | undefined;
      let deadline = Infinity;
      let nextCheck = 0;
      let loaded = false;
      let pending = false;
      let failures = 0;
      // Share a single fragment exchange across Strict Mode's effect replay.
      let first: ReturnType<typeof startVisit> | null = entry.current ??= startVisit(hash);
      const verify = async () => {
        if (version !== generation) return;
        if (deadline <= Date.now()) return close();
        if (suspended || pending) return;
        if (loaded && Date.now() < nextCheck) return reveal();

        window.clearTimeout(timer);
        pending = true;
        nextCheck = 0;
        if (loaded) hide();
        if (!failures) setPause("checking");
        try {
          const answer = await (first?.result ?? readReply(request(SESSION_ENDPOINT)));
          if (version !== generation) return;
          const verified = checkedGrant(answer, grant);
          if (!grant) {
            grant = verified;
            deadline = Date.parse(grant.expiresAt);
            expiry = window.setTimeout(close, deadline - Date.now());
          }
          if (!loaded) {
            const state = await readReply(request("/api/parents/state"));
            if (version !== generation) return;
            setData(checkedData(state, grant));
            loaded = true;
          }
          failures = 0;
          nextCheck = Date.now() + RECHECK_MS;
          timer = window.setTimeout(verify, RECHECK_MS);
          reveal();
        } catch (error) {
          if (version !== generation) return;
          // Never substitute an older cookie if exchanging a new link failed.
          const notice = first && !grant && entryNotice(error, !!first.cancel);
          if (notice) {
            entry.current = null;
            stop();
            setPause(notice);
            return;
          }
          if (error instanceof AccessDenied || deadline <= Date.now()) return close();
          setPause("retry");
          timer = window.setTimeout(verify, RETRY_MS[Math.min(failures++, RETRY_MS.length - 1)]);
        } finally {
          if (version === generation) entry.current = null;
          first = null;
          pending = false;
        }
      };
      check.current = verify;
      void verify();
    };
    const newLink = (event: HashChangeEvent) => {
      const hash = changedHash(event);
      if (!hash) return;
      entry.current?.cancel?.();
      entry.current = null;
      start(hash);
    };
    const recheck = () => check.current?.();
    const onVisibility = () => { if (!document.hidden) recheck(); };
    const onHide = () => {
      if (!check.current) return;
      suspended = true;
      hide();
      setPause("checking");
    };
    const onShow = () => {
      suspended = false;
      recheck();
    };
    window.addEventListener("hashchange", newLink);
    start();
    window.addEventListener("focus", recheck);
    window.addEventListener("online", recheck);
    window.addEventListener("pagehide", onHide);
    window.addEventListener("pageshow", onShow);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      // Strict Mode immediately reuses the pending POST; only cancel on actual unmount.
      queueMicrotask(() => { if (!check.current) entry.current?.cancel?.(); });
      window.removeEventListener("hashchange", newLink);
      window.removeEventListener("focus", recheck);
      window.removeEventListener("online", recheck);
      window.removeEventListener("pagehide", onHide);
      window.removeEventListener("pageshow", onShow);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);
  useEffect(() => { check.current?.(); }, [path]);

  if (data === null) return <Closed />;

  return (
    <>
      {(!data || pause) && (
        <main className="relative grid min-h-dvh place-items-center p-5">
          <div role="status" className="glass-surface w-full max-w-md space-y-3 p-7 text-center">
            {pause && pause !== "checking" ? (
              <>
                <h1 className="text-2xl font-bold">{pause === "missing" ? "Нужна полная ссылка" : "Не удалось проверить доступ"}</h1>
                <p className="text-ink2">{messages[pause]}</p>
              </>
            ) : (
              <>
                <p className="font-medium text-ink2">Проверяем доступ…</p>
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
                <noscript>Для просмотра включите JavaScript.</noscript>
              </>
            )}
          </div>
        </main>
      )}
      {data && (
        <Activity mode={pause ? "hidden" : "visible"}>
          <ViewerContext.Provider value={{ ...data, selection, select }}>
            <div ref={protectedView} hidden={!!pause}>
              <AppShell readOnly>{children}</AppShell>
            </div>
          </ViewerContext.Provider>
        </Activity>
      )}
    </>
  );
}
