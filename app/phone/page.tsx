import type { Metadata, Viewport } from 'next';
import PhoneApp from '@/components/PhoneApp';

export const metadata: Metadata = {
  title: 'לוח למורים – ישיבת נשמת התורה',
  manifest: '/phone.webmanifest',
  icons: { icon: '/icons/icon-192.png', apple: '/icons/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: 'נשמת התורה' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0f3d2e',
};

export default function Page() {
  return <PhoneApp />;
}
