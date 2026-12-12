import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ParentProvider } from "./parent-provider";

export const metadata: Metadata = {
  title: "Averia — успеваемость класса",
  description: "Просмотр успеваемости по ссылке класса.",
  robots: { index: false, follow: false, noarchive: true, nosnippet: true },
  referrer: "no-referrer",
};

// This runs in the initial document, before React/Next hydration. The URL fragment
// must never enter router history, page props, logs or browser storage. Only the
// result of the exchange is handed to React; the credential is an HttpOnly cookie.
const exchange = `(() => {
  if (!location.hash) return;
  const code = location.hash.slice(1);
  history.replaceState(history.state, "", location.pathname);
  window.__averiaParentEntry = location.pathname === "/parents" &&
    /^[A-Za-z0-9][A-Za-z0-9._-]{0,35}[.][A-Za-z0-9_-]{43}$/.test(code)
    ? fetch("/api/parents/session", {
        method: "POST", mode: "same-origin", credentials: "same-origin", redirect: "error",
        referrerPolicy: "no-referrer", cache: "no-store",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({code}), signal: AbortSignal.timeout?.(10000)
      }).then(r => r.ok ? r.json() : null).catch(() => null)
    : Promise.resolve(null);
})();`;

export default function ParentLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: exchange }} />
      <ParentProvider>{children}</ParentProvider>
    </>
  );
}
