import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'לוח שנה – ישיבת נשמת התורה',
  description: 'לוח האירועים של ישיבת נשמת התורה',
  icons: { icon: '/logo.png' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0F172A',
};

const FONTS =
  'https://fonts.googleapis.com/css2?family=Assistant:wght@400;600;700;800&family=Frank+Ruhl+Libre:wght@400;700;900&family=Fredoka:wght@400;600;700&family=Heebo:wght@400;500;700;800;900&family=JetBrains+Mono:wght@500;700;800&family=Miriam+Libre:wght@400;700&family=Rubik:wght@400;500;600;700;800;900&family=Secular+One&family=Varela+Round&display=swap';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href={FONTS} />
      </head>
      <body>{children}</body>
    </html>
  );
}
