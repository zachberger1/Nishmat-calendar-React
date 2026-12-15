import { readRevision, readState } from '@/lib/server/data';
import { json, notConfigured, serverError, isConfigured } from '@/lib/server/http';

export const dynamic = 'force-dynamic';

/** GET /api/state            -> full board state
 *  GET /api/state?only=rev   -> { revision } (cheap poll) */
export async function GET(req: Request) {
  if (!isConfigured()) return notConfigured();
  try {
    const only = new URL(req.url).searchParams.get('only');
    if (only === 'rev') return json({ revision: await readRevision() });
    return json(await readState());
  } catch (e) {
    return serverError(e);
  }
}
