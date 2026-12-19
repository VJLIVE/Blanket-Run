import type { Metadata, Viewport } from 'next';
import { Archivo, Fraunces } from 'next/font/google';
import '@/styles/tokens.css';
import './globals.css';
import { Providers } from '@/components/providers';

const archivo = Archivo({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-archivo',
  display: 'swap',
});

const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-fraunces',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'Blanket Run — Winter relief',
    template: '%s · Blanket Run',
  },
  description:
    'Connecting local shelters, collection centres and volunteers so winter supplies reach people who need them.',
};

export const viewport: Viewport = {
  themeColor: '#EBEBEA',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${archivo.variable} ${fraunces.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
