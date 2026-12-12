import { NextResponse } from "next/server";
import { AppwriteException } from "node-appwrite";
import { DATABASE_ID, ID, TABLES, tablesDb, withRetry } from "@/lib/server/appwrite";
import { AuthError, requireUser } from "@/lib/server/session";
import { canManageSnapshot, getClassData } from "@/lib/server/repository";
import { parseUpload, UploadError } from "@/lib/server/upload";

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const ids = new URL(request.url).searchParams.getAll("classId");
    if (ids.length > 1 || (ids.length === 1 && !ids[0].trim())) {
      return NextResponse.json({ error: "Некорректный класс." }, { status: 400 });
    }
    const { classes, snapshots } = await getClassData(user, ids[0]);
    if (ids.length && !classes.length) {
      return NextResponse.json({ error: "Класс не найден." }, { status: 404 });
    }
    return NextResponse.json({ snapshots });
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    throw e;
  }
}

/**
 * The file is parsed and re-computed on the server, so the stored payload always
 * matches the arithmetic the dashboard shows. `?preview=1` only parses and returns
 * the numbers without writing anything.
 */
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const form = await request.formData();
    const file = form.get("file");
    const classId = String(form.get("classId") ?? "");
    const preview = new URL(request.url).searchParams.get("preview") === "1";

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Файл не передан." }, { status: 400 });
    }

    const result = await parseUpload(classId, file, user);

    if (preview) {
      return NextResponse.json({
        payload: result.payload,
        fileName: result.fileName,
        dataDate: result.dataDate,
        warnings: result.warnings,
      });
    }

    // The row id is generated once and reused across retries: if the first
    // attempt reached the database but its response was lost, the retry hits
    // the same row instead of creating a second copy of the same slice.
    const rowId = ID.unique();
    try {
      await withRetry(() =>
        tablesDb().createRow({
          databaseId: DATABASE_ID,
          tableId: TABLES.snapshots,
          rowId,
          data: {
            classId,
            fileName: result.fileName,
            dataDate: result.dataDate,
            periodStart: result.payload.periodStart ?? "",
            uploadedAt: new Date().toISOString(),
            uploadedBy: user.id,
            students: result.payload.kpis.students,
            avg: result.payload.kpis.avg,
            payload: JSON.stringify(result.payload),
          },
        }),
      );
    } catch (e) {
      const alreadyStored =
        e instanceof AppwriteException && e.code === 409;
      if (!alreadyStored) throw e;
    }

    return NextResponse.json({
      snapshot: { classId, fileName: result.fileName, dataDate: result.dataDate },
      warnings: result.warnings,
    });
  } catch (e) {
    if (e instanceof UploadError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    throw e;
  }
}

/** Soft-delete and restore of a snapshot. */
export async function PATCH(request: Request) {
  try {
    const user = await requireUser();
    let body: { id?: string; deletedAt?: string | null };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Некорректный запрос." }, { status: 400 });
    }
    if (typeof body?.id !== "string" || !body.id) {
      return NextResponse.json({ error: "Не указан срез." }, { status: 400 });
    }
    if (body.deletedAt !== null && (typeof body.deletedAt !== "string" || !Number.isFinite(Date.parse(body.deletedAt)))) {
      return NextResponse.json({ error: "Некорректная дата удаления." }, { status: 400 });
    }
    if (!await canManageSnapshot(user, body.id)) {
      return NextResponse.json({ error: "Срез не найден." }, { status: 404 });
    }

    await tablesDb().updateRow({
      databaseId: DATABASE_ID,
      tableId: TABLES.snapshots,
      rowId: body.id,
      data: { deletedAt: body.deletedAt },
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    throw e;
  }
}
