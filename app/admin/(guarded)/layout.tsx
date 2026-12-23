import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AdminNav } from '@/components/AdminNav';
import { requireAdmin } from '@/lib/auth/requireAdmin';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: { default: 'Admin', template: '%s | Seawaves Admin' },
  robots: { index: false, follow: false },
};

/**
 * This check is not enough on its own: Next.js renders layouts and pages separately, and a layout does not
 * re-run on client navigation. Every page, action and route under /admin calls requireAdmin() itself, first.
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  return (
    <>
      <AdminNav />
      <main id="main" tabIndex={-1}>{children}</main>
    </>
  );
}
