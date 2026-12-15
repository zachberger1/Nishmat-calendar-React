'use client';

import { motion } from 'framer-motion';
import type { CustomSlideDesign } from '@/lib/types';
import { POSTER_THEMES } from '@/lib/slides';
import Logo from './Logo';

export default function PosterSlide({
  design,
  compactPreview = false,
  thumbnailMode = false,
  animateEntrance = false,
  logoUrl,
}: {
  design: CustomSlideDesign;
  compactPreview?: boolean;
  thumbnailMode?: boolean;
  animateEntrance?: boolean;
  logoUrl?: string;
}) {
  const th = POSTER_THEMES[design.bgTheme] || POSTER_THEMES.royal_navy;
  const k = Math.min(1.4, Math.max(0.7, (design.fontScalePercent || 100) / 100));
  const lines = (design.bodyLines || []).filter((l) => l && l.trim() !== '');
  const hasBg = !!(design.bgImageUrl && design.bgImageUrl.trim() !== '');
  const t = compactPreview;

  if (thumbnailMode) {
    return (
      <div dir="rtl" style={{ background: th.bgCss }} className="relative w-full h-full overflow-hidden flex flex-col justify-between p-2 select-none">
        {hasBg && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={design.bgImageUrl} alt="" aria-hidden="true" referrerPolicy="no-referrer" className="absolute inset-0 w-full h-full object-cover object-center" />
            <div className="absolute inset-0 bg-slate-950/70" />
          </>
        )}
        <div aria-hidden="true" style={{ borderColor: hasBg ? 'rgba(250,204,21,0.4)' : th.borderCss }} className="pointer-events-none absolute inset-1 rounded-md border" />
        <div className="relative z-10 flex items-center justify-between gap-1 px-0.5">
          <span style={{ color: hasBg ? '#fde047' : th.kickerColor }} className="text-[7px] font-extrabold truncate">
            {design.badgeText ? `✦ ${design.badgeText}` : ''}
          </span>
          {design.showLogo && <span className="w-2 h-2 rounded-full bg-white/90 shrink-0" />}
        </div>
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center px-1 min-h-0">
          <div style={{ color: hasBg ? '#ffffff' : th.titleColor }} className="text-[9.5px] font-extrabold leading-tight line-clamp-2">
            {design.title || 'שקופית מעוצבת'}
          </div>
          {design.subtitle && (
            <div style={{ color: hasBg ? '#fde68a' : th.subtitleColor }} className="text-[7px] font-bold truncate max-w-full mt-0.5 opacity-90">
              {design.subtitle}
            </div>
          )}
        </div>
        <div className="relative z-10 text-center">
          <span style={{ color: hasBg ? 'rgba(255,255,255,0.75)' : th.subtitleColor }} className="text-[6.5px] font-bold truncate block opacity-80">
            {lines.length > 0 ? `${lines.length} שורות תוכן` : design.footerText}
          </span>
        </div>
      </div>
    );
  }

  const body = (
    <>
      {design.title?.trim() && (
        <h1
          style={{ color: hasBg ? '#ffffff' : th.titleColor, fontSize: t ? `${Math.round(21 * k)}px` : `clamp(1.85rem, ${4.5 * k}vw, ${4.35 * k}rem)`, textWrap: 'balance' }}
          className="font-extrabold leading-[1.14] tracking-tight drop-shadow-xs"
        >
          {design.title}
        </h1>
      )}
      {design.subtitle?.trim() && (
        <p
          style={{ color: hasBg ? '#fde68a' : th.subtitleColor, fontSize: t ? `${Math.round(12.5 * k)}px` : `clamp(1.05rem, ${2.05 * k}vw, ${2.05 * k}rem)`, textWrap: 'balance' }}
          className={`${t ? 'mt-1' : 'mt-3 sm:mt-4'} font-bold leading-snug max-w-4xl`}
        >
          {design.subtitle}
        </p>
      )}
      {(!!design.title?.trim() || !!design.subtitle?.trim()) && lines.length > 0 && (
        <div aria-hidden="true" style={{ backgroundColor: hasBg ? '#fde047' : th.kickerColor }} className={`${t ? 'w-12 h-[1.5px] mt-2' : 'w-24 h-[2.5px] mt-5 sm:mt-6'} rounded-full opacity-55`} />
      )}
      {lines.length > 0 && (
        <div
          style={{ backgroundColor: hasBg ? 'rgba(15, 23, 42, 0.74)' : th.cardSurface, borderColor: hasBg ? 'rgba(255,255,255,0.2)' : th.borderCss }}
          className={`${t ? 'mt-2.5 px-3.5 py-2 rounded-xl space-y-1' : 'mt-6 sm:mt-7 px-6 sm:px-12 py-5 sm:py-7 rounded-2xl space-y-3 sm:space-y-3.5 shadow-xl backdrop-blur-xs'} border w-full max-w-4xl`}
        >
          {lines.map((line, i) => (
            <div key={i} style={{ color: hasBg ? '#f8fafc' : th.bodyColor, fontSize: t ? `${Math.round(11 * k)}px` : `clamp(1rem, ${1.62 * k}vw, ${1.65 * k}rem)` }} className="font-semibold leading-relaxed flex items-center justify-center gap-2.5 text-center">
              <span aria-hidden="true" style={{ color: hasBg ? '#fde047' : th.kickerColor }} className="font-bold shrink-0">
                ✦
              </span>
              <span>{line}</span>
            </div>
          ))}
        </div>
      )}
    </>
  );
  const bodyClass = `relative z-10 flex-1 flex flex-col items-center justify-center text-center mx-auto w-full min-h-0 ${t ? 'px-5 py-2 max-w-xl' : 'px-8 sm:px-20 py-4 max-w-6xl'}`;

  return (
    <div dir="rtl" style={{ background: th.bgCss }} className="relative w-full h-full overflow-hidden flex flex-col justify-between select-none">
      {hasBg ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={design.bgImageUrl} alt="" aria-hidden="true" referrerPolicy="no-referrer" className="absolute inset-0 w-full h-full object-cover object-center" />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/72 to-slate-950/55" />
        </>
      ) : (
        <div aria-hidden="true" style={{ background: `radial-gradient(circle at 50% 42%, ${th.accentGlow} 0%, transparent 65%)` }} className="pointer-events-none absolute inset-0" />
      )}
      <div aria-hidden="true" style={{ borderColor: hasBg ? 'rgba(250,204,21,0.42)' : th.borderCss }} className={`pointer-events-none absolute ${t ? 'inset-2.5 rounded-xl border' : 'inset-5 sm:inset-8 rounded-3xl border-2'}`} />
      {!t && <div aria-hidden="true" style={{ borderColor: hasBg ? 'rgba(250,204,21,0.16)' : th.borderCss.replace(/0\.\d+\)/, '0.14)') }} className="pointer-events-none absolute inset-7 sm:inset-10 rounded-2xl border hidden sm:block" />}
      <div className={`relative z-10 flex items-center justify-between gap-3 ${t ? 'px-4 pt-3' : 'px-8 sm:px-16 pt-8 sm:pt-12'}`}>
        <div className="flex items-center gap-3 min-w-0">
          {design.badgeText?.trim() && (
            <span style={{ color: hasBg ? '#fde047' : th.kickerColor, fontSize: t ? '11px' : `clamp(0.95rem, ${1.35 * k}vw, ${1.4 * k}rem)` }} className="font-extrabold tracking-wide truncate">
              ✦ {design.badgeText} ✦
            </span>
          )}
        </div>
        {design.showLogo && (
          <div className={`bg-white/95 shadow-md shrink-0 ${t ? 'px-2 py-1 rounded-lg' : 'px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-2xl'}`}>
            <Logo heightPx={t ? 26 : 62} customLogoUrl={logoUrl} />
          </div>
        )}
      </div>
      {animateEntrance ? (
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, delay: 0.08, ease: [0.22, 1, 0.36, 1] }} className={bodyClass}>
          {body}
        </motion.div>
      ) : (
        <div className={bodyClass}>{body}</div>
      )}
      <div className={`relative z-10 flex items-center justify-center text-center ${t ? 'px-4 pb-2.5' : 'px-8 sm:px-12 pb-8 sm:pb-12'}`}>
        {design.footerText?.trim() && (
          <span style={{ color: hasBg ? 'rgba(255,255,255,0.88)' : th.subtitleColor, fontSize: t ? '9.5px' : `clamp(0.85rem, ${1.15 * k}vw, ${1.15 * k}rem)` }} className="font-bold tracking-wide opacity-90">
            {design.footerText}
          </span>
        )}
      </div>
    </div>
  );
}
