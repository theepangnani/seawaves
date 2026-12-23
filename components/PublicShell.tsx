import type { ReactNode } from 'react';
import { Footer } from './Footer';
import { Nav } from './Nav';

/** Public page frame. app/(public) and app/programs both use it through their layouts. */
export function PublicShell({ children }: { children: ReactNode }) {
  return (
    <>
      <Nav />
      <main id="main" tabIndex={-1}>{children}</main>
      <Footer />
    </>
  );
}
