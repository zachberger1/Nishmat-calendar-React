import { isAdmin, unauthorized } from '@/lib/server/auth';
import { db, MEDIA_BUCKET } from '@/lib/server/supabase';
import { isConfigured, json, notConfigured, serverError } from '@/lib/server/http';

export const dynamic = 'force-dynamic';

const ALLOWED: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
};
const MAX_BYTES = 50 * 1024 * 1024;

/** POST multipart/form-data { file } -> { url, path } (Supabase Storage, public bucket) */
export async function POST(req: Request) {
  if (!isConfigured()) return notConfigured();
  if (!(await isAdmin())) return unauthorized();
  try {
    const form = await req.formData();
    const file = form.get('file');
    if (!(file instanceof File)) return json({ error: 'לא נשלח קובץ' }, 400);
    const ext = ALLOWED[file.type];
    if (!ext) return json({ error: 'סוג קובץ לא נתמך (תמונה JPG/PNG/WEBP/GIF או וידאו MP4/WEBM)' }, 400);
    if (file.size > MAX_BYTES) return json({ error: 'הקובץ גדול מ-50MB' }, 400);
    const folder = file.type.startsWith('video/') ? 'videos' : 'images';
    const path = `${folder}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const sb = db();
    const { error } = await sb.storage.from(MEDIA_BUCKET).upload(path, file, { contentType: file.type, upsert: false, cacheControl: '31536000' });
    if (error) throw new Error(error.message);
    const { data } = sb.storage.from(MEDIA_BUCKET).getPublicUrl(path);
    return json({ ok: true, url: data.publicUrl, path });
  } catch (e) {
    return serverError(e);
  }
}

/** DELETE ?path=images/xyz.jpg */
export async function DELETE(req: Request) {
  if (!isConfigured()) return notConfigured();
  if (!(await isAdmin())) return unauthorized();
  try {
    const path = new URL(req.url).searchParams.get('path') || '';
    if (!/^(images|videos)\/[\w.-]+$/.test(path)) return json({ error: 'נתיב לא תקין' }, 400);
    const { error } = await db().storage.from(MEDIA_BUCKET).remove([path]);
    if (error) throw new Error(error.message);
    return json({ ok: true });
  } catch (e) {
    return serverError(e);
  }
}
