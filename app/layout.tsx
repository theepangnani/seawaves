import type { Metadata, Viewport } from 'next';
import { Baloo_2, Inter } from 'next/font/google';
import type { ReactNode } from 'react';
import { ToastProvider } from '@/components/ui/Toast';
import './globals.css';

const display = Baloo_2({ subsets: ['latin'], weight: ['700', '800'], variable: '--face-display' });
const body = Inter({ subsets: ['latin'], variable: '--face-body' });

const DESCRIPTION = 'Non-profit youth soccer club in Markham, Ontario. Est. 2023.';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL || 'http://localhost:3000'),
  title: { default: 'Seawaves Academy', template: '%s | Seawaves Academy' },
  description: DESCRIPTION,
  openGraph: {
    type: 'website',
    siteName: 'Seawaves Academy',
    title: 'Seawaves Academy',
    description: DESCRIPTION,
    images: [{ url: '/og-default.jpg', width: 1200, height: 630, alt: 'Seawaves Academy crest' }],
  },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = { colorScheme: 'light' };

/** Document only. Page frames live in PublicShell and app/admin/(guarded)/layout.tsx. */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-CA" className={`${display.variable} ${body.variable}`} data-scroll-behavior="smooth">
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="absolute top-2 left-2 z-50 -translate-y-20 rounded-md bg-page px-4 py-3 font-bold text-navy focus:translate-y-0"
        >
          Skip to main content
        </a>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
