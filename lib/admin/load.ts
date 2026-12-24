import 'server-only';

/** Null when the read failed, so the page can show its error state. Logs what failed, never the data. */
export async function load<T>(what: string, read: () => Promise<T>): Promise<{ data: T } | null> {
  try {
    return { data: await read() };
  } catch (error) {
    console.error(`Could not load ${what}:`, error instanceof Error ? error.message : 'unknown');
    return null;
  }
}
