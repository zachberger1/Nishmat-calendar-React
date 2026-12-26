import { readRevision, readState } from '@/lib/server/data';
import { json, notConfigured, serverError, isConfigured } from '@/lib/server/http';

export const dynamic = 'force-dynamic';

/** GET /api/state            -> full board state
 *  GET /api/state?for=teachers -> the same, with teacher-only events
 *  GET /api/state?only=rev   -> { revision } (cheap poll) */
export async function GET(req: Request) {
  if (!isConfigured()) return notConfigured();
  try {
    const q = new URL(req.url).searchParams;
    if (q.get('only') === 'rev') return json({ revision: await readRevision() });
    return json(await readState(q.get('for') === 'teachers'));
  } catch (e) {
    return serverError(e);
  }
}
