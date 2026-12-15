import { isAdmin, unauthorized } from '@/lib/server/auth';
import { deleteSlides, readRevision, upsertSlides } from '@/lib/server/data';
import { isConfigured, json, notConfigured, readJson, serverError } from '@/lib/server/http';

export const dynamic = 'force-dynamic';

/** POST { upsert?: Slide[], delete?: string[] } */
export async function POST(req: Request) {
  if (!isConfigured()) return notConfigured();
  if (!(await isAdmin())) return unauthorized();
  try {
    const body = await readJson(req, 8_000_000);
    const up = Array.isArray(body.upsert) ? body.upsert.slice(0, 300) : [];
    const del = Array.isArray(body.delete) ? body.delete.slice(0, 300) : [];
    const deleted = await deleteSlides(del);
    const saved = await upsertSlides(up);
    return json({ ok: true, saved, deleted, revision: await readRevision() });
  } catch (e) {
    return serverError(e);
  }
}
