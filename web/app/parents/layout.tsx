import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ParentProvider } from "./parent-provider";
import { attemptSignal, ATTEMPT_MS, changedHash, ENTRY_MS, LINK_PATTERN, POST_OPTIONS, SESSION_ENDPOINT } from "./parent-entry";

export const metadata: Metadata = {
  title: "Averia — успеваемость класса",
  description: "Просмотр успеваемости по ссылке класса.",
  robots: { index: false, follow: false, noarchive: true, nosnippet: true },
  referrer: "no-referrer",
};

// Start the exchange and scrub the fragment before Next hydration. Expose a
// cancellable request, never the secret itself, to the retry loop.
const exchange = `(() => {
  const changedHash = (${changedHash.toString()});
  const receive = (event) => {
    let code = event ? changedHash(event) : location.hash;
    if (!code) return;
    code = code.slice(1);
    if (location.hash) history.replaceState(history.state, "", location.pathname);
    const previous = window.__averiaParentEntry;
    if (previous && previous !== "invalid") previous.controller.abort();
    window.__averiaParentEntry = "invalid";
    const classId = ${LINK_PATTERN}.exec(code)?.[1];
    if (location.pathname !== "/parents" || !classId) return;
    const controller = new AbortController();
    const limit = setTimeout(() => controller.abort(), ${ENTRY_MS});
    controller.signal.addEventListener("abort", () => { code = ""; clearTimeout(limit); }, {once: true});
    const timeout = (${attemptSignal.toString()});
    const post = () => fetch("${SESSION_ENDPOINT}", {
      ...${JSON.stringify(POST_OPTIONS)},
      signal: timeout(controller, ${ATTEMPT_MS}),
      body: JSON.stringify({code})
    }).catch(() => null);
    window.__averiaParentEntry = { classId, controller, post, first: post() };
  };
  window.addEventListener("hashchange", receive);
  window.__averiaStopParentBootstrap = () => window.removeEventListener("hashchange", receive);
  receive();
})();`;

export default function ParentLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: exchange }} />
      <ParentProvider>{children}</ParentProvider>
    </>
  );
}
