"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Check, Copy, Link2Off } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { ClassRoom, Snapshot } from "@/lib/types";
import { byDataDate } from "@/lib/student";

type Grant = { classId: string; expiresAt: string };
type ParentData = { room: ClassRoom; snapshots: Snapshot[]; expiresAt: string };
type Selection = { key: string; filters: URLSearchParams };
type Viewer = ParentData & { selection?: Selection; select: (next: Selection) => void };
const ViewerContext = createContext<Viewer | null>(null);
const sessionEndpoint = "/api/parents/session";

declare global {
  interface Window { __averiaParentEntry?: Promise<unknown> }
}

export function useViewer() {
  const viewer = useContext(ViewerContext);
  if (!viewer) throw new Error("Parent access required.");
  return viewer;
}

async function request(endpoint: "/api/parents/session" | "/api/parents/state", code?: string) {
  const response = await fetch(endpoint, {
    method: code ? "POST" : "GET",
    mode: "same-origin", credentials: "same-origin", redirect: "error",
    referrerPolicy: "no-referrer", cache: "no-store", signal: AbortSignal.timeout?.(10000),
    ...(code ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) } : {}),
  });
  return response.ok ? response.json() : null;
}

function consumeEntry(): Promise<unknown> {
  const initial = window.__averiaParentEntry;
  delete window.__averiaParentEntry;
  if (!location.hash) return initial ?? request(sessionEndpoint);
  // A second link pasted while this document is already open fires hashchange,
  // not a page load. Never fall back to a previously valid cookie after a bad link.
  const code = location.hash.slice(1);
  history.replaceState(history.state, "", location.pathname);
  return location.pathname === "/parents" && /^[A-Za-z0-9][A-Za-z0-9._-]{0,35}[.][A-Za-z0-9_-]{43}$/.test(code)
    ? request(sessionEndpoint, code)
    : Promise.resolve(null);
}

function active(value: unknown): value is Grant {
  const grant = value as Partial<Grant> | null;
  return !!grant && typeof grant.classId === "string" && !!grant.classId &&
    typeof grant.expiresAt === "string" && Date.parse(grant.expiresAt) > Date.now();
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

export function ParentProvider({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [data, setData] = useState<ParentData | null>();
  const [selection, select] = useState<Selection>();
  const entry = useRef<Promise<unknown> | null>(null);
  const check = useRef<(() => void) | null>(null);
  const protectedView = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let generation = 0;
    let expiry: number | undefined;
    let poll: number | undefined;
    const stop = () => {
      generation++;
      check.current = null;
      window.clearTimeout(expiry);
      window.clearInterval(poll);
    };
    const close = () => {
      stop();
      entry.current = null;
      select(undefined);
      setData(null);
    };
    const start = async () => {
      stop();
      const version = generation;
      select(undefined);
      setData(undefined);
      try {
        // Keep one exchange across the development StrictMode effect replay.
        const grant = await (entry.current ??= consumeEntry());
        if (version !== generation) return;
        entry.current = null;
        if (!active(grant)) return close();
        const state = await request("/api/parents/state") as ParentData | null;
        if (version !== generation) return;
        if (!active(grant) || !state || state.expiresAt !== grant.expiresAt ||
            state.room?.id !== grant.classId || state.room.deletedAt ||
            !Array.isArray(state.snapshots) || state.snapshots.some(s => s?.classId !== grant.classId || s.deletedAt)) {
          return close();
        }
        setData({ room: state.room, snapshots: [...state.snapshots].sort(byDataDate), expiresAt: grant.expiresAt });
        const deadline = Date.parse(grant.expiresAt);
        expiry = window.setTimeout(close, deadline - Date.now());
        let pending = false;
        const verify = async () => {
          if (version !== generation) return;
          if (deadline <= Date.now()) return close();
          if (pending) return;
          pending = true;
          try {
            const next: unknown = await request(sessionEndpoint);
            if (version !== generation) return;
            if (!active(next) || next.classId !== grant.classId || next.expiresAt !== grant.expiresAt) return close();
            if (protectedView.current) protectedView.current.hidden = false;
          } catch {
            if (version === generation) close();
          } finally { pending = false; }
        };
        check.current = verify;
        poll = window.setInterval(verify, 15_000);
      } catch {
        if (version === generation) close();
      }
    };
    const recheck = () => check.current?.();
    const onVisibility = () => { if (!document.hidden) recheck(); };
    const hide = () => { if (protectedView.current) protectedView.current.hidden = true; };
    const newLink = () => {
      if (!location.hash) return;
      hide();
      entry.current = null;
      void start();
    };
    void start();
    window.addEventListener("hashchange", newLink);
    window.addEventListener("focus", recheck);
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", recheck);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      window.removeEventListener("hashchange", newLink);
      window.removeEventListener("focus", recheck);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", recheck);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);
  useEffect(() => { check.current?.(); }, [path]);

  if (data === null) return <Closed />;
  if (!data) return (
    <main className="relative grid min-h-dvh place-items-center p-5">
      <div role="status" className="w-full max-w-xs space-y-3">
        <p className="text-sm font-medium text-ink2">Проверяем доступ…</p>
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
        <noscript>Для просмотра включите JavaScript.</noscript>
      </div>
    </main>
  );

  return (
    <ViewerContext.Provider value={{ ...data, selection, select }}>
      <div ref={protectedView}>
        <AppShell readOnly>{children}</AppShell>
      </div>
    </ViewerContext.Provider>
  );
}
