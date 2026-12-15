'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Image as ImageIcon, LoaderCircle, RotateCcw, Sparkles, Upload, X } from 'lucide-react';
import type { SlotOverride } from '@/lib/types';
import type { EmptyCellsConfig, ThemeSettings } from '@/lib/theme';
import { uploadMedia } from '@/lib/client/useCalendar';

const OPACITIES = [15, 30, 50, 75, 100];
const SCALES = [50, 75, 100, 135, 175, 220];

function Seg<T extends string | number>({ value, options, onChange }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1 p-0.5 rounded-xl bg-slate-100 border border-slate-200">
      {options.map((o) => (
        <button key={String(o.v)} type="button" onClick={() => onChange(o.v)} className={`flex-1 min-h-[34px] px-2.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${value === o.v ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200' : 'text-slate-600 hover:text-slate-900'}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export default function SlotEditor({
  slotKey,
  override,
  emptyCells,
  theme,
  logoSrc,
  onSaveOverride,
  onPatchEmptyCells,
  onPatchTheme,
  onClose,
  onError,
}: {
  slotKey: string;
  override: SlotOverride | null;
  emptyCells: EmptyCellsConfig;
  theme: ThemeSettings;
  logoSrc: string;
  onSaveOverride: (key: string, o: SlotOverride | null) => void;
  onPatchEmptyCells: (p: Partial<EmptyCellsConfig>) => void;
  onPatchTheme: (p: Partial<ThemeSettings>) => void;
  onClose: () => void;
  onError: (msg: string) => void;
}) {
  const [tab, setTab] = useState<'slot' | 'global'>('slot');
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const globalFileRef = useRef<HTMLInputElement>(null);
  const isDay = slotKey.startsWith('day_');
  const label = isDay ? `יום ${slotKey.slice(4).split('_').reverse().join('.')}` : 'משבצת ריקה (ללא תאריך)';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const base: SlotOverride = override || {
    mode: emptyCells.mode === 'clean' ? 'blank' : emptyCells.mode,
    imageDataUrl: emptyCells.customImageDataUrl,
    fitMode: emptyCells.fitMode,
    scalePercent: emptyCells.scalePercent || 100,
    opacityPercent: emptyCells.opacityPercent,
    blendLogoBg: emptyCells.blendLogoBg !== false,
  };
  const setSlot = (patch: Partial<SlotOverride>) => onSaveOverride(slotKey, { ...base, ...patch });

  const upload = async (file: File | undefined, target: 'slot' | 'global') => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onError('יש לבחור קובץ תמונה');
      return;
    }
    setBusy(true);
    try {
      const url = await uploadMedia(file);
      if (target === 'slot') setSlot({ mode: 'custom_image', imageDataUrl: url });
      else onPatchEmptyCells({ mode: 'custom_image', customImageDataUrl: url });
    } catch (e) {
      onError(e instanceof Error ? e.message : 'ההעלאה נכשלה');
    } finally {
      setBusy(false);
    }
  };

  const previewSrc = base.mode === 'official_logo' ? logoSrc : base.mode === 'custom_image' ? base.imageDataUrl || null : null;
  const globalScope = emptyCells.applyGlobalToEmptyDays ? 'all' : 'undated';

  return (
    <div role="dialog" aria-modal="true" aria-label="עריכת תמונת משבצת ומשבצות ריקות" className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/35 p-0 sm:p-4 no-print" onClick={onClose}>
      <div dir="rtl" onClick={(e) => e.stopPropagation()} className="bg-white rounded-t-3xl sm:rounded-2xl border border-slate-300 w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto shadow-2xl">
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-blue-600" />
            <h2 className="text-sm sm:text-base font-extrabold">תמונות במשבצות הלוח</h2>
            {busy && <LoaderCircle className="w-4 h-4 animate-spin text-blue-600" />}
          </div>
          <button type="button" onClick={onClose} aria-label="סגור" className="w-8 h-8 rounded-lg border border-slate-200 hover:bg-slate-50 flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4 text-slate-600" />
          </button>
        </div>
        <div className="px-4 pt-3">
          <Seg
            value={tab}
            onChange={setTab}
            options={[
              { v: 'slot', label: 'משבצת זו בלבד' },
              { v: 'global', label: 'כל המשבצות הריקות בשנה' },
            ]}
          />
        </div>

        {tab === 'slot' ? (
          <div className="p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200 px-3 py-2">
              <div className="min-w-0">
                <span className="block text-[11px] font-bold text-slate-500">המשבצת הנערכת כעת:</span>
                <span className="block text-xs font-extrabold text-slate-900">{label}</span>
              </div>
              {override ? (
                <button type="button" onClick={() => onSaveOverride(slotKey, null)} className="h-8 px-2.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[11px] font-bold text-slate-800 inline-flex items-center gap-1 cursor-pointer">
                  <RotateCcw className="w-3.5 h-3.5" />
                  החזר משבצת זו לברירת המחדל
                </button>
              ) : (
                <span className="text-[11px] font-semibold text-slate-500 text-left">כעת לפי העיצוב הכללי · כל שינוי ישמר למשבצת זו בלבד</span>
              )}
            </div>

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
                upload(e.dataTransfer.files?.[0], 'slot');
              }}
              title="לחץ או גרור לכאן תמונה עבור משבצת זו בלבד"
              style={{ backgroundColor: previewSrc && base.blendLogoBg === false ? '#FFFFFF' : isDay ? theme.dayCellBgColor : theme.emptyCellBgColor }}
              className={`relative h-36 rounded-2xl border-2 border-dashed overflow-hidden flex items-center justify-center cursor-pointer transition-colors ${dragOver ? 'border-blue-600 bg-blue-50' : 'border-slate-300 hover:border-blue-500'}`}
            >
              {previewSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewSrc} alt="" style={{ opacity: base.opacityPercent / 100, transform: base.scalePercent === 100 ? undefined : `scale(${base.scalePercent / 100})` }} className={`w-full h-full ${base.fitMode === 'cover' ? 'object-cover' : 'object-contain p-2'}`} />
              ) : (
                <div className="text-center text-slate-500 text-xs font-bold flex flex-col items-center gap-1">
                  <Upload className="w-5 h-5" />
                  לחץ או גרור לכאן תמונה
                </div>
              )}
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => upload(e.target.files?.[0], 'slot')} />
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-bold text-slate-700">תוכן התמונה במשבצת זו בלבד:</span>
              <Seg
                value={base.mode}
                onChange={(m) => (m === 'custom_image' ? fileRef.current?.click() : setSlot({ mode: m }))}
                options={[
                  { v: 'official_logo', label: 'לוגו הישיבה' },
                  { v: 'custom_image', label: 'תמונה אחרת' },
                  { v: 'blank', label: 'נקי (ללא תמונה)' },
                ]}
              />
            </div>
            {base.mode !== 'blank' && (
              <>
                <div className="space-y-1.5">
                  <span className="block text-xs font-bold text-slate-700">שקיפות:</span>
                  <Seg value={base.opacityPercent} onChange={(v) => setSlot({ opacityPercent: v })} options={OPACITIES.map((v) => ({ v, label: `${v}%` }))} />
                </div>
                <div className="space-y-1.5">
                  <span className="block text-xs font-bold text-slate-700">גודל:</span>
                  <Seg value={base.scalePercent} onChange={(v) => setSlot({ scalePercent: v })} options={SCALES.map((v) => ({ v, label: `${v}%` }))} />
                </div>
                <div className="space-y-1.5">
                  <span className="block text-xs font-bold text-slate-700">פריסת התמונה במשבצת:</span>
                  <Seg
                    value={base.fitMode}
                    onChange={(v) => setSlot({ fitMode: v })}
                    options={[
                      { v: 'cover', label: 'מלא משבצת' },
                      { v: 'contain', label: 'הצג בשלמות' },
                    ]}
                  />
                </div>
                <div className="space-y-1.5">
                  <span className="block text-xs font-bold text-slate-700">רקע המשבצת מתחת לתמונה:</span>
                  <Seg
                    value={base.blendLogoBg === false ? 'white' : 'board'}
                    onChange={(v) => setSlot({ blendLogoBg: v === 'board' })}
                    options={[
                      { v: 'board', label: 'צבע הלוח' },
                      { v: 'white', label: 'לבן נקי' },
                    ]}
                  />
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="p-4 space-y-3.5">
            <button
              type="button"
              onClick={() => onPatchEmptyCells({ mode: 'official_logo', opacityPercent: 30, scalePercent: 100, fitMode: 'contain' })}
              className="w-full text-right rounded-2xl p-3.5 bg-gradient-to-l from-blue-600 to-indigo-600 text-white flex items-center gap-3 cursor-pointer hover:brightness-110"
            >
              <Sparkles className="w-5 h-5 shrink-0" />
              <div>
                <div className="text-sm font-extrabold">בחירה מהירה: לוגו נשמת התורה בשקיפות 30% (בכל השנה)</div>
                <p className="text-[11px] text-white/85 font-medium">מופיע בעדינות בכל המשבצות הריקות מבלי למחוק משבצות מותאמות אישית</p>
              </div>
            </button>
            <div className="space-y-1.5">
              <span className="block text-xs font-bold text-slate-700">1. מה להציג במשבצות הריקות בכל השנה?</span>
              <Seg
                value={emptyCells.mode}
                onChange={(m) => (m === 'custom_image' && !emptyCells.customImageDataUrl ? globalFileRef.current?.click() : onPatchEmptyCells({ mode: m }))}
                options={[
                  { v: 'official_logo', label: 'לוגו נשמת התורה' },
                  { v: 'custom_image', label: 'תמונה אחרת' },
                  { v: 'clean', label: 'נקי (ללא לוגו)' },
                ]}
              />
              <input ref={globalFileRef} type="file" accept="image/*" className="hidden" onChange={(e) => upload(e.target.files?.[0], 'global')} />
              {emptyCells.mode === 'custom_image' && (
                <button type="button" onClick={() => globalFileRef.current?.click()} className="h-8 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  {emptyCells.customImageDataUrl ? 'החלף תמונה' : 'העלה תמונה'}
                </button>
              )}
            </div>
            {emptyCells.mode !== 'clean' && (
              <>
                <div className="space-y-1.5">
                  <span className="block text-xs font-bold text-slate-700">2. באילו משבצות ריקות בכל השנה?</span>
                  <Seg
                    value={globalScope}
                    onChange={(v) => onPatchEmptyCells({ applyGlobalToEmptyDays: v === 'all' })}
                    options={[
                      { v: 'all', label: 'גם מחוץ לחודש וגם בימים שאין בהם אירועים' },
                      { v: 'undated', label: 'רק משבצות ללא תאריך' },
                    ]}
                  />
                  {globalScope === 'undated' && <p className="text-[11px] text-slate-500 font-medium">רק במשבצות שלפני ואחרי ימי החודש בכל השנה</p>}
                </div>
                <div className="space-y-1.5">
                  <span className="block text-xs font-bold text-slate-700">שקיפות:</span>
                  <Seg value={emptyCells.opacityPercent} onChange={(v) => onPatchEmptyCells({ opacityPercent: v })} options={OPACITIES.map((v) => ({ v, label: `${v}%` }))} />
                </div>
                <div className="space-y-1.5">
                  <span className="block text-xs font-bold text-slate-700">גודל:</span>
                  <Seg value={emptyCells.scalePercent} onChange={(v) => onPatchEmptyCells({ scalePercent: v })} options={SCALES.map((v) => ({ v, label: `${v}%` }))} />
                </div>
                <div className="space-y-1.5">
                  <span className="block text-xs font-bold text-slate-700">פריסת תמונה כללית:</span>
                  <Seg
                    value={emptyCells.fitMode}
                    onChange={(v) => onPatchEmptyCells({ fitMode: v })}
                    options={[
                      { v: 'cover', label: 'מלא משבצת' },
                      { v: 'contain', label: 'הצג בשלמות' },
                    ]}
                  />
                </div>
                {emptyCells.applyGlobalToEmptyDays && (
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                    <input type="checkbox" checked={emptyCells.showLogoOnEmptyShabbat} onChange={(e) => onPatchEmptyCells({ showLogoOnEmptyShabbat: e.target.checked })} className="w-4 h-4" />
                    הצג גם במשבצות שבת ריקות (מתחת לשם הפרשה)
                  </label>
                )}
                <div className="space-y-1.5">
                  <span className="block text-xs font-bold text-slate-700">רקע המשבצת מתחת לתמונה:</span>
                  <Seg
                    value={emptyCells.blendLogoBg === false ? 'white' : 'board'}
                    onChange={(v) => onPatchEmptyCells({ blendLogoBg: v === 'board' })}
                    options={[
                      { v: 'board', label: 'צבע הלוח' },
                      { v: 'white', label: 'לבן נקי' },
                    ]}
                  />
                </div>
              </>
            )}
            <label className="flex items-center justify-between gap-2 text-xs font-bold text-slate-700">
              צבע רקע למשבצות ללא תאריך:
              <input type="color" value={theme.emptyCellBgColor} onChange={(e) => onPatchTheme({ emptyCellBgColor: e.target.value })} className="w-10 h-8 rounded border border-slate-300 cursor-pointer" />
            </label>
          </div>
        )}
        <div className="px-4 py-3 border-t border-slate-100 flex justify-end">
          <button type="button" onClick={onClose} className="min-h-[40px] px-5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer">
            <Check className="w-4 h-4" />
            סיום
          </button>
        </div>
      </div>
    </div>
  );
}
