'use client';

import { useRef, useState, type ReactNode } from 'react';
import { Check, Download, Plus, RotateCcw, Upload, X } from 'lucide-react';
import type { ViewMode } from './Header';
import {
  CATEGORIES,
  DEFAULT_CLASSES,
  DEFAULT_EMPTY_CELLS,
  DEFAULT_THEME,
  FONTS,
  THEME_PRESETS,
  classList,
  filterClassList,
  fontStack,
  type EmptyCellsConfig,
  type ThemeSettings,
} from '@/lib/theme';
import { uploadMedia } from '@/lib/client/useCalendar';
import Logo from './Logo';
import Ticker from './Ticker';

export type DesignZone = 'fonts' | 'dynamics' | 'empty_cells' | 'presets' | 'header' | 'board' | 'categories' | 'ticker';

export const DESIGN_ZONES: { id: DesignZone; label: string }[] = [
  { id: 'fonts', label: 'פונטים וכתב' },
  { id: 'dynamics', label: 'דינמיקה ומעברים' },
  { id: 'empty_cells', label: 'משבצות ריקות' },
  { id: 'presets', label: 'ערכות וגיבוי' },
  { id: 'header', label: 'כותרת ושעון' },
  { id: 'board', label: 'לוח ופרשה' },
  { id: 'categories', label: 'קטגוריות ושיעורים' },
  { id: 'ticker', label: 'עיצוב הכרוז' },
];

type Patch = Partial<ThemeSettings>;

function Section({ title, subtitle, onReset, resetLabel = 'איפוס אזור זה', children }: { title: string; subtitle?: string; onReset?: () => void; resetLabel?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900">{title}</h3>
          {subtitle && <p className="text-[11px] text-slate-500 font-medium mt-0.5">{subtitle}</p>}
        </div>
        {onReset && (
          <button type="button" onClick={onReset} className="h-7 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700 inline-flex items-center gap-1 shrink-0 cursor-pointer">
            <RotateCcw className="w-3 h-3" />
            {resetLabel}
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex items-start gap-2 cursor-pointer text-xs">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 w-4 h-4" />
      <span>
        <span className="block font-bold text-slate-800">{label}</span>
        {hint && <span className="block text-slate-500 font-medium">{hint}</span>}
      </span>
    </label>
  );
}

function Seg<T extends string | number>({ value, options, onChange }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1 p-0.5 rounded-xl bg-slate-100 border border-slate-200">
      {options.map((o) => (
        <button key={String(o.v)} type="button" onClick={() => onChange(o.v)} className={`flex-1 min-h-[32px] px-2.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${value === o.v ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200' : 'text-slate-600 hover:text-slate-900'}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Color({ label, value, def, onChange }: { label: string; value: string; def?: string; onChange: (v: string) => void }) {
  return (
    <div className="flex items-center justify-between gap-2 text-xs">
      <span className="font-bold text-slate-700">{label}</span>
      <span className="flex items-center gap-1.5">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} className="w-10 h-8 rounded border border-slate-300 cursor-pointer" />
        <span className="font-mono text-[10px] text-slate-500 w-14">{value}</span>
        {def && value.toUpperCase() !== def.toUpperCase() && (
          <button type="button" title="החזר צבע זה לברירת מחדל" onClick={() => onChange(def)} className="text-[10px] font-bold text-blue-700 hover:underline cursor-pointer">
            איפוס
          </button>
        )}
      </span>
    </div>
  );
}

function Range({ label, value, min, max, step = 1, unit = 'px', onChange }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void }) {
  return (
    <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
      <span className="w-32 shrink-0">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="flex-1" />
      <span className="w-12 tabular-nums text-left">
        {value}
        {unit}
      </span>
    </label>
  );
}

export default function DesignPanel({
  zone,
  theme,
  emptyCells,
  slotOverridesCount,
  tickerMessage,
  logoSrc,
  viewMode,
  selectedClass,
  categoryFilter,
  onPatchTheme,
  onReplaceTheme,
  onPatchEmptyCells,
  onClearAllSlotOverrides,
  onChangeTickerMessage,
  onChangeViewMode,
  onChangeSelectedClass,
  onChangeCategoryFilter,
  onExportFullBackup,
  onImportFullBackup,
  onError,
  onToast,
}: {
  zone: DesignZone;
  theme: ThemeSettings;
  emptyCells: EmptyCellsConfig;
  slotOverridesCount: number;
  tickerMessage: string;
  logoSrc: string;
  viewMode: ViewMode;
  selectedClass: string;
  categoryFilter: string;
  onPatchTheme: (p: Patch) => void;
  onReplaceTheme: (t: ThemeSettings) => void;
  onPatchEmptyCells: (p: Partial<EmptyCellsConfig>) => void;
  onClearAllSlotOverrides: () => void;
  onChangeTickerMessage: (m: string) => void;
  onChangeViewMode: (v: ViewMode) => void;
  onChangeSelectedClass: (c: string) => void;
  onChangeCategoryFilter: (c: string) => void;
  onExportFullBackup: () => void;
  onImportFullBackup: (file: File) => void;
  onError: (m: string) => void;
  onToast: (m: string) => void;
}) {
  const t = theme;
  const set = onPatchTheme;
  const [confirmReset, setConfirmReset] = useState(false);
  const [newClass, setNewClass] = useState('');
  const logoRef = useRef<HTMLInputElement>(null);
  const designFileRef = useRef<HTMLInputElement>(null);
  const backupRef = useRef<HTMLInputElement>(null);
  const emptyImgRef = useRef<HTMLInputElement>(null);
  const D = DEFAULT_THEME;

  const pickDefaults = (keys: (keyof typeof DEFAULT_THEME)[]) => Object.fromEntries(keys.map((k) => [k, D[k]])) as Patch;

  const exportDesign = () => {
    const blob = new Blob([JSON.stringify({ kind: 'nishmat-design', themeSettings: theme, emptyCellsConfig: emptyCells }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `nishmat-design-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const importDesign = async (f: File | undefined) => {
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!data?.themeSettings) throw new Error();
      onReplaceTheme({ ...DEFAULT_THEME, ...data.themeSettings });
      if (data.emptyCellsConfig) onPatchEmptyCells({ ...DEFAULT_EMPTY_CELLS, ...data.emptyCellsConfig });
      onToast('העיצוב נטען ונשמר בכל המסכים!');
    } catch {
      onError('קובץ העיצוב אינו תקין');
    }
  };
  const uploadEmptyImage = async (f: File | undefined) => {
    if (!f) return;
    try {
      onPatchEmptyCells({ mode: 'custom_image', customImageDataUrl: await uploadMedia(f) });
    } catch (e) {
      onError(e instanceof Error ? e.message : 'ההעלאה נכשלה');
    }
  };
  const uploadLogo = async (f: File | undefined) => {
    if (!f) return;
    try {
      set({ customHeaderLogoUrl: await uploadMedia(f) });
    } catch (e) {
      onError(e instanceof Error ? e.message : 'ההעלאה נכשלה');
    }
  };

  if (zone === 'fonts')
    return (
      <Section
        title="שליטה מלאה בפונט (גופן), עובי וגודל הכתב"
        subtitle="בחרו פונט ללוח ולכותרות — מתעדכן מיד בכל המסכים והטלפונים"
        resetLabel="איפוס פונטים"
        onReset={() => set(pickDefaults(['boardFontFamily', 'headingFontFamily', 'boardFontWeight', 'globalFontScalePercent', 'eventFontScalePercent']))}
      >
        <span className="block text-xs font-bold text-slate-700">פונט ראשי של הלוח והאירועים:</span>
        <div className="grid sm:grid-cols-2 gap-1.5">
          {FONTS.map((f) => (
            <button key={f.id} type="button" onClick={() => set({ boardFontFamily: f.id })} className={`text-right rounded-xl border p-2 cursor-pointer ${t.boardFontFamily === f.id ? 'border-blue-600 bg-blue-50 ring-1 ring-blue-200' : 'border-slate-200 hover:bg-slate-50'}`}>
              <span style={{ fontFamily: f.cssStack }} className="block text-base font-bold text-slate-900">
                {f.label}
              </span>
              <span className="block text-[11px] text-slate-500">{f.subtitle}</span>
              <span style={{ fontFamily: f.cssStack }} className="block text-xs text-slate-700 mt-0.5">
                ישיבת נשמת התורה · פרשת השבוע
              </span>
            </button>
          ))}
        </div>
        <label className="block text-xs font-bold text-slate-700">
          פונט כותרות, ימי השבוע ופרשה:
          <select value={t.headingFontFamily} onChange={(e) => set({ headingFontFamily: e.target.value })} style={{ fontFamily: t.headingFontFamily === 'inherit' ? fontStack(t.boardFontFamily) : fontStack(t.headingFontFamily) }} className="mt-1 w-full h-9 rounded-lg border border-slate-300 px-2">
            <option value="inherit">זהה לפונט הראשי של הלוח</option>
            {FONTS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </label>
        <span className="block text-xs font-bold text-slate-700">עובי כתב באירועים ובלוח:</span>
        <Seg
          value={t.boardFontWeight}
          onChange={(v) => set({ boardFontWeight: v })}
          options={[
            { v: 'normal', label: 'רגיל' },
            { v: 'medium', label: 'בינוני' },
            { v: 'bold', label: 'מודגש' },
            { v: 'extrabold', label: 'עבה' },
          ]}
        />
        <span className="block text-xs font-bold text-slate-700">קנה מידה כללי לגודל הכתב בכל הלוח</span>
        <Seg
          value={t.globalFontScalePercent}
          onChange={(v) => set({ globalFontScalePercent: v })}
          options={[
            { v: 85, label: 'קטן (85%)' },
            { v: 100, label: 'רגיל (100%)' },
            { v: 115, label: 'גדול למסך (115%)' },
            { v: 130, label: 'ענק (130%)' },
          ]}
        />
        <Range label="גודל כתב האירועים" value={t.eventFontScalePercent} min={70} max={160} step={5} unit="%" onChange={(v) => set({ eventFontScalePercent: v })} />
      </Section>
    );

  if (zone === 'dynamics')
    return (
      <Section title="דינמיקה, אינטראקטיביות וקיצורי מקלדת" subtitle="התאימו את מהירות המעברים ופעולת הלחיצה על ימים בלוח" onReset={() => set(pickDefaults(['boardTransitionStyle', 'enableDayClickInspector', 'a11yReducedMotion']))}>
        <Toggle checked={t.enableDayClickInspector} onChange={(v) => set({ enableDayClickInspector: v })} label="פתיחת חלונית פירוט יום בלחיצה על משבצת במחשב" hint="לחיצה על משבצת יום מציגה את כל האירועים, זמני השבת וספירת העומר בצורה מרווחת וברורה" />
        <span className="block text-xs font-bold text-slate-700">סגנון מעבר דינמי בין חודשים ותצוגות:</span>
        <Seg
          value={t.a11yReducedMotion ? 'off' : t.boardTransitionStyle === 'none' ? 'fast' : 'smooth'}
          onChange={(v) => set(v === 'off' ? { a11yReducedMotion: true, boardTransitionStyle: 'none' } : v === 'fast' ? { a11yReducedMotion: false, boardTransitionStyle: 'none' } : { a11yReducedMotion: false, boardTransitionStyle: 'smooth' })}
          options={[
            { v: 'smooth', label: 'מעבר חלק ונעים' },
            { v: 'fast', label: 'מהיר וחד' },
            { v: 'off', label: 'ללא אנימציה' },
          ]}
        />
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-xs text-slate-700 space-y-0.5">
          <div className="font-bold">קיצורי מקלדת פעילים בלוח:</div>
          <div>חיצי ימין/שמאל למעבר בין חודשים</div>
          <div>מקש T או א׳ לחזרה להיום</div>
          <div>מקש Esc לסגירת חלוניות</div>
        </div>
      </Section>
    );

  if (zone === 'empty_cells') {
    const scope = emptyCells.applyGlobalToEmptyDays ? 'all' : 'undated';
    return (
      <Section title="משבצות ריקות בכל השנה" subtitle="שליטה אחידה בכל המשבצות הריקות בכל החודשים ובתצוגת השנה" onReset={() => onPatchEmptyCells({ ...DEFAULT_EMPTY_CELLS })}>
        <div className="flex items-center justify-between gap-2 flex-wrap rounded-xl bg-blue-50 border border-blue-200 p-2.5">
          <span className="text-xs font-bold text-blue-900">החלה מהירה: לוגו נשמת התורה בשקיפות 30% בכל המשבצות הריקות בשנה</span>
          <button type="button" onClick={() => onPatchEmptyCells({ mode: 'official_logo', opacityPercent: 30, fitMode: 'contain', scalePercent: 100 })} className="h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold cursor-pointer">
            החל כעת
          </button>
        </div>
        <Seg
          value={emptyCells.mode}
          onChange={(m) => onPatchEmptyCells({ mode: m })}
          options={[
            { v: 'official_logo', label: 'לוגו נשמת התורה' },
            { v: 'custom_image', label: 'תמונה אחרת' },
            { v: 'clean', label: 'נקי (ללא לוגו)' },
          ]}
        />
        {emptyCells.mode === 'custom_image' && (
          <div className="flex items-center gap-2">
            <input ref={emptyImgRef} type="file" accept="image/*" className="hidden" onChange={(e) => uploadEmptyImage(e.target.files?.[0])} />
            <button type="button" onClick={() => emptyImgRef.current?.click()} className="h-8 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-bold cursor-pointer inline-flex items-center gap-1">
              <Upload className="w-3.5 h-3.5" />
              {emptyCells.customImageDataUrl ? 'החלף תמונה' : 'העלה תמונה'}
            </button>
          </div>
        )}
        <Color label="צבע רקע המשבצות הריקות:" value={t.emptyCellBgColor} def={D.emptyCellBgColor} onChange={(v) => set({ emptyCellBgColor: v })} />
        {emptyCells.mode !== 'clean' && (
          <>
            <span className="block text-xs font-bold text-slate-700">באילו משבצות ריקות בכל השנה להציג?</span>
            <Seg
              value={scope}
              onChange={(v) => onPatchEmptyCells({ applyGlobalToEmptyDays: v === 'all' })}
              options={[
                { v: 'all', label: 'כל המשבצות הריקות בשנה (כולל ימים בלי אירוע)' },
                { v: 'undated', label: 'רק משבצות ללא תאריך (מחוץ לימי החודש)' },
              ]}
            />
            {scope === 'all' && <Toggle checked={emptyCells.showLogoOnEmptyShabbat} onChange={(v) => onPatchEmptyCells({ showLogoOnEmptyShabbat: v })} label="הצג לוגו/תמונה גם בשבתות ריקות מאירועים" />}
            <div className="flex items-center gap-3">
              <div style={{ backgroundColor: emptyCells.blendLogoBg === false ? '#FFFFFF' : t.emptyCellBgColor }} className="w-28 h-20 rounded-xl border border-slate-300 overflow-hidden flex items-center justify-center shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={emptyCells.mode === 'custom_image' ? emptyCells.customImageDataUrl || logoSrc : logoSrc} alt="" style={{ opacity: emptyCells.opacityPercent / 100, transform: `scale(${emptyCells.scalePercent / 100})` }} className={`w-full h-full ${emptyCells.fitMode === 'cover' ? 'object-cover' : 'object-contain p-1.5'}`} />
              </div>
              <div className="flex-1 space-y-2">
                <Range label="שקיפות:" value={emptyCells.opacityPercent} min={5} max={100} step={5} unit="%" onChange={(v) => onPatchEmptyCells({ opacityPercent: v })} />
                <Range label="גודל:" value={emptyCells.scalePercent} min={40} max={220} step={5} unit="%" onChange={(v) => onPatchEmptyCells({ scalePercent: v })} />
              </div>
            </div>
            <Seg
              value={emptyCells.fitMode}
              onChange={(v) => onPatchEmptyCells({ fitMode: v })}
              options={[
                { v: 'contain', label: 'ללא חיתוך' },
                { v: 'cover', label: 'מילוי משבצת' },
              ]}
            />
            <Seg
              value={emptyCells.blendLogoBg === false ? 'white' : 'blend'}
              onChange={(v) => onPatchEmptyCells({ blendLogoBg: v === 'blend' })}
              options={[
                { v: 'blend', label: 'שילוב רקע שקוף' },
                { v: 'white', label: 'רקע לבן' },
              ]}
            />
          </>
        )}
        <div className="flex items-center justify-between gap-2 flex-wrap rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-xs">
          <span className="font-bold text-slate-700">{slotOverridesCount} משבצות עם עיצוב אישי (משבצת בודדת)</span>
          {slotOverridesCount > 0 && (
            <button type="button" onClick={onClearAllSlotOverrides} className="h-7 px-2.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 font-bold cursor-pointer">
              אפס הכל להחלה אחידה
            </button>
          )}
        </div>
      </Section>
    );
  }

  if (zone === 'presets')
    return (
      <div className="space-y-3">
        <Section title="ערכות עיצוב מוכנות בלחיצה אחת" subtitle="בחרו ערכה מוכנה או התאימו כל צבע בנפרד בלשוניות שלמעלה">
          <div className="grid sm:grid-cols-2 gap-1.5">
            {THEME_PRESETS.map((p) => (
              <button key={p.id} type="button" onClick={() => set(p.themePatch as Patch)} className="text-right rounded-xl border border-slate-200 hover:border-blue-500 hover:bg-blue-50/40 p-2.5 cursor-pointer">
                <div className="flex gap-1 mb-1.5">
                  {p.swatchColors.map((c) => (
                    <span key={c} style={{ backgroundColor: c }} className="w-5 h-5 rounded-md border border-black/10" />
                  ))}
                </div>
                <div className="text-xs font-extrabold text-slate-900">{p.name}</div>
                <div className="text-[11px] text-slate-500">{p.subtitle}</div>
              </button>
            ))}
          </div>
          <div className="flex justify-end">
            {confirmReset ? (
              <span className="inline-flex gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onReplaceTheme({ ...DEFAULT_THEME } as ThemeSettings);
                    setConfirmReset(false);
                    onToast('העיצוב אופס לברירת המחדל');
                  }}
                  className="h-8 px-3 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold cursor-pointer"
                >
                  אשר איפוס מלא
                </button>
                <button type="button" onClick={() => setConfirmReset(false)} className="h-8 px-3 rounded-lg bg-slate-100 text-xs font-bold cursor-pointer">
                  ביטול
                </button>
              </span>
            ) : (
              <button type="button" onClick={() => setConfirmReset(true)} className="h-8 px-3 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold cursor-pointer">
                איפוס כל העיצוב
              </button>
            )}
          </div>
        </Section>
        <Section title="תצוגה וסינון קבוע על מסך זה">
          <span className="block text-xs font-bold text-slate-700">סוג תצוגה</span>
          <Seg
            value={viewMode}
            onChange={onChangeViewMode}
            options={[
              { v: 'month', label: 'חודש' },
              { v: 'rolling', label: 'מתגלגל' },
              { v: 'list', label: 'רשימה' },
              { v: 'year', label: 'שנה' },
            ]}
          />
          <label className="block text-xs font-bold text-slate-700">
            סינון לפי שיעור
            <select value={selectedClass} onChange={(e) => onChangeSelectedClass(e.target.value)} className="mt-1 w-full h-9 rounded-lg border border-slate-300 px-2">
              {filterClassList(t).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-bold text-slate-700">
            סינון לפי קטגוריה
            <select value={categoryFilter} onChange={(e) => onChangeCategoryFilter(e.target.value)} className="mt-1 w-full h-9 rounded-lg border border-slate-300 px-2">
              <option value="all">כל הקטגוריות</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        </Section>
        <Section title="תחזוקה קלה: גיבוי ושחזור העיצוב בלבד" subtitle="שמרו את כל הצבעים, הפונטים והלוגו לקובץ גיבוי כדי לשחזר בקלות בכל עת">
          <div className="flex gap-2 flex-wrap">
            <button type="button" onClick={exportDesign} className="h-9 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
              <Download className="w-4 h-4" />
              שמור גיבוי עיצוב
            </button>
            <input ref={designFileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => importDesign(e.target.files?.[0])} />
            <button type="button" onClick={() => designFileRef.current?.click()} className="h-9 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-4 h-4" />
              טען עיצוב
            </button>
          </div>
        </Section>
        <Section title="גיבוי ושחזור מלא של כל המערכת (JSON)" subtitle="כולל את כל האירועים, הכרוז, העיצוב, המשבצות הריקות ושקופיות המצגת בקובץ אחד">
          <div className="flex gap-2 flex-wrap">
            <button type="button" onClick={onExportFullBackup} className="h-9 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
              <Download className="w-4 h-4" />
              שמור גיבוי מערכת מלא
            </button>
            <input
              ref={backupRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) onImportFullBackup(f);
              }}
            />
            <button type="button" onClick={() => backupRef.current?.click()} className="h-9 px-3 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-4 h-4" />
              שחזר מערכת מקובץ
            </button>
          </div>
        </Section>
      </div>
    );

  if (zone === 'header')
    return (
      <Section
        title="עריכת סרגל עליון: כותרת, לוגו והשעון החי"
        onReset={() =>
          set(
            pickDefaults([
              'headerTitleMode',
              'headerCustomTitle',
              'headerSubtitle',
              'titleFontSizePx',
              'titleTextColor',
              'headerCardBgColor',
              'weekdayFormat',
              'showHeaderFilterBar',
              'logoVisible',
              'logoHeightPx',
              'customHeaderLogoUrl',
              'clockVisible',
              'clockFontSizePx',
              'clockTextColor',
              'clockUse24Hour',
              'clockShowSeconds',
              'clockShowDate',
              'clockShowWeekday',
              'clockShowGregorian',
            ]),
          )
        }
      >
        <span className="block text-xs font-extrabold text-slate-800">1. כותרת ראשית וצבע הסרגל העליון</span>
        <Seg
          value={t.headerTitleMode}
          onChange={(v) => set({ headerTitleMode: v })}
          options={[
            { v: 'default', label: 'רגיל (לוח שנה חודשי)' },
            { v: 'month_only', label: 'שם החודש בלבד' },
            { v: 'custom', label: 'כותרת מותאמת' },
          ]}
        />
        {t.headerTitleMode === 'custom' && (
          <div className="grid sm:grid-cols-2 gap-2">
            <input value={t.headerCustomTitle} onChange={(e) => set({ headerCustomTitle: e.target.value })} placeholder="כותרת" className="h-9 rounded-lg border border-slate-300 px-2.5 text-sm font-bold" />
            <input value={t.headerSubtitle} onChange={(e) => set({ headerSubtitle: e.target.value })} placeholder="תת־כותרת (אופציונלי)" className="h-9 rounded-lg border border-slate-300 px-2.5 text-sm" />
          </div>
        )}
        <Range label="גודל כותרת" value={t.titleFontSizePx} min={16} max={48} onChange={(v) => set({ titleFontSizePx: v })} />
        <Color label="צבע כותרת:" value={t.titleTextColor} def={D.titleTextColor} onChange={(v) => set({ titleTextColor: v })} />
        <Color label="רקע סרגל עליון:" value={t.headerCardBgColor} def={D.headerCardBgColor} onChange={(v) => set({ headerCardBgColor: v })} />
        <span className="block text-xs font-bold text-slate-700">תצורת שמות ימי השבוע בראש הלוח:</span>
        <Seg
          value={t.weekdayFormat}
          onChange={(v) => set({ weekdayFormat: v })}
          options={[
            { v: 'short', label: 'ראשון' },
            { v: 'full', label: 'יום ראשון' },
            { v: 'letter', label: 'יום א׳' },
          ]}
        />
        <Toggle checked={t.showHeaderFilterBar} onChange={(v) => set({ showHeaderFilterBar: v })} label="סרגל סינון מהיר במסך הראשי" hint="מציג כפתורי סינון שיעורים וקטגוריות מתחת לכותרת" />
        <div className="rounded-xl border border-slate-200 p-2.5 space-y-2">
          <Toggle checked={t.logoVisible} onChange={(v) => set({ logoVisible: v })} label="הצג לוגו" />
          {t.logoVisible && (
            <>
              <div className="flex items-center gap-2 flex-wrap">
                <div className="bg-white border border-slate-200 rounded-lg px-2 py-1">
                  <Logo heightPx={40} customLogoUrl={t.customHeaderLogoUrl || undefined} />
                </div>
                <input ref={logoRef} type="file" accept="image/*" className="hidden" onChange={(e) => uploadLogo(e.target.files?.[0])} />
                <button type="button" onClick={() => logoRef.current?.click()} className="h-8 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  החלף לוגו
                </button>
                {t.customHeaderLogoUrl && (
                  <button type="button" onClick={() => set({ customHeaderLogoUrl: '' })} className="h-8 px-2.5 rounded-lg bg-white border border-slate-300 text-xs font-bold cursor-pointer">
                    החזר לוגו נשמת התורה
                  </button>
                )}
              </div>
              <Range label="גובה לוגו" value={t.logoHeightPx} min={36} max={130} onChange={(v) => set({ logoHeightPx: v })} />
            </>
          )}
        </div>
        <div className="rounded-xl border border-slate-200 p-2.5 space-y-2">
          <Toggle checked={t.clockVisible} onChange={(v) => set({ clockVisible: v })} label="הצג שעון חי" />
          {t.clockVisible && (
            <>
              <Seg
                value={t.clockUse24Hour ? 24 : 12}
                onChange={(v) => set({ clockUse24Hour: v === 24 })}
                options={[
                  { v: 24, label: '24 שעות (14:30)' },
                  { v: 12, label: '12 שעות (2:30)' },
                ]}
              />
              <Range label="גודל שעון" value={t.clockFontSizePx} min={18} max={64} onChange={(v) => set({ clockFontSizePx: v })} />
              <Color label="צבע השעון והתאריך:" value={t.clockTextColor} def={D.clockTextColor} onChange={(v) => set({ clockTextColor: v })} />
              <div className="grid grid-cols-2 gap-1.5">
                <Toggle checked={t.clockShowSeconds} onChange={(v) => set({ clockShowSeconds: v })} label="הצג שניות" />
                <Toggle checked={t.clockShowDate} onChange={(v) => set({ clockShowDate: v })} label="שורת תאריך" />
                <Toggle checked={t.clockShowWeekday} onChange={(v) => set({ clockShowWeekday: v })} label="יום בשבוע" />
                <Toggle checked={t.clockShowGregorian} onChange={(v) => set({ clockShowGregorian: v })} label="תאריך לועזי" />
              </div>
            </>
          )}
        </div>
      </Section>
    );

  if (zone === 'board')
    return (
      <div className="space-y-3">
        <Section
          title="צבעי הלוח, ימי שישי־שבת ופרשת השבוע"
          onReset={() =>
            set(
              pickDefaults([
                'canvasBgColor',
                'headerBarColor',
                'weekdayTextColor',
                'dayCellBgColor',
                'todayBorderColor',
                'emptyCellBgColor',
                'cellBorderRadiusPx',
                'gridGapPx',
                'colorFridayEnabled',
                'fridayBgColor',
                'colorShabbatEnabled',
                'shabbatBgColor',
                'cellShowOmer',
                'cellShowShabbatZmanim',
                'parashaFontSizePx',
                'parashaTextColor',
                'parashaCentered',
                'parashaShowPrefix',
                'zmanimCity',
              ]),
            )
          }
        >
          <span className="block text-xs font-extrabold text-slate-800">1. צבעי משטחי הלוח (לחיצה על כל צבע פותחת בוחר צבעים)</span>
          <Color label="רקע כללי של המסך" value={t.canvasBgColor} def={D.canvasBgColor} onChange={(v) => set({ canvasBgColor: v })} />
          <Color label="רקע סרגל ימי השבוע (א׳–ש׳)" value={t.headerBarColor} def={D.headerBarColor} onChange={(v) => set({ headerBarColor: v })} />
          <Color label="כתב סרגל ימי השבוע" value={t.weekdayTextColor} def={D.weekdayTextColor} onChange={(v) => set({ weekdayTextColor: v })} />
          <Color label="רקע משבצת יום רגיל" value={t.dayCellBgColor} def={D.dayCellBgColor} onChange={(v) => set({ dayCellBgColor: v })} />
          <Color label="צבע הדגשת היום הנוכחי" value={t.todayBorderColor} def={D.todayBorderColor} onChange={(v) => set({ todayBorderColor: v })} />
          <Color label="רקע משבצות ריקות/מחוץ לחודש" value={t.emptyCellBgColor} def={D.emptyCellBgColor} onChange={(v) => set({ emptyCellBgColor: v })} />
          <Range label="עיגול פינות משבצות הלוח" value={t.cellBorderRadiusPx} min={0} max={24} onChange={(v) => set({ cellBorderRadiusPx: v })} />
          <Range label="מרווח בין משבצות הלוח" value={t.gridGapPx} min={0} max={16} onChange={(v) => set({ gridGapPx: v })} />
          <div className="flex items-center justify-between gap-2">
            <Toggle checked={t.colorFridayEnabled} onChange={(v) => set({ colorFridayEnabled: v })} label="צבע את כל ימי שישי" />
            {t.colorFridayEnabled && <input type="color" value={t.fridayBgColor} onChange={(e) => set({ fridayBgColor: e.target.value.toUpperCase() })} className="w-10 h-8 rounded border border-slate-300" />}
          </div>
          <div className="flex items-center justify-between gap-2">
            <Toggle checked={t.pastelDayCells !== false} onChange={(v) => set({ pastelDayCells: v })} label="צבע פסטל שונה לכל יום (עם הדגשה לימים עם אירועים)" />
            {t.pastelDayCells !== false && <input type="color" title="צבע ההדגשה לימים עם אירועים" value={t.eventHighlightColor || '#F59E0B'} onChange={(e) => set({ eventHighlightColor: e.target.value.toUpperCase() })} className="w-10 h-8 rounded border border-slate-300" />}
            <Toggle checked={t.colorShabbatEnabled} onChange={(v) => set({ colorShabbatEnabled: v })} label="צבע את כל השבתות" />
            {t.colorShabbatEnabled && <input type="color" value={t.shabbatBgColor} onChange={(e) => set({ shabbatBgColor: e.target.value.toUpperCase() })} className="w-10 h-8 rounded border border-slate-300" />}
          </div>
          <Toggle checked={t.cellShowOmer} onChange={(v) => set({ cellShowOmer: v })} label="הצג ספירת העומר אוטומטית בימי העומר" />
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <Toggle checked={t.cellShowShabbatZmanim} onChange={(v) => set({ cellShowShabbatZmanim: v })} label={`הצג זמני כניסת ויציאת שבת (${t.zmanimCity === 'bnei_brak' ? 'בני ברק' : 'ירושלים'})`} />
            {t.cellShowShabbatZmanim && (
              <select value={t.zmanimCity} onChange={(e) => set({ zmanimCity: e.target.value as 'jerusalem' | 'bnei_brak' })} className="h-8 rounded-lg border border-slate-300 px-2 text-xs font-bold">
                <option value="jerusalem">ירושלים</option>
                <option value="bnei_brak">בני ברק</option>
              </select>
            )}
          </div>
          <span className="block text-xs font-extrabold text-slate-800 pt-1">2. עיצוב פרשת השבוע במשבצת שבת</span>
          <Color label="צבע כתב הפרשה:" value={t.parashaTextColor} def={D.parashaTextColor} onChange={(v) => set({ parashaTextColor: v })} />
          <Range label="גודל כתב הפרשה" value={t.parashaFontSizePx} min={12} max={40} onChange={(v) => set({ parashaFontSizePx: v })} />
          <Toggle checked={t.parashaCentered} onChange={(v) => set({ parashaCentered: v })} label="הצג בגדול באמצע קוביית השבת" />
          <Toggle checked={t.parashaShowPrefix} onChange={(v) => set({ parashaShowPrefix: v })} label='הוסף קידומת "פרשת"' />
        </Section>
        <Section title="תצוגת אירועים, קטגוריות ורשימת שיעורים בישיבה" onReset={() => set(pickDefaults(['eventCardStyle', 'cellShowGregorian', 'cellShowHolidays', 'eventShowTimeBadge', 'eventShowClassBadge']))}>
          <span className="block text-xs font-bold text-slate-700">סגנון עיצוב כרטיסי האירועים במשבצות:</span>
          <Seg
            value={t.eventCardStyle}
            onChange={(v) => set({ eventCardStyle: v })}
            options={[
              { v: 'clean_border', label: 'מסגרת דקה נקייה' },
              { v: 'solid_clean', label: 'מלא ללא מסגרת' },
              { v: 'soft_rounded', label: 'מעוגל רך' },
              { v: 'accent_side', label: 'פס צד מודגש' },
            ]}
          />
          <Toggle checked={t.cellShowGregorian} onChange={(v) => set({ cellShowGregorian: v })} label="הצג תאריך לועזי בפינת כל משבצת" />
          <Toggle checked={t.cellShowHolidays} onChange={(v) => set({ cellShowHolidays: v })} label="הצג תוויות חגים וראשי חודשים" />
          <Toggle checked={t.eventShowTimeBadge} onChange={(v) => set({ eventShowTimeBadge: v })} label="הצג שעה / זמן על גבי כל אירוע" />
          <Toggle checked={t.eventShowClassBadge} onChange={(v) => set({ eventShowClassBadge: v })} label="הצג שיעור / כיתה על גבי כל אירוע" />
        </Section>
      </div>
    );

  if (zone === 'categories') {
    const classes = classList(t);
    return (
      <div className="space-y-3">
        <Section title="צבעי ושמות 7 קטגוריות האירועים" subtitle="ניתן לשנות צבע או לתת שם תצוגה מותאם לכל קטגוריה" resetLabel="איפוס כל הקטגוריות" onReset={() => set({ categoryColors: { ...D.categoryColors }, categoryLabels: {} })}>
          {CATEGORIES.map((c) => (
            <div key={c} className="flex items-center gap-2">
              <input type="color" value={t.categoryColors[c] || D.categoryColors[c]} onChange={(e) => set({ categoryColors: { ...t.categoryColors, [c]: e.target.value.toUpperCase() } })} className="w-10 h-8 rounded border border-slate-300 shrink-0 cursor-pointer" />
              <span className="text-xs font-bold text-slate-500 w-32 shrink-0 truncate">{c}</span>
              <input
                defaultValue={t.categoryLabels[c] || ''}
                key={`${c}-${t.categoryLabels[c] || ''}`}
                onBlur={(e) => {
                  const v = e.target.value.trim();
                  if (v === (t.categoryLabels[c] || '')) return;
                  const labels = { ...t.categoryLabels };
                  if (v) labels[c] = v;
                  else delete labels[c];
                  set({ categoryLabels: labels });
                }}
                placeholder={c}
                className="flex-1 min-w-0 h-8 rounded-lg border border-slate-300 px-2 text-xs font-bold"
              />
            </div>
          ))}
        </Section>
        <Section title="רשימת השיעורים בישיבה" subtitle="מופיעים ביצירת אירוע ובסינון הלוח (למשל: שיעור ה׳, קיבוץ, בוגרים)" resetLabel="איפוס רשימת שיעורים" onReset={() => set({ customClasses: [...DEFAULT_CLASSES] })}>
          <div className="flex flex-wrap gap-1.5">
            {classes.map((c) => (
              <span key={c} className="inline-flex items-center gap-1 h-7 pr-2.5 pl-1 rounded-lg bg-slate-100 border border-slate-200 text-xs font-bold">
                {c}
                <button type="button" onClick={() => set({ customClasses: classes.filter((x) => x !== c) })} className="w-5 h-5 rounded hover:bg-slate-200 flex items-center justify-center cursor-pointer" aria-label={`הסר ${c}`}>
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const v = newClass.trim().slice(0, 60);
              if (!v || classes.includes(v)) return;
              set({ customClasses: [...classes, v] });
              setNewClass('');
            }}
            className="flex gap-1.5"
          >
            <input value={newClass} onChange={(e) => setNewClass(e.target.value)} placeholder="שם שיעור חדש..." className="flex-1 h-8 rounded-lg border border-slate-300 px-2 text-xs" />
            <button type="submit" className="h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
              <Plus className="w-3.5 h-3.5" />
              הוסף
            </button>
          </form>
        </Section>
      </div>
    );
  }

  // ticker
  const tickerPresets: [string, string, string][] = [
    ['#0F172A', '#F8FAFC', '#1E293B'],
    ['#1E3A8A', '#FDE047', '#1E40AF'],
    ['#7F1D1D', '#FFFFFF', '#991B1B'],
    ['#FEF3C7', '#78350F', '#F59E0B'],
    ['#064E3B', '#ECFDF5', '#065F46'],
  ];
  return (
    <Section
      title="עיצוב מלא לסרגל הכרוז בתחתית הלוח"
      resetLabel="אפס עיצוב כרוז"
      onReset={() =>
        set(
          pickDefaults([
            'tickerVisible',
            'tickerScrolling',
            'tickerDirection',
            'tickerShowBadge',
            'tickerBadgeText',
            'tickerSeparator',
            'tickerPauseOnHover',
            'tickerFontSizePx',
            'tickerHeightPx',
            'tickerSpeedSeconds',
            'tickerBgColor',
            'tickerTextColor',
            'tickerBorderColor',
          ]),
        )
      }
    >
      <Toggle checked={t.tickerVisible} onChange={(v) => set({ tickerVisible: v })} label="הצג סרגל כרוז בתחתית הלוח" />
      <label className="block text-xs font-bold text-slate-700">
        טקסט הכרוז:
        <textarea rows={2} defaultValue={tickerMessage} key={tickerMessage} onBlur={(e) => e.target.value !== tickerMessage && onChangeTickerMessage(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm" />
      </label>
      <Seg
        value={t.tickerScrolling ? 'run' : 'static'}
        onChange={(v) => set({ tickerScrolling: v === 'run' })}
        options={[
          { v: 'run', label: 'רץ (נגלל)' },
          { v: 'static', label: 'עומד באמצע' },
        ]}
      />
      {t.tickerScrolling && (
        <Seg
          value={t.tickerDirection}
          onChange={(v) => set({ tickerDirection: v })}
          options={[
            { v: 'ltr', label: 'משמאל לימין' },
            { v: 'rtl', label: 'מימין לשמאל' },
          ]}
        />
      )}
      <div className="flex items-center gap-2 flex-wrap">
        <Toggle checked={t.tickerShowBadge} onChange={(v) => set({ tickerShowBadge: v })} label="תווית פתיחה בימין" />
        {t.tickerShowBadge && <input value={t.tickerBadgeText} onChange={(e) => set({ tickerBadgeText: e.target.value.slice(0, 24) })} className="h-8 w-28 rounded-lg border border-slate-300 px-2 text-xs font-bold" />}
      </div>
      <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
        סמל מפריד בין הודעות:
        {['✦', '•', '|', '★', '◆'].map((s) => (
          <button key={s} type="button" onClick={() => set({ tickerSeparator: s })} className={`w-8 h-8 rounded-lg border cursor-pointer ${t.tickerSeparator === s ? 'bg-slate-900 text-white border-slate-900' : 'bg-white border-slate-200'}`}>
            {s}
          </button>
        ))}
      </div>
      <button type="button" onClick={() => onChangeTickerMessage(`${tickerMessage.trim()} ${t.tickerSeparator || '•'} `)} className="h-8 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold cursor-pointer">
        הוסף מפריד הודעה ( • )
      </button>
      <Toggle checked={t.tickerPauseOnHover} onChange={(v) => set({ tickerPauseOnHover: v })} label="עצור גלילה במעבר עכבר" />
      <Range label="גודל כתב" value={t.tickerFontSizePx} min={12} max={40} onChange={(v) => set({ tickerFontSizePx: v })} />
      <Range label="גובה הפס" value={t.tickerHeightPx} min={28} max={90} onChange={(v) => set({ tickerHeightPx: v })} />
      <Range label="מהירות ריצה" value={t.tickerSpeedSeconds} min={8} max={90} unit=" ש׳" onChange={(v) => set({ tickerSpeedSeconds: v })} />
      <span className="block text-xs font-bold text-slate-700">ערכות צבע מהירות לכרוז:</span>
      <div className="flex gap-1.5 flex-wrap">
        {tickerPresets.map(([bg, tx, br]) => (
          <button key={bg} type="button" onClick={() => set({ tickerBgColor: bg, tickerTextColor: tx, tickerBorderColor: br })} style={{ backgroundColor: bg, color: tx, borderColor: br }} className="h-8 px-3 rounded-lg border-2 text-xs font-extrabold cursor-pointer">
            {t.tickerBgColor === bg ? <Check className="w-4 h-4" /> : 'אבג'}
          </button>
        ))}
      </div>
      <Color label="רקע" value={t.tickerBgColor} def={D.tickerBgColor} onChange={(v) => set({ tickerBgColor: v })} />
      <Color label="כתב" value={t.tickerTextColor} def={D.tickerTextColor} onChange={(v) => set({ tickerTextColor: v })} />
      <Color label="מסגרת" value={t.tickerBorderColor} def={D.tickerBorderColor} onChange={(v) => set({ tickerBorderColor: v })} />
      <span className="block text-xs font-bold text-slate-700">תצוגה מקדימה חיה:</span>
      <div className="rounded-xl overflow-hidden border border-slate-200">
        <Ticker
          message={tickerMessage}
          heightPx={t.tickerHeightPx}
          fontSizePx={t.tickerFontSizePx}
          speedSeconds={t.tickerSpeedSeconds}
          scrolling={t.tickerScrolling}
          direction={t.tickerDirection}
          showBadge={t.tickerShowBadge}
          badgeText={t.tickerBadgeText}
          separator={t.tickerSeparator}
          pauseOnHover={t.tickerPauseOnHover}
          bgColor={t.tickerBgColor}
          textColor={t.tickerTextColor}
          borderColor={t.tickerBorderColor}
          isAdminUnlocked={false}
          onSaveMessage={() => {}}
        />
      </div>
    </Section>
  );
}
