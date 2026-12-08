import type {NextConfig} from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const apiUrl = process.env.API_URL ?? (process.env.NEXT_PUBLIC_API_MOCKING === 'disabled' ? 'http://localhost:3001' : undefined);

const nextConfig: NextConfig = {
  transpilePackages: ['@oxygen-pm/shared'],
  experimental: {
    // Keeps Server Components that import from the package root from shipping every client component.
    optimizePackageImports: ['@astryxdesign/core'],
    // The rewrite to the API buffers bodies and cuts them at 10 MB by default; attachments allow 25 MB.
    proxyClientMaxBodySize: '26mb',
  },
  ...(apiUrl
    ? {
        async rewrites() {
          return [
            {source: '/api/:path*', destination: `${apiUrl}/api/:path*`},
            {source: '/socket.io', destination: `${apiUrl}/socket.io/`},
            {source: '/socket.io/:path*', destination: `${apiUrl}/socket.io/:path*`},
            {source: '/mcp', destination: `${apiUrl}/mcp`},
            {source: '/mcp/:path*', destination: `${apiUrl}/mcp/:path*`},
          ];
        },
      }
    : {}),
};

export default withNextIntl(nextConfig);
