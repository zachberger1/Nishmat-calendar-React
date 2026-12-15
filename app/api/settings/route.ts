import { isAdmin, unauthorized } from '@/lib/server/auth';
import { patchSetting, readRevision } from '@/lib/server/data';
import { isConfigured, json, notConfigured, readJson, serverError } from '@/lib/server/http';

export const dynamic = 'force-dynamic';

/** POST { patches: [{ key, value, replace? }] }
 *  Object settings are merged field-by-field unless replace is true. */
export async function POST(req: Request) {
  if (!isConfigured()) return notConfigured();
  if (!(await isAdmin())) return unauthorized();
  try {
    const body = await readJson(req, 4_000_000);
    const patches = Array.isArray(body.patches) ? body.patches.slice(0, 20) : [];
    const out: Record<string, unknown> = {};
    for (const p of patches) {
      if (!p || typeof p !== 'object') continue;
      const { key, value, replace } = p as { key: string; value: unknown; replace?: boolean };
      out[key] = await patchSetting(key, value, !!replace);
    }
    return json({ ok: true, values: out, revision: await readRevision() });
  } catch (e) {
    if (e instanceof Error && /Unknown setting|must be an object|too large/.test(e.message)) return json({ error: e.message }, 400);
    return serverError(e);
  }
}
