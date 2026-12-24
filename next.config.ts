import createMDX from '@next/mdx';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  pageExtensions: ['ts', 'tsx', 'mdx'],
  poweredByHeader: false,
  // No `images.remotePatterns` on purpose. Program covers are served as they are: a copy in the image
  // optimiser's cache would outlive a cover that was removed.
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      ],
    },
    // Every page and API answer, but not files. The host's CDN could otherwise keep a page after a switch is
    // turned off, or one that points at scripts an update has replaced.
    ...['/((?!_next/|.*\\.\\w+$).*)', '/api/:path*'].map((source) => ({
      source,
      headers: [{ key: 'Cache-Control', value: 'private, no-store' }],
    })),
  ],
};

export default createMDX()(nextConfig);
