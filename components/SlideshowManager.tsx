'use client';

import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  ChevronsDown,
  ChevronsUp,
  Clock,
  Copy,
  Eye,
  Globe,
  Image as ImageIcon,
  LoaderCircle,
  Palette,
  Play,
  Square,
  Trash2,
  Upload,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { CustomSlideDesign, Slide } from '@/lib/types';
import type { SlideshowConfig } from '@/lib/theme';
import { POSTER_TEMPLATES, POSTER_THEMES, youtubeId } from '@/lib/slides';
import { newId, uploadMedia } from '@/lib/client/useCalendar';
import PosterSlide from './PosterSlide';

type AddTab = 'poster' | 'media' | 'live';
const DAYS = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
const SLIDE_TRANSITIONS: [string, string][] = [
  ['default', 'אנימציה: כללית'],
  ['auto', 'מעורב אוטומטי'],
  ['fade', 'עמעום חלק'],
  ['slide', 'החלקה אופקית'],
  ['zoom3d', 'זום עומק 3D'],
  ['curtain', 'פתיחת מסך'],
  ['flip', 'היפוך 3D'],
  ['wipe', 'חשיפת אור'],
  ['kenburns', 'קן־ברנס חי'],
];
const GLOBAL_TRANSITIONS: [string, string][] = [
  ['fade', 'עמעום חלק ומהיר (מומלץ)'],
  ['slide', 'החלקה אופקית חלקה'],
  ['slide_up', 'עלייה מלמטה'],
  ['zoom3d', 'זום עומק 3D יוקרתי'],
  ['wipe', 'חשיפת אור חלקה'],
  ['curtain', 'פתיחת מסך מלכותית'],
  ['flip', 'היפוך תלת־ממד'],
  ['kenburns', 'קן־ברנס חי'],
  ['auto', 'מעורב אוטומטי (מגוון)'],
];
const SCOPE_LABEL: Record<string, string> = { current_month: 'החודש הנוכחי', next_month: 'החודש הבא', upcoming_weeks: 'שבועות קרובים (שני חודשים)' };

function typeIcon(s: Slide) {
  const c = 'w-4 h-4';
  if (s.type === 'video') return <Video className={c} />;
  if (s.type === 'website') return <Globe className={c} />;
  if (s.type === 'live_calendar') return <CalendarDays className={c} />;
  if (s.type === 'custom_slide') return <Palette className={c} />;
  return <ImageIcon className={c} />;
}

function Thumb({ s, logoUrl }: { s: Slide; logoUrl?: string }) {
  if (s.type === 'custom_slide' && s.customSlideData) return <PosterSlide design={s.customSlideData} thumbnailMode logoUrl={logoUrl} />;
  if (s.type === 'image' && s.imageDataUrl)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={s.imageDataUrl} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />;
  if (s.type === 'video') {
    const yt = youtubeId(s.videoUrl || '');
    if (yt)
      // eslint-disable-next-line @next/next/no-img-element
      return <img src={`https://i.ytimg.com/vi/${yt}/mqdefault.jpg`} alt="" className="w-full h-full object-cover" />;
    return <video src={s.videoUrl} muted preload="metadata" className="w-full h-full object-cover" />;
  }
  return (
    <div className={`w-full h-full flex flex-col items-center justify-center gap-0.5 text-[9px] font-bold ${s.type === 'live_calendar' ? 'bg-blue-50 text-blue-800' : 'bg-slate-100 text-slate-600'}`}>
      {typeIcon(s)}
      {s.type === 'live_calendar' ? SCOPE_LABEL[s.calendarScope || 'current_month'] : 'אתר'}
    </div>
  );
}

export default function SlideshowManager({
  slides,
  config,
  isSlideshowActiveNow,
  logoUrl,
  onSaveSlides,
  onDeleteSlide,
  onPatchConfig,
  onPreview,
  onBroadcastStartAll,
  onBroadcastStopAll,
  onError,
  onToast,
  view = 'slides',
  onOpenPoster,
}: {
  slides: Slide[];
  config: SlideshowConfig;
  isSlideshowActiveNow: boolean;
  logoUrl?: string;
  onSaveSlides: (s: Slide[]) => void;
  onDeleteSlide: (id: string) => void;
  onPatchConfig: (p: Partial<SlideshowConfig>) => void;
  onPreview: (slideId?: string) => void;
  onBroadcastStartAll: () => void;
  onBroadcastStopAll: () => void;
  onError: (m: string) => void;
  onToast: (m: string) => void;
  view?: 'slides' | 'poster';
  onOpenPoster: () => void;
}) {
  const [addTab, setAddTab] = useState<AddTab>('media');
  const [design, setDesign] = useState<CustomSlideDesign>({ ...POSTER_TEMPLATES[0].defaultDesign });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [busyText, setBusyText] = useState('');
  const [caption, setCaption] = useState('');
  const [links, setLinks] = useState('');
  const [siteUrl, setSiteUrl] = useState('');
  const [siteTitle, setSiteTitle] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const bgRef = useRef<HTMLInputElement>(null);

  const sorted = [...slides].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  const enabledCount = sorted.filter((s) => s.enabled !== false).length;
  const nextOrder = () => (sorted.length ? Math.max(...sorted.map((s) => s.sortOrder ?? 0)) + 10 : 10);

  const add = (partial: Omit<Slide, 'id' | 'sortOrder'>[]) => {
    let o = nextOrder();
    const list: Slide[] = partial.map((p) => ({ enabled: true, fitMode: 'contain' as const, ...p, id: newId('slide'), sortOrder: (o += 10) }));
    onSaveSlides(list);
    onToast(list.length === 1 ? 'השקופית נוספה ונשמרה בכל המסכים!' : `${list.length} שקופיות נוספו ונשמרו בכל המסכים!`);
  };
  const update = (s: Slide, patch: Partial<Slide>) => onSaveSlides([{ ...s, ...patch }]);

  const reorder = (id: string, to: number) => {
    const list = sorted.filter((s) => s.id !== id);
    const item = sorted.find((s) => s.id === id);
    if (!item) return;
    list.splice(Math.max(0, Math.min(list.length, to)), 0, item);
    onSaveSlides(list.map((s, k) => ({ ...s, sortOrder: (k + 1) * 10 })));
  };

  const uploadFiles = async (files: FileList | File[] | null) => {
    const arr = Array.from(files || []);
    if (!arr.length) return;
    const decks = arr.filter((f) => /\.(pptx|ppsx|potx|ppt)$/i.test(f.name));
    const media = arr.filter((f) => f.type.startsWith('image/') || f.type.startsWith('video/'));
    if (!media.length && !decks.length) return;
    setBusy(true);
    const created: Omit<Slide, 'id' | 'sortOrder'>[] = [];
    for (const deck of decks) {
      const name = deck.name.replace(/\.[^.]+$/, '');
      try {
        const { pptxToImages } = await import('@/lib/pptx');
        const pages = await pptxToImages(deck, (d, t) => setBusyText(`ממיר את "${name}": שקופית ${Math.min(d + 1, t)} מתוך ${t}...`));
        for (let k = 0; k < pages.length; k++) {
          setBusyText(`שומר שקופית ${k + 1} מתוך ${pages.length}...`);
          const url = await uploadMedia(new File([pages[k].blob], `${name.replace(/[^\w\u0590-\u05FF-]+/g, '_')}_${k + 1}.jpg`, { type: 'image/jpeg' }));
          created.push({ type: 'image', imageDataUrl: url, title: caption.trim(), subtitle: pages[k].title ? `${name} – ${pages[k].title}` : `${name} (${k + 1})`, fitMode: 'contain' });
        }
      } catch (e) {
        onError(`${deck.name}: ${e instanceof Error ? e.message : 'ייבוא המצגת נכשל'}`);
      }
    }
    setBusyText('');
    for (const f of media) {
      try {
        const url = await uploadMedia(f);
        created.push(f.type.startsWith('video/') ? { type: 'video', videoUrl: url, videoMuted: true, title: caption.trim() } : { type: 'image', imageDataUrl: url, title: caption.trim() });
      } catch (e) {
        onError(`${f.name}: ${e instanceof Error ? e.message : 'ההעלאה נכשלה'}`);
      }
    }
    setBusy(false);
    if (created.length) add(created);
  };

  const addLinks = () => {
    const urls = links
      .split(/\s+/)
      .map((u) => u.trim())
      .filter((u) => /^https?:\/\//i.test(u));
    if (!urls.length) {
      onError('לא נמצאו קישורים תקינים (צריכים להתחיל ב-https://)');
      return;
    }
    add(
      urls.map((u) =>
        youtubeId(u) || /\.(mp4|webm|mov)(\?|$)/i.test(u) ? { type: 'video', videoUrl: u, videoMuted: true, title: caption.trim() } : { type: 'image', imageDataUrl: u, title: caption.trim() },
      ),
    );
    setLinks('');
  };

  const savePoster = () => {
    if (!design.title.trim() && !design.subtitle.trim() && !design.bodyLines.some((l) => l.trim())) {
      onError('נא למלא לפחות כותרת אחת לכרזה');
      return;
    }
    if (editingId) {
      const s = sorted.find((x) => x.id === editingId);
      if (s) update(s, { customSlideData: design, title: design.title });
      setEditingId(null);
      onToast('השקופית עודכנה ונשמרה בכל המסכים!');
    } else add([{ type: 'custom_slide', customSlideData: design, title: design.title }]);
  };

  const uploadBg = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    try {
      const url = await uploadMedia(f);
      setDesign((d) => ({ ...d, bgImageUrl: url }));
    } catch (e) {
      onError(e instanceof Error ? e.message : 'ההעלאה נכשלה');
    } finally {
      setBusy(false);
    }
  };

  const mask = (config.scheduleDaysMask || '1111110').padEnd(7, '0').slice(0, 7).split('');

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap rounded-2xl bg-slate-900 text-white p-3">
        <div className="text-sm font-extrabold flex items-center gap-2">
          {isSlideshowActiveNow ? <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" /> : <span className="w-2.5 h-2.5 rounded-full bg-slate-500" />}
          {enabledCount} שקופיות פעילות מתוך {sorted.length}
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <button type="button" disabled={!enabledCount} onClick={() => onPreview()} title="מציג את המצגת אך ורק במסך שלך (ללא הפעלה במסכי הישיבה)" className="h-9 px-3 rounded-xl bg-white/15 hover:bg-white/25 disabled:opacity-40 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
            <Eye className="w-4 h-4" />
            הצג רק לי
          </button>
          <button type="button" disabled={!enabledCount} onClick={onBroadcastStartAll} title="הפעל את השקופיות המסומנות (✓) בכל המסכים והטלוויזיות בישיבה" className="h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer">
            <Play className="w-3.5 h-3.5 fill-current" />
            שדר לכל המסכים
          </button>
          {isSlideshowActiveNow && (
            <button type="button" onClick={onBroadcastStopAll} title="עצור וסגור את המצגת בכל המסכים והטלוויזיות" className="h-9 px-3 rounded-xl bg-red-600 hover:bg-red-700 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer">
              <Square className="w-3.5 h-3.5 fill-current" />
              עצור בכל המסכים
            </button>
          )}
        </div>
      </div>

      {view === 'poster' ? (
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        {(
          <div className="p-3 grid gap-3 lg:grid-cols-2">
            <div className="space-y-2">
              {editingId && (
                <div className="flex items-center justify-between gap-2 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-[11px] font-bold text-amber-900">
                  מצב עריכת כרזה קיימת — שמירה תעדכן את השקופית מיד בכל המסכים
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setDesign({ ...POSTER_TEMPLATES[0].defaultDesign });
                    }}
                    className="underline cursor-pointer"
                  >
                    בטל עריכה
                  </button>
                </div>
              )}
              <div className="text-[11px] font-bold text-slate-600 flex items-center justify-between">
                <span>תצוגה מקדימה חיה (16:9 מסך מלא)</span>
                <span className="text-emerald-700">מתעדכן תוך כדי הקלדה</span>
              </div>
              <div className="aspect-video rounded-xl overflow-hidden border border-slate-300 shadow-sm">
                <PosterSlide design={design} compactPreview logoUrl={logoUrl} />
              </div>
              <span className="block text-[11px] font-bold text-slate-600">תבניות מוכנות לישיבה (לחיצה ממלאת דוגמה):</span>
              <div className="flex flex-wrap gap-1">
                {POSTER_TEMPLATES.map((t) => (
                  <button key={t.id} type="button" onClick={() => setDesign({ ...t.defaultDesign, bgImageUrl: design.bgImageUrl })} className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${design.templateId === t.id ? 'bg-slate-900 text-white border-slate-900' : 'bg-white border-slate-200 hover:bg-slate-50'}`}>
                    {t.label}
                  </button>
                ))}
              </div>
              <span className="block text-[11px] font-bold text-slate-600">ערכת צבעי רקע:</span>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(POSTER_THEMES).map(([k, th]) => (
                  <button key={k} type="button" title={th.label} onClick={() => setDesign((d) => ({ ...d, bgTheme: k }))} style={{ background: th.bgCss }} className={`w-9 h-9 rounded-lg border-2 cursor-pointer ${design.bgTheme === k ? 'border-blue-600 ring-2 ring-blue-200' : 'border-white shadow'}`} />
                ))}
              </div>
            </div>
            <div className="space-y-2 text-xs">
              <label className="block font-bold text-slate-700">
                פתיח עליון (תגית):
                <input value={design.badgeText} onChange={(e) => setDesign((d) => ({ ...d, badgeText: e.target.value }))} placeholder="הודעה חשובה / מזל טוב..." className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-medium" />
              </label>
              <label className="block font-bold text-slate-700">
                כותרת מרכזית גדולה:
                <input value={design.title} onChange={(e) => setDesign((d) => ({ ...d, title: e.target.value }))} placeholder="כותרת השקופית..." className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-bold" />
              </label>
              <label className="block font-bold text-slate-700">
                תת־כותרת (אופציונלי):
                <input value={design.subtitle} onChange={(e) => setDesign((d) => ({ ...d, subtitle: e.target.value }))} placeholder="פירוט קצר מתחת לכותרת..." className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-medium" />
              </label>
              <label className="block font-bold text-slate-700">
                שורות תוכן (כל שורה בחלונית היא סעיף בכרזה):
                <textarea rows={4} value={design.bodyLines.join('\n')} onChange={(e) => setDesign((d) => ({ ...d, bodyLines: e.target.value.split('\n') }))} placeholder="כתוב כל שורה בשורה נפרדת..." className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-medium" />
              </label>
              <label className="block font-bold text-slate-700">
                חתימה תחתונה:
                <input value={design.footerText} onChange={(e) => setDesign((d) => ({ ...d, footerText: e.target.value }))} placeholder="ישיבת נשמת התורה..." className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-medium" />
              </label>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-slate-700">גודל גופן בכרזה:</span>
                <input type="range" min={70} max={140} step={5} value={design.fontScalePercent} onChange={(e) => setDesign((d) => ({ ...d, fontScalePercent: Number(e.target.value) }))} className="flex-1" />
                <span className="tabular-nums font-bold w-10">{design.fontScalePercent}%</span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={design.showLogo} onChange={(e) => setDesign((d) => ({ ...d, showLogo: e.target.checked }))} />
                  לוגו הישיבה
                </label>
                <input ref={bgRef} type="file" accept="image/*" className="hidden" onChange={(e) => uploadBg(e.target.files?.[0])} />
                <button type="button" onClick={() => bgRef.current?.click()} className="h-8 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 font-bold inline-flex items-center gap-1 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  תמונת רקע
                </button>
                {design.bgImageUrl && (
                  <button type="button" onClick={() => setDesign((d) => ({ ...d, bgImageUrl: undefined }))} className="h-8 px-2.5 rounded-lg text-red-700 bg-red-50 hover:bg-red-100 font-bold cursor-pointer">
                    הסר רקע
                  </button>
                )}
              </div>
              <button type="button" disabled={busy} onClick={savePoster} className="w-full min-h-[42px] rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-extrabold cursor-pointer">
                {editingId ? 'שמור שינויים בכרזה' : 'צור והוסף למצגת'}
              </button>
            </div>
          </div>
        )}
      </div>
      ) : (
      <>
      {/* Slide list */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs font-extrabold text-slate-800">מה יוצג במצגת:</span>
          <div className="flex gap-1">
            <button type="button" onClick={() => onSaveSlides(sorted.map((s) => ({ ...s, enabled: true })))} className="h-7 px-2.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[11px] font-bold text-emerald-800 cursor-pointer">
              סמן הכל ✓
            </button>
            <button type="button" onClick={() => onSaveSlides(sorted.map((s) => ({ ...s, enabled: false })))} className="h-7 px-2.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-700 cursor-pointer">
              בטל הכל ✕
            </button>
          </div>
        </div>
        {sorted.length === 0 && <p className="text-xs text-slate-500 font-medium py-4 text-center">אין עדיין שקופיות. הוסיפו כרזה, תמונה או לוח חי למעלה.</p>}
        <ul className="space-y-1.5">
          {sorted.map((s, k) => {
            const on = s.enabled !== false;
            return (
              <li key={s.id} className={`flex items-center gap-2 rounded-xl border p-1.5 ${on ? 'border-slate-200 bg-white' : 'border-slate-200 bg-slate-50 opacity-70'}`}>
                <div className="flex flex-col items-center shrink-0">
                  <button type="button" onClick={() => reorder(s.id, 0)} title="העבר ישר להתחלה (ראשון)" className="text-slate-400 hover:text-slate-800 cursor-pointer">
                    <ChevronsUp className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" onClick={() => reorder(s.id, k - 1)} title="הזז שלב אחד למעלה" className="text-slate-400 hover:text-slate-800 cursor-pointer">
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-[10px] font-extrabold tabular-nums text-slate-600">{k + 1}</span>
                  <button type="button" onClick={() => reorder(s.id, k + 1)} title="הזז שלב אחד למטה" className="text-slate-400 hover:text-slate-800 cursor-pointer">
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" onClick={() => reorder(s.id, sorted.length)} title="העבר ישר לסוף (אחרון)" className="text-slate-400 hover:text-slate-800 cursor-pointer">
                    <ChevronsDown className="w-3.5 h-3.5" />
                  </button>
                </div>
                <button type="button" onClick={() => onPreview(s.id)} title="לחץ להצגת שקופית זו עכשיו לעצמך בלבד" className="w-28 aspect-video rounded-lg overflow-hidden border border-slate-200 shrink-0 bg-slate-100 cursor-pointer">
                  <Thumb s={s} logoUrl={logoUrl} />
                </button>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center gap-1">
                    <span className="text-slate-500 shrink-0">{typeIcon(s)}</span>
                    {s.type === 'live_calendar' ? (
                      <select value={s.calendarScope || 'current_month'} onChange={(e) => update(s, { calendarScope: e.target.value as Slide['calendarScope'] })} className="h-7 rounded-lg border border-slate-200 text-xs font-bold px-1.5">
                        {Object.entries(SCOPE_LABEL).map(([v, l]) => (
                          <option key={v} value={v}>
                            {l}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input defaultValue={s.title || ''} key={`t-${s.id}-${s.title}`} onBlur={(e) => e.target.value !== (s.title || '') && update(s, { title: e.target.value })} placeholder="ללא שם / ללא כיתוב (אופציונלי)..." className="flex-1 min-w-0 h-7 rounded-lg border border-slate-200 px-2 text-xs font-bold" />
                    )}
                  </div>
                  <div className="flex items-center gap-1 flex-wrap">
                    {s.type === 'video' && (
                      <label className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 cursor-pointer" title="הסרטון יוצג עד סופו, בלי קשר לזמן ההצגה">
                        <input type="checkbox" checked={s.videoPlayFull !== false} onChange={(e) => update(s, { videoPlayFull: e.target.checked })} />
                        עד סוף הסרטון
                      </label>
                    )}
                    {!(s.type === 'video' && s.videoPlayFull !== false) && (
                    <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-slate-600" title="זמן הצגה בשניות">
                      <Clock className="w-3 h-3" />
                      <input type="number" min={3} max={3600} defaultValue={s.durationSeconds || config.defaultDurationSeconds} key={`d-${s.id}-${s.durationSeconds}`} onBlur={(e) => update(s, { durationSeconds: Math.max(3, Math.min(3600, Number(e.target.value) || 10)) })} className="w-12 h-6 rounded border border-slate-200 px-1 text-[11px] tabular-nums" />
                    </span>
                    )}
                    <select value={s.transitionEffect || 'default'} onChange={(e) => update(s, { transitionEffect: e.target.value })} className="h-6 rounded border border-slate-200 text-[11px] font-bold px-1">
                      {SLIDE_TRANSITIONS.map(([v, l]) => (
                        <option key={v} value={v}>
                          {l}
                        </option>
                      ))}
                    </select>
                    {s.type === 'video' && (
                      <button type="button" onClick={() => update(s, { videoMuted: s.videoMuted === false })} className="h-6 px-1.5 rounded border border-slate-200 text-[11px] font-bold inline-flex items-center gap-0.5 cursor-pointer">
                        {s.videoMuted === false ? <Volume2 className="w-3 h-3 text-emerald-600" /> : <VolumeX className="w-3 h-3 text-amber-600" />}
                        {s.videoMuted === false ? 'קול' : 'מושתק'}
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex flex-col gap-1 shrink-0">
                  <button type="button" onClick={() => update(s, { enabled: !on })} title={on ? 'פעיל — יוצג במצגת (✓)' : 'כבוי — לא יוצג במצגת (✕)'} className={`h-7 px-2 rounded-lg text-[11px] font-extrabold cursor-pointer ${on ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>
                    {on ? 'פעיל' : 'מוסתר'}
                  </button>
                  {s.type === 'custom_slide' && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenPoster();
                        setEditingId(s.id);
                        setDesign({ ...(s.customSlideData || POSTER_TEMPLATES[0].defaultDesign) });
                      }}
                      title="ערוך את הטקסט, הצבעים והעיצוב של כרזה זו"
                      className="h-7 px-2 rounded-lg bg-blue-50 text-blue-800 text-[11px] font-bold cursor-pointer"
                    >
                      ערוך כרזה
                    </button>
                  )}
                  <div className="flex gap-1">
                    <button type="button" onClick={() => {
                        const { id: _id, sortOrder: _so, ...rest } = s;
                        void _id;
                        void _so;
                        add([rest]);
                      }} title="שכפל שקופית" className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer">
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => onDeleteSlide(s.id)} title="מחק שקופית" className="w-7 h-7 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 flex items-center justify-center cursor-pointer">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Add slides */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 border-b border-slate-200">
          {(
            [
              ['poster', '+ כרזה מעוצבת'],
              ['media', 'תמונה / וידאו'],
              ['live', 'לוח חי / אתר'],
            ] as [AddTab, string][]
          ).map(([k, l]) => (
            <button key={k} type="button" onClick={() => (k === 'poster' ? onOpenPoster() : setAddTab(k))} className={`min-h-[38px] rounded-lg text-xs font-extrabold cursor-pointer ${addTab === k ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'}`}>
              {l}
            </button>
          ))}
        </div>
        {addTab === 'media' && (
          <div className="p-3 space-y-3">
            <div
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                uploadFiles(e.dataTransfer.files);
              }}
              className={`rounded-2xl border-2 border-dashed p-6 text-center cursor-pointer transition-colors ${dragOver ? 'border-blue-600 bg-blue-50' : 'border-slate-300 hover:border-blue-500 bg-slate-50'}`}
            >
              {busy ? <LoaderCircle className="w-6 h-6 mx-auto animate-spin text-blue-600" /> : <Upload className="w-6 h-6 mx-auto text-slate-500" />}
              <p className="text-xs font-bold text-slate-700 mt-2">גררו לכאן תמונות, סרטונים או מצגת PowerPoint (.pptx) — כל קובץ יישמר אוטומטית בשרת להקרנה בכל המסכים.</p>
              <input ref={fileRef} type="file" multiple accept="image/*,video/mp4,video/webm,.pptx,.ppsx,.potx,application/vnd.openxmlformats-officedocument.presentationml.presentation" className="hidden" onChange={(e) => uploadFiles(e.target.files)} />
            </div>
            <input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="כיתוב משותף לקבצים שתעלו עכשיו (לא חובה — השאר ריק להצגה נקייה)..." className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm" />
            <label className="block text-xs font-bold text-slate-700">
              או הדבקת קישורים מרובים (קישור אחד או הרבה קישורים — כל קישור בשורה, ללא צורך בשם):
              <textarea rows={3} dir="ltr" value={links} onChange={(e) => setLinks(e.target.value)} placeholder="https://..." className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono" />
            </label>
            <button type="button" onClick={addLinks} disabled={!links.trim()} className="h-9 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-extrabold cursor-pointer">
              הוסף קישורים
            </button>
          </div>
        )}

        {addTab === 'live' && (
          <div className="p-3 space-y-3">
            <p className="text-xs font-bold text-slate-600">בחרו איזה סוג לוח שנה להציג בתור שקופית דינמית בסבב המצגת.</p>
            <div className="grid sm:grid-cols-3 gap-2">
              {(
                [
                  ['current_month', 'לוח החודש הנוכחי', 'מציג את כל ימי החודש הנוכחי עם זמני היום, אירועים והכרוז החי.'],
                  ['next_month', 'לוח החודש הבא', 'שקופית לוח של החודש העברי הבא בסיבוב — מושלם להיערכות למועדים ואירועים.'],
                  ['upcoming_weeks', 'תצוגת 4 שבועות חכמה', 'מציג כ-4 שבועות: שבועיים מהחודש הנוכחי ושבועיים מהחודש הבא.'],
                ] as [NonNullable<Slide['calendarScope']>, string, string][]
              ).map(([scope, t, d]) => (
                <button key={scope} type="button" onClick={() => add([{ type: 'live_calendar', calendarScope: scope, title: '' }])} className="text-right rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 p-3 cursor-pointer">
                  <CalendarDays className="w-5 h-5 text-blue-700 mb-1" />
                  <div className="text-sm font-extrabold text-slate-900">{t}</div>
                  <p className="text-[11px] text-slate-600 font-medium leading-snug mt-0.5">{d}</p>
                </button>
              ))}
            </div>
            <div className="rounded-xl border border-slate-200 p-3 space-y-2">
              <div className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                <Globe className="w-4 h-4 text-sky-600" />
                אתר אינטרנט חי
              </div>
              <input dir="ltr" value={siteUrl} onChange={(e) => setSiteUrl(e.target.value)} placeholder="https://example.com" className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono" />
              <input value={siteTitle} onChange={(e) => setSiteTitle(e.target.value)} placeholder="שם האתר (אופציונלי — לא חובה)..." className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm" />
              <button
                type="button"
                disabled={!/^https?:\/\//i.test(siteUrl.trim())}
                onClick={() => {
                  add([{ type: 'website', websiteUrl: siteUrl.trim(), title: siteTitle.trim() }]);
                  setSiteUrl('');
                  setSiteTitle('');
                }}
                className="h-9 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-40 text-white text-xs font-extrabold cursor-pointer"
              >
                הוסף אתר למצגת
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Timing and schedule */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3 space-y-3 text-xs">
        <div className="font-extrabold text-slate-800">אנימציות ותזמון</div>
        <label className="flex items-center gap-2 flex-wrap font-bold text-slate-700">
          מעבר בין שקופיות:
          <select value={config.transitionEffect} onChange={(e) => onPatchConfig({ transitionEffect: e.target.value })} className="h-8 rounded-lg border border-slate-300 px-2 font-bold">
            {GLOBAL_TRANSITIONS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-2 flex-wrap font-bold text-slate-700">
          זמן ברירת מחדל:
          <input type="number" min={3} max={600} value={config.defaultDurationSeconds} onChange={(e) => onPatchConfig({ defaultDurationSeconds: Math.max(3, Math.min(3600, Number(e.target.value) || 10)) })} className="w-16 h-8 rounded-lg border border-slate-300 px-2 tabular-nums" />
          שניות
          <button type="button" onClick={() => onSaveSlides(sorted.map((s) => ({ ...s, durationSeconds: config.defaultDurationSeconds })))} className="h-8 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 cursor-pointer">
            החל על כל השקופיות
          </button>
        </div>
        <label className="flex items-start gap-2 cursor-pointer">
          <input type="checkbox" checked={config.showClockOverlay} onChange={(e) => onPatchConfig({ showClockOverlay: e.target.checked })} className="mt-0.5" />
          <span>
            <span className="block font-bold text-slate-800">הצג שעון חי ותאריך עברי על גבי המצגת</span>
            <span className="block text-slate-500">מוצג בפינה השמאלית העליונה בזמן ניגון השקופיות</span>
          </span>
        </label>
        <div className="rounded-xl border border-slate-200 p-2.5 space-y-2">
          <label className="flex items-start gap-2 cursor-pointer">
            <input type="checkbox" checked={config.scheduleEnabled} onChange={(e) => onPatchConfig({ scheduleEnabled: e.target.checked, globalStopped: false })} className="mt-0.5" />
            <span>
              <span className="block font-bold text-slate-800">תזמון הפעלה אוטומטי לפי ימים ושעות</span>
              <span className="block text-slate-500">המצגת תידלק ותיסגר מעצמה במסכי הישיבה בשעות שתגדיר</span>
            </span>
          </label>
          {config.scheduleEnabled && (
            <>
              <div className="flex items-center gap-1 flex-wrap">
                <span className="font-bold text-slate-700 ml-1">ימים פעילים בשבוע:</span>
                {DAYS.map((d, k) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      const m = [...mask];
                      m[k] = m[k] === '1' ? '0' : '1';
                      onPatchConfig({ scheduleDaysMask: m.join('') });
                    }}
                    className={`w-8 h-8 rounded-lg font-extrabold cursor-pointer ${mask[k] === '1' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'}`}
                  >
                    {d}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-3 flex-wrap font-bold text-slate-700">
                <label className="inline-flex items-center gap-1">
                  שעת התחלה:
                  <input type="time" value={config.scheduleStartTime} onChange={(e) => onPatchConfig({ scheduleStartTime: e.target.value })} className="h-8 rounded-lg border border-slate-300 px-2" />
                </label>
                <label className="inline-flex items-center gap-1">
                  שעת סיום:
                  <input type="time" value={config.scheduleEndTime} onChange={(e) => onPatchConfig({ scheduleEndTime: e.target.value })} className="h-8 rounded-lg border border-slate-300 px-2" />
                </label>
              </div>
            </>
          )}
        </div>
      </div>
      </>
      )}
      {busy && (
        <div className="fixed bottom-4 left-4 z-[80] rounded-xl bg-slate-900 text-white text-xs font-bold px-3 py-2 inline-flex items-center gap-2">
          <LoaderCircle className="w-4 h-4 animate-spin" />
          {busyText || 'מעלה קבצים...'}
          <X className="w-3 h-3 opacity-0" />
        </div>
      )}
    </div>
  );
}
