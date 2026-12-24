import 'server-only';
import { createServiceClient } from '@/lib/db/service';

/** Admin user ids to something readable: "You", or the admin's sign-in email. Call after requireAdmin(). */
export async function adminNames(ids: readonly (string | null)[], self: string): Promise<(id: string | null) => string> {
  const names = new Map([[self, 'You']]);
  const others = [...new Set(ids)].filter((id): id is string => id !== null && id !== self);
  if (others.length) {
    const { auth } = createServiceClient();
    await Promise.all(others.map(async (id) => {
      const { data } = await auth.admin.getUserById(id).catch(() => ({ data: { user: null } }));
      if (data.user?.email) names.set(id, data.user.email);
    }));
  }
  return (id) => (id === null ? 'Unknown' : names.get(id) ?? `Admin ${id.slice(0, 8)}`);
}
