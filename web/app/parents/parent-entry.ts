import { AccessDenied, checkedGrant, readReply } from "./parent-check";

export const SESSION_ENDPOINT = "/api/parents/session";
export const LINK_PATTERN = /^([A-Za-z0-9][A-Za-z0-9._-]{0,35})[.][A-Za-z0-9_-]{43}$/;
// WebKit may send Origin: null for a POST with no-referrer. Send no path or fragment.
export const POST_OPTIONS = {
  method: "POST", mode: "same-origin", credentials: "same-origin", redirect: "error",
  referrerPolicy: "origin", cache: "no-store", headers: { "Content-Type": "application/json" },
} satisfies RequestInit;
export const ATTEMPT_MS = 14_000;
export const ENTRY_MS = 50_000;
const BACKOFF = [2_000, 5_000];

type Exchange = {
  classId: string;
  controller: AbortController;
  first: Promise<Response | null>;
  post: () => Promise<Response | null>;
};

declare global {
  interface Window {
    __averiaParentEntry?: Exchange | "invalid";
    __averiaStopParentBootstrap?: () => void;
  }
}

function cancelEntry(entry: Exchange | "invalid" | undefined) {
  if (entry && entry !== "invalid") entry.controller.abort();
}

// This function also runs inline before hydration. Keep it self-contained.
// Aborting the owner stops even a response body that has stalled after headers.
export function attemptSignal(owner: AbortController, ms: number) {
  const request = new AbortController();
  const timer = setTimeout(() => request.abort(), ms);
  owner.signal.addEventListener("abort", () => {
    clearTimeout(timer);
    request.abort();
  }, { once: true });
  return request.signal;
}

// Next can replace the address before a queued hashchange runs. In that case
// only the event still knows the new fragment. Also used inline before hydration.
export function changedHash(event: HashChangeEvent) {
  const url = new URL(event.newURL || location.href);
  if (url.origin !== location.origin || url.pathname !== "/parents" || location.pathname !== url.pathname) return "";
  if (location.hash && location.hash !== url.hash) return "";
  return url.hash;
}

// Same-document navigation does not run the initial document's inline script.
function captureFragment(hash: string): Exchange | "invalid" {
  let code = hash.slice(1);
  if (location.hash) history.replaceState(history.state, "", location.pathname);
  const classId = LINK_PATTERN.exec(code)?.[1];
  if (location.pathname !== "/parents" || !classId) return "invalid";
  const controller = new AbortController();
  const limit = setTimeout(() => controller.abort(), ENTRY_MS);
  controller.signal.addEventListener("abort", () => { code = ""; clearTimeout(limit); }, { once: true });
  const post = () => fetch(SESSION_ENDPOINT, {
    ...POST_OPTIONS,
    signal: attemptSignal(controller, ATTEMPT_MS),
    body: JSON.stringify({ code }),
  }).catch(() => null);
  return { classId, controller, first: post(), post };
}

export async function finishExchange(entry: Exchange) {
  const { controller, classId } = entry;
  try {
    for (let attempt = 0; ; attempt++) {
      if (controller.signal.aborted) throw new Error("Exchange cancelled");
      try {
        const pending = attempt === 0 ? entry.first : entry.post();
        const grant = checkedGrant(await readReply(pending));
        if (classId !== grant.classId) throw new AccessDenied();
        if (controller.signal.aborted) throw new Error("Exchange cancelled");
        return grant;
      } catch (error) {
        if (controller.signal.aborted || error instanceof AccessDenied || attempt >= BACKOFF.length) throw error;
        await new Promise(resolve => setTimeout(resolve, BACKOFF[attempt]));
      }
    }
  } finally {
    controller.abort();
  }
}

export function consumeEntry(hash?: string) {
  const stopBootstrap = window.__averiaStopParentBootstrap;
  stopBootstrap?.();
  delete window.__averiaStopParentBootstrap;
  let source = window.__averiaParentEntry;
  delete window.__averiaParentEntry;
  // With the initial listener installed, a remaining hash belongs to a queued
  // event. The React listener handles it; don't POST the same fragment twice.
  const fragment = hash ?? (!stopBootstrap && location.hash);
  if (fragment) {
    cancelEntry(source);
    source = captureFragment(fragment);
  }
  if (!source) return null;
  const result = source === "invalid" ? Promise.reject(new AccessDenied()) : finishExchange(source);
  return { result, cancel: () => cancelEntry(source) };
}
