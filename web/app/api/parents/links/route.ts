import { parentApi, privateJson, rotate, staffClass, summary } from "@/lib/server/parent-access";
import { parentStore } from "@/lib/server/parent-repository";

export const GET = parentApi(async (request) => privateJson(await summary(await staffClass(request))));
export const POST = parentApi(async (request) => privateJson(await rotate(await staffClass(request))));
export const DELETE = parentApi(async (request) => {
  await parentStore.revoke(await staffClass(request));
  return privateJson({ ok: true });
});
