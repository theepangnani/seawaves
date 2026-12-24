'use client';

import Image from 'next/image';
import { useState } from 'react';
import { discardCover, uploadCover } from '@/app/admin/(guarded)/programs/actions';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { Icon } from '@/components/ui/icons';
import { COVER_TYPES, coverProblem, coverTooSmall, coverUrl } from '@/lib/forms/coverRules';

const FAILED = 'The image was not uploaded. Try again.';

type CoverFieldProps = {
  path: string | null;
  /** The cover the program has now. Any other upload that is replaced or removed is deleted at once. */
  saved: string | null;
  error?: string;
  uploading: boolean;
  onUploading: (uploading: boolean) => void;
  onChange: (path: string | null) => void;
};

/** Uploads as soon as a file is chosen. The program keeps it only when it is saved. */
export function CoverField({ path, saved, error, uploading, onUploading, onChange }: CoverFieldProps) {
  const [problem, setProblem] = useState<string | null>(null);

  async function choose(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (!file) return;
    setProblem(null);
    onChange(path); // clears an error left by the last save
    const refused = coverProblem(file) ?? (await sizeProblem(file)) ?? (await upload(file));
    if (refused) setProblem(refused);
    // Lets the same file be chosen again after a failure.
    input.value = '';
  }

  /** Best effort: if it fails, the image stays at an address nobody has seen. */
  function discard() {
    if (path && path !== saved) discardCover(path).catch(() => {});
  }

  async function upload(file: File): Promise<string | null> {
    onUploading(true);
    try {
      const issued = await uploadCover({ type: file.type, size: file.size });
      if (!issued.ok) return issued.message;
      const response = await fetch(issued.uploadUrl, {
        method: 'PUT',
        headers: { 'content-type': file.type, 'cache-control': 'max-age=3600' },
        body: file,
      });
      if (!response.ok) return FAILED;
      discard();
      onChange(issued.path);
      return null;
    } catch {
      return FAILED;
    } finally {
      onUploading(false);
    }
  }

  return (
    <div className="grid gap-3">
      <Field
        label="Cover image"
        optional
        help="JPG, PNG or WebP, up to 5 MB and at least 1200 × 630 pixels, for Facebook. Don’t use a photo that shows who a child is."
        error={error ?? problem}
      >
        <Input
          type="file"
          accept={COVER_TYPES.join(',')}
          disabled={uploading}
          onChange={(event) => choose(event.currentTarget)}
          className="file:mr-3 file:border-0 file:bg-transparent file:font-bold file:text-heading"
        />
      </Field>
      <div role="status">
        {uploading && <p className="flex items-center gap-2 text-ink-muted"><Icon name="spinner" /> Uploading the image…</p>}
        {!uploading && path && <p className="sr-only">Cover image ready</p>}
      </div>
      {path && !uploading && (
        <div className="grid justify-items-start gap-3">
          <div className="relative aspect-[1200/630] w-full overflow-hidden rounded-md border border-line bg-tint">
            <Image key={path} src={coverUrl(path)} alt="The program’s cover" fill sizes="36rem" className="object-cover" />
          </div>
          <Button variant="secondary" onClick={() => { setProblem(null); discard(); onChange(null); }}>Remove cover image</Button>
        </div>
      )}
    </div>
  );
}

/** Opens the image, so a file that only looks like one by its name is refused too. */
async function sizeProblem(file: File): Promise<string | null> {
  try {
    const image = await createImageBitmap(file);
    const problem = coverTooSmall(image);
    image.close();
    return problem;
  } catch {
    return 'This file could not be opened as an image. Choose another one.';
  }
}
