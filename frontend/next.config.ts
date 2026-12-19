import type { NextConfig } from 'next';

import env from '@/config/env';

const nextConfig: NextConfig = {
  typedRoutes: true,
  reactCompiler: true,

  // Prefetch the static parts of a route while dynamic content loads on demand.
  cacheComponents: true,
  partialPrefetching: true,

  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },

  rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: `${env.API_BASE_URL}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
