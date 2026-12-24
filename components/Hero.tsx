import Image from 'next/image';
import { ButtonLink } from './ui/Button';
import { WaveSvg } from './WaveSvg';

/** Home's page top: the only h1, the crest and the page's one primary action. */
export function Hero() {
  return (
    <header data-surface="navy" className="bg-navy">
      <div className="mx-auto grid max-w-page items-center gap-8 px-4 pt-6 sm:px-6 sm:pt-10 lg:grid-cols-2">
        {/* COPY: pending owner approval */}
        <div className="grid justify-items-start gap-6">
          <h1 className="text-4xl sm:text-5xl">The waves never stop. Neither do we.</h1>
          <p className="max-w-prose text-lg text-ink-muted">
            A non-profit youth soccer club in Markham, for all ages and abilities. A safe, fun place to play, learn and
            keep getting better.
          </p>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/programs">See programs</ButtonLink>
            <ButtonLink href="/contact" variant="secondary">Contact us</ButtonLink>
          </div>
        </div>
        {/* Half width on phones: the headline, not the image, is then the largest paint. */}
        <Image
          src="/logo.png"
          alt="Seawaves Academy crest: a soccer ball between two breaking waves. Est. 2023."
          width={800}
          height={800}
          sizes="(min-width: 40rem) 30rem, 50vw"
          preload
          fetchPriority="high"
          className="h-auto w-1/2 max-w-dialog justify-self-center sm:w-full"
        />
      </div>
      <WaveSvg />
    </header>
  );
}
