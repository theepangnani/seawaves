import { Hero } from '@/components/Hero';
import Content from '@/content/home.mdx';

export default function HomePage() {
  return (
    <>
      <Hero />
      {/* The "Open for enrollment" programs band goes here, on the white `page` surface so it meets the wave. */}
      <Content />
    </>
  );
}
