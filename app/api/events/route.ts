import { isAdmin, unauthorized } from '@/lib/server/auth';
import { deleteEvents, readRevision, upsertEvents } from '@/lib/server/data';
import { isConfigured, json, notConfigured, readJson, serverError } from '@/lib/server/http';

export const dynamic = 'force-dynamic';

/** POST { upsert?: CalendarEvent[], delete?: string[] } */
export async function POST(req: Request) {
  if (!isConfigured()) return notConfigured();
  if (!(await isAdmin())) return unauthorized();
  try {
    const body = await readJson(req);
    const up = Array.isArray(body.upsert) ? body.upsert.slice(0, 2000) : [];
    const del = Array.isArray(body.delete) ? body.delete.slice(0, 2000) : [];
    const deleted = await deleteEvents(del);
    const saved = await upsertEvents(up);
    return json({ ok: true, saved, deleted, revision: await readRevision() });
  } catch (e) {
    return serverError(e);
  }
}
