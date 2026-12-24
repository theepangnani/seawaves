import type { ReactNode } from 'react';
import { AdminNav } from '@/components/AdminNav';
import { requireAdmin } from '@/lib/auth/requireAdmin';

export const dynamic = 'force-dynamic';
// No metadata here: a layout's title and robots tags also reach the 404 that outsiders get.

/**
 * This check is not enough on its own. Next.js renders the page even when its layout answers 404, and sends
 * the page's content to the visitor. So every page, action and route under /admin starts with its own
 * `await requireAdmin()`. tests/unit/adminGuard.test.ts checks the pages and routes.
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
