import 'server-only';

export const PAGE_SIZE = 50;

/** Supabase returns at most this many rows per request (supabase/config.toml, max_rows). */
const BATCH = 1000;

type Reply = { data: unknown; error: { code?: string } | null };

/** Errors carry the code only: database messages can quote personal data. */
export function rows<T>({ data, error }: Reply): T[] {
  if (error) throw new Error(`Database read failed (${error.code || 'no code'})`);
  return (data ?? []) as T[];
}

/** Every row of a query, in batches. The query must have a stable order. */
export async function allRows<T>(query: (from: number, to: number) => PromiseLike<Reply>): Promise<T[]> {
  const all: T[] = [];
  for await (const batch of batches<T>(query)) all.push(...batch);
  return all;
}

export async function* batches<T>(query: (from: number, to: number) => PromiseLike<Reply>): AsyncGenerator<T[]> {
  for (let from = 0; ; from += BATCH) {
    const batch = rows<T>(await query(from, from + BATCH - 1));
    yield batch;
    if (batch.length < BATCH) return;
  }
}

export type Page<T> = { items: T[]; total: number; page: number; pages: number };

/** One page of a query made with `count: 'exact'`. */
export async function pageOf<T>(page: number, query: (from: number, to: number) => PromiseLike<Reply & { count: number | null }>): Promise<Page<T>> {
  const from = (page - 1) * PAGE_SIZE;
  const reply = await query(from, from + PAGE_SIZE - 1);
  // The page number is past the end, for example after a delete. Go back to the first one.
  if (reply.error?.code === 'PGRST103' && page > 1) return pageOf(1, query);
  const items = rows<T>(reply);
  const total = reply.count ?? items.length;
  return { items, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}
