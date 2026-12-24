import Image from 'next/image';

type PhotoSlotProps = { caption: string } & (
  | { src?: undefined; alt?: undefined }
  /** A file in public/images. Nobody in it may be identifiable: no faces, names or jersey numbers. */
  | { src: string; alt: string }
);

/** A captioned 16:9 photo, or its reserved place until there is one. */
export function PhotoSlot({ caption, src, alt }: PhotoSlotProps) {
  return (
    <figure className="grid content-start gap-2">
      <div className="relative grid aspect-16/9 place-items-center overflow-hidden rounded-lg border border-line bg-tint-soft">
        {src ? (
          <Image src={src} alt={alt} fill sizes="(min-width: 64rem) 22rem, 100vw" className="object-cover" />
        ) : (
          <span className="text-ink-muted">Photo to come</span>
        )}
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
