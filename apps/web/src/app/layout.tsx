import type { Metadata, Viewport } from 'next';
import '@/styles/tokens.css';
import './globals.css';
import { Providers } from '@/components/providers';

export const metadata: Metadata = {
  title: {
    default: 'Blanket Run - Local winter relief',
    template: '%s · Blanket Run',
  },
  description:
    'A local coordination platform where shelters request winter essentials, collection centres share supplies and volunteers deliver them.',
};

export const viewport: Viewport = {
  themeColor: '#F5F2EA',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
