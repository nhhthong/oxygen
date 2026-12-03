'use client';

import {useState} from 'react';
import Link from 'next/link';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {Theme} from '@astryxdesign/core/theme';
import {LinkProvider} from '@astryxdesign/core/Link';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';
import {MockProvider} from '@/mocks/MockProvider';

export function Providers({children}: {children: React.ReactNode}) {
  const [queryClient] = useState(() => new QueryClient({defaultOptions: {queries: {retry: false}}}));
  return (
    <MockProvider>
      <QueryClientProvider client={queryClient}>
        <Theme theme={neutralTheme} mode="system">
          <LinkProvider component={Link}>{children}</LinkProvider>
        </Theme>
      </QueryClientProvider>
    </MockProvider>
  );
}
