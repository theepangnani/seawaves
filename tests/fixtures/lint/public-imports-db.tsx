// Deliberately wrong. tests/unit/lintGuard.test.ts lints it as if it were a public page.
import { createServiceClient } from '@/lib/db/service';
import { createSessionClient } from '../../lib/db/session';
import { createClient } from '@supabase/supabase-js';

export default async function Page() {
  const lazy = await import('@/lib/db/service');
  return <p>{[createServiceClient, createSessionClient, createClient, lazy].length}</p>;
}
