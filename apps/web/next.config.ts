import type {NextConfig} from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const nextConfig: NextConfig = {
  transpilePackages: ['@oxygen-pm/shared'],
  experimental: {
    // Keeps Server Components that import from the package root from shipping every client component.
    optimizePackageImports: ['@astryxdesign/core'],
  },
};

export default withNextIntl(nextConfig);
