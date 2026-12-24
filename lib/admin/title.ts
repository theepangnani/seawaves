import 'server-only';
import type { Metadata } from 'next';
import { requireAdmin } from '@/lib/auth/requireAdmin';

/** Page title for admins only: a plain `metadata` export would also reach the 404 that outsiders get. */
export const adminTitle = (title: string) => async (): Promise<Metadata> => {
  await requireAdmin();
  return { title, robots: { index: false } };
};
