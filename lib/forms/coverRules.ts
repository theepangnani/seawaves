/** Cover image rules, shared by the admin form and the server. The storage bucket enforces the same limits. */

export const COVER_BUCKET = 'program-covers';
export const COVER_MAX_BYTES = 5 * 1024 * 1024;

// No SVG: it can carry scripts.
const EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' } as const;
export type CoverType = keyof typeof EXTENSIONS;
export const COVER_TYPES = Object.keys(EXTENSIONS) as CoverType[];

export const coverExtension = (type: string): string | null =>
  Object.hasOwn(EXTENSIONS, type) ? EXTENSIONS[type as CoverType] : null;

/** The message to show, or null when the file is fine. */
export function coverProblem(file: { type: string; size: number }): string | null {
  if (!coverExtension(file.type)) return 'Choose a JPG, PNG or WebP image.';
  if (!Number.isInteger(file.size) || file.size <= 0) return 'This file is empty. Choose another image.';
  if (file.size > COVER_MAX_BYTES) return 'This image is over 5 MB. Choose a smaller one.';
  return null;
}

export const coverUrl = (path: string) =>
  `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${COVER_BUCKET}/${path}`;
