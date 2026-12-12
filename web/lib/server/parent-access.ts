import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { AppwriteException } from "node-appwrite";
import { type NextRequest, NextResponse } from "next/server";
import { canAccessClass } from "./repository";
import { parentStore, type ParentGrant } from "./parent-repository";

const LIFETIME = 7 * 24 * 60 * 60 * 1000;
const COOKIE = "averia_parent_view";
const CLASS_ID = /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,35}$/;
const headers = {
  "Cache-Control": "private, no-store, max-age=0",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "X-Content-Type-Options": "nosniff",
  "Cross-Origin-Resource-Policy": "same-origin",
};

const errors = {
  400: "Некорректный запрос.",
  401: "Доступ недействителен или истёк.",
  403: "Нет доступа.",
  404: "Родительский просмотр отключён.",
  503: "Родительский просмотр временно недоступен.",
};
class Denied extends Error {
  constructor(readonly status: keyof typeof errors) { super(); }
}

export function privateJson(value: unknown, status = 200) {
  return NextResponse.json(value, { status, headers });
}

function trustedOrigin(request: NextRequest) {
  const configured = process.env.AVERIA_PARENT_VIEW_ORIGIN;
  const production = process.env.NODE_ENV === "production";
  if (production && !configured) throw new Denied(503);
  const trusted = configured || new URL(request.url).origin;
  const url = new URL(trusted);
  if (trusted !== url.origin || (url.protocol !== "https:" && (production || url.protocol !== "http:")))
    throw new Denied(503);
  return trusted;
}

export function parentApi(handler: (request: NextRequest) => Promise<NextResponse>) {
  return async (request: NextRequest) => {
    try {
      if (process.env.AVERIA_PARENT_VIEW_ENABLED !== "1") throw new Denied(404);
      const origin = request.headers.get("origin");
      const trusted = trustedOrigin(request);
      const mutation = request.method !== "GET" && request.method !== "HEAD";
      if ((mutation || origin !== null) && origin !== trusted) throw new Denied(403);
      const site = request.headers.get("sec-fetch-site");
      if (site === "cross-site" || site === "same-site") throw new Denied(403);
      if (mutation && request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json")
        throw new Denied(400);
      return await handler(request);
    } catch (error) {
      // Never pass SDK messages, identities, request bodies or credentials to clients or logs.
      const status = error instanceof Denied ? error.status : 503;
      return privateJson({ error: errors[status] }, status);
    }
  };
}

export async function bodyField(request: NextRequest, key: "code" | "classId") {
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || !Object.hasOwn(body, key)) throw new Denied(400);
  const value = (body as Record<string, unknown>)[key];
  if (typeof value !== "string") throw new Denied(400);
  return value;
}

export async function staffClass(request: NextRequest) {
  const user = await parentStore.staff();
  if (!user) throw new Denied(401);
  const classId = request.method === "GET" || request.method === "HEAD"
    ? request.nextUrl.searchParams.get("classId") : await bodyField(request, "classId");
  if (!classId || !CLASS_ID.test(classId)) throw new Denied(400);
  const room = await parentStore.staffRoom(user, classId);
  if (!room || room.id !== classId || !canAccessClass(user, room)) throw new Denied(403);
  return room.id;
}

// Separate domains: the link is never the cookie, the cookie is never the stored digest.
function viewerFromLink(code: string) {
  const classId = parseCredential(code);
  const viewerKey = createHash("sha256").update("averia:parent:viewer:v1\0").update(code).digest("base64url");
  return classId + "." + viewerKey;
}
function digest(viewer: string) {
  return createHash("sha256").update("averia:parent:grant:v1\0").update(viewer).digest("hex");
}

function parseCredential(value: string) {
  // Appwrite row IDs may contain dots. The final segment is always exactly 32 bytes.
  const split = value.lastIndexOf(".");
  const classId = value.slice(0, split);
  const key = value.slice(split + 1);
  if (split < 1 || !CLASS_ID.test(classId) || !/^[a-zA-Z0-9_-]{43}$/.test(key) ||
      Buffer.from(key, "base64url").toString("base64url") !== key) throw new Denied(401);
  return classId;
}

function active(grant: ParentGrant | null): grant is ParentGrant {
  if (!grant || !/^[a-f0-9]{64}$/.test(grant.digest)) return false;
  const start = Date.parse(grant.issuedAt);
  const end = Date.parse(grant.expiresAt);
  const now = Date.now();
  return end - start === LIFETIME && start <= now && now < end;
}

export async function summary(classId: string) {
  const grant = await parentStore.grant(classId);
  return active(grant) ? { issuedAt: grant.issuedAt, expiresAt: grant.expiresAt } : null;
}

export async function rotate(classId: string) {
  const code = classId + "." + randomBytes(32).toString("base64url");
  const now = Date.now();
  const issuedAt = new Date(now).toISOString();
  const expiresAt = new Date(now + LIFETIME).toISOString();
  await parentStore.replace(classId, { digest: digest(viewerFromLink(code)), issuedAt, expiresAt });
  return { path: "/parents#" + code, expiresAt };
}

async function validate(viewer: string) {
  const classId = parseCredential(viewer);
  const grant = await parentStore.grant(classId);
  if (!active(grant) || !timingSafeEqual(Buffer.from(grant.digest, "hex"), Buffer.from(digest(viewer), "hex")))
    throw new Denied(401);
  const room = await parentStore.room(classId);
  if (!room || room.id !== classId || room.deletedAt || !active(grant)) throw new Denied(401);
  return { room, expiresAt: grant.expiresAt };
}

export function currentViewer(request: NextRequest) {
  return validate(request.cookies.get(COOKIE)?.value ?? "");
}

function temporaryReadFailure(error: unknown) {
  if (error instanceof AppwriteException) return [408, 500, 502, 503, 504].includes(error.code);
  // Node's fetch exposes deadline expiry and transport errors directly.
  return (error instanceof DOMException && error.name === "TimeoutError") ||
    (error instanceof TypeError && error.message === "fetch failed");
}

async function validateExchange(viewer: string, signal: AbortSignal) {
  try {
    return await validate(viewer);
  } catch (error) {
    if (signal.aborted || !temporaryReadFailure(error)) throw error;
    await delay(150, undefined, { signal });
    // Start from the grant again; it may have expired or been revoked/rotated
    // while Appwrite was unavailable. The exchange performs no database writes.
    return validate(viewer);
  }
}

export async function exchange(request: NextRequest) {
  const viewer = viewerFromLink(await bodyField(request, "code"));
  const { room, expiresAt } = await validateExchange(viewer, request.signal);
  const response = privateJson({ classId: room.id, expiresAt });
  // Absolute expiry, not a fresh 7 days on every exchange. All reads also check milliseconds.
  response.cookies.set(COOKIE, viewer, {
    httpOnly: true, sameSite: "strict", path: "/api/parents", expires: new Date(expiresAt),
    secure: process.env.NODE_ENV === "production" || trustedOrigin(request).startsWith("https:"),
  });
  return response;
}
