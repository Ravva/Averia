import { currentViewer, exchange, parentApi, privateJson } from "@/lib/server/parent-access";

export const POST = parentApi(exchange);

export const GET = parentApi(async (request) => {
  const { room, expiresAt } = await currentViewer(request);
  return privateJson({ classId: room.id, expiresAt });
});
