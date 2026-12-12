"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Link2, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { fmtDateTime } from "@/lib/utils";

type Grant = { expiresAt: string };
const endpoint = "/api/parents/links";

function failure(status: number) {
  if (status === 401 || status === 403) return "Нет доступа к настройкам ссылки для этого класса.";
  if (status === 404 || status === 503) return "Просмотр по ссылке пока недоступен.";
  return "Не удалось выполнить действие. Попробуйте ещё раз.";
}

function readExpiry(value: unknown): Grant {
  const expiresAt = (value as { expiresAt?: unknown } | null)?.expiresAt;
  if (typeof expiresAt !== "string" || !Number.isFinite(Date.parse(expiresAt))) throw new Error("Invalid expiry");
  return { expiresAt };
}

function readPath(value: unknown) {
  const path = (value as { path?: unknown } | null)?.path;
  if (typeof path !== "string" || !/^\/parents#[A-Za-z0-9][A-Za-z0-9._-]{0,35}\.[A-Za-z0-9_-]{43}$/.test(path)) {
    throw new Error("Invalid link");
  }
  return new URL(path, window.location.origin).href;
}

export function ParentLinkControl({ classId, className }: { classId: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [grant, setGrant] = useState<Grant | null>();
  const [generated, setGenerated] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [copyHint, setCopyHint] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const urlInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const { signal } = controller;
    const query = new URLSearchParams({ classId });
    void (async () => {
      try {
        const res = await fetch(`${endpoint}?${query}`, { cache: "no-store", signal });
        if (signal.aborted) return;
        if (!res.ok) return setError(failure(res.status));
        const result: unknown = await res.json();
        if (!signal.aborted) setGrant(result === null ? null : readExpiry(result));
      } catch {
        if (!signal.aborted) setError(failure(0));
      }
    })();
    return () => controller.abort();
  }, [open, classId, attempt]);

  function onOpenChange(value: boolean) {
    if (!value && busy) return;
    setGrant(undefined);
    setGenerated("");
    setConfirmRevoke(false);
    setError("");
    setCopied(false);
    setCopyHint(false);
    setOpen(value);
  }

  async function changeLink(method: "POST" | "DELETE") {
    if (busy) return;
    setBusy(true);
    setError("");
    setGenerated("");
    setCopied(false);
    setCopyHint(false);
    try {
      const res = await fetch(endpoint, {
        method,
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ classId }),
      });
      if (!res.ok) throw new Error(failure(res.status));
      if (method === "DELETE") setGrant(null);
      else {
        const result: unknown = await res.json();
        const nextGrant = readExpiry(result);
        const nextLink = readPath(result);
        setGrant(nextGrant);
        setGenerated(nextLink);
      }
      setConfirmRevoke(false);
    } catch (reason) {
      // The write might have reached the server. Reload the status before a retry.
      setGrant(undefined);
      setConfirmRevoke(false);
      setError(reason instanceof Error && reason.message.startsWith("Нет доступа") ? failure(403) : "Не удалось подтвердить результат. Проверьте статус ссылки.");
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(generated);
      setCopied(true);
      setCopyHint(false);
    } catch {
      urlInput.current?.focus();
      urlInput.current?.select();
      setCopyHint(true);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className={className}><Link2 /> Ссылка для родителей</Button>
      </DialogTrigger>
      <DialogContent aria-busy={busy}>
        <DialogHeader>
          <DialogTitle>Ссылка для родителей</DialogTitle>
          <DialogDescription>Только просмотр этого класса. Ссылка действует 7 суток, вход не требуется.</DialogDescription>
        </DialogHeader>

        <p className="rounded-control border border-rule2 bg-band px-3 py-2 text-sm text-ink">
          Имена и оценки увидит любой, у кого есть ссылка. Не публикуйте её в открытых чатах.
        </p>

        {grant === undefined && !error && <p className="flex items-center gap-2 text-sm text-ink2" role="status"><LoaderCircle className="size-4 motion-safe:animate-spin" /> Проверяю ссылку…</p>}
        {grant === null && <p className="text-sm text-ink2">Действующей ссылки нет.</p>}
        {grant && <p className="text-sm">Действует до <strong>{fmtDateTime(grant.expiresAt)}</strong> по местному времени.</p>}

        {generated && (
          <div className="space-y-2">
            <label htmlFor="parent-share-link" className="text-sm font-medium">Новая ссылка</label>
            <div className="flex min-w-0 flex-wrap gap-2 sm:flex-nowrap">
              <Input ref={urlInput} id="parent-share-link" type="text" inputMode="url" className="min-w-0 flex-1" value={generated} readOnly onFocus={(event) => event.currentTarget.select()} />
              <Button type="button" variant="outline" onClick={copyLink} disabled={busy}>{copied ? <Check /> : <Copy />}{copied ? "Скопировано" : "Копировать"}</Button>
            </div>
            <p className="text-xs text-ink2" role="status">{copyHint ? "Ссылка выделена. Скопируйте её вручную." : copied ? "Ссылка в буфере обмена." : "Скопируйте её сейчас: ключ не показывается повторно."}</p>
          </div>
        )}

        {confirmRevoke && <p className="text-sm text-ink">Отозвать ссылку и закрыть доступ родителям?</p>}
        {grant && !confirmRevoke && <p className="text-xs text-ink2">Выпуск новой ссылки сразу отключит старую.</p>}
        {error && <p className="text-sm font-medium text-destructive" role="alert">{error}</p>}

        <DialogFooter>
          {grant === undefined && error && <Button type="button" variant="outline" onClick={() => { setError(""); setAttempt((n) => n + 1); }}>Проверить статус</Button>}
          {confirmRevoke ? (
            <>
              <Button type="button" variant="outline" disabled={busy} onClick={() => setConfirmRevoke(false)}>Отмена</Button>
              <Button type="button" variant="destructive" disabled={busy} onClick={() => void changeLink("DELETE")}>Да, отозвать</Button>
            </>
          ) : grant !== undefined && (
            <>
              {grant && <Button type="button" variant="outline" disabled={busy} onClick={() => setConfirmRevoke(true)}>Отозвать ссылку</Button>}
              <Button type="button" disabled={busy} onClick={() => void changeLink("POST")}>{busy ? "Выпускаю…" : grant ? "Выпустить новую" : "Создать ссылку"}</Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
