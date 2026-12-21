import type { Metadata, Viewport } from 'next';
import PhoneApp from '@/components/PhoneApp';

export const metadata: Metadata = {
  title: 'לוח למורים – ישיבת נשמת התורה',
  appleWebApp: { capable: true, title: 'לוח הישיבה' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0f3d2e',
};

export default function Page() {
  return <PhoneApp />;
}
