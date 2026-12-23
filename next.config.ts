import createMDX from '@next/mdx';
import type { NextConfig } from 'next';

// Program covers come from the project's own public Storage bucket, and nowhere else.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL) : null;

const nextConfig: NextConfig = {
  pageExtensions: ['ts', 'tsx', 'mdx'],
  poweredByHeader: false,
  images: {
    remotePatterns: supabaseUrl
      ? [{
          protocol: supabaseUrl.protocol === 'http:' ? 'http' : 'https',
          hostname: supabaseUrl.hostname,
          port: supabaseUrl.port,
          pathname: '/storage/v1/object/public/program-covers/**',
        }]
      : [],
    // Next refuses to optimise images from private addresses. Allowed only when Supabase itself is local.
    dangerouslyAllowLocalIP: ['127.0.0.1', 'localhost'].includes(supabaseUrl?.hostname ?? ''),
  },
};

export default createMDX()(nextConfig);
