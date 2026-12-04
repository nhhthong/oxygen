import type {NextConfig} from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const apiUrl = process.env.API_URL ?? (process.env.NEXT_PUBLIC_API_MOCKING === 'disabled' ? 'http://localhost:3001' : undefined);

const nextConfig: NextConfig = {
  transpilePackages: ['@oxygen-pm/shared'],
  experimental: {
    // Keeps Server Components that import from the package root from shipping every client component.
    optimizePackageImports: ['@astryxdesign/core'],
  },
  ...(apiUrl
    ? {
        async rewrites() {
          return [
            {source: '/api/:path*', destination: `${apiUrl}/api/:path*`},
            {source: '/socket.io/:path*', destination: `${apiUrl}/socket.io/:path*`},
          ];
        },
      }
    : {}),
};

export default withNextIntl(nextConfig);
