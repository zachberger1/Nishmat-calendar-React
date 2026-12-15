'use client';

export const OFFICIAL_LOGO = '/logo.jpg';

export default function Logo({
  onClick,
  isAdminUnlocked = false,
  heightPx = 78,
  customLogoUrl,
  altText = 'ישיבת נשמת התורה',
}: {
  onClick?: () => void;
  isAdminUnlocked?: boolean;
  heightPx?: number;
  customLogoUrl?: string;
  altText?: string;
}) {
  const src = customLogoUrl && customLogoUrl.trim() !== '' ? customLogoUrl.trim() : OFFICIAL_LOGO;
  const img = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={altText}
      draggable={false}
      referrerPolicy="no-referrer"
      style={{ height: `${heightPx}px` }}
      className={`w-auto max-w-[220px] object-contain ${onClick ? 'pointer-events-none' : ''}`}
    />
  );
  if (!onClick) return <div className="flex items-center justify-center shrink-0 select-none relative">{img}</div>;
  return (
    <div className="relative flex flex-col items-center justify-center shrink-0 select-none">
      <button
        type="button"
        tabIndex={isAdminUnlocked ? 0 : -1}
        onClick={onClick}
        aria-label={altText}
        className={`flex items-center justify-center shrink-0 bg-transparent border-0 p-0 pb-2 -mb-2 rounded-xl select-none relative focus:outline-none ${isAdminUnlocked ? 'cursor-pointer hover:opacity-90' : 'cursor-default'}`}
      >
        {img}
      </button>
    </div>
  );
}
