'use client';

import {useState} from 'react';
import Link from 'next/link';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {Theme} from '@astryxdesign/core/theme';
import {LinkProvider} from '@astryxdesign/core/Link';
import {InternationalizationProvider} from '@astryxdesign/core/i18n';
import viVN from '@astryxdesign/core/locales/vi-VN.generated.js';
import {useLocale} from 'next-intl';
import {MockProvider} from '@/mocks/MockProvider';
import {defaultThemeSlug, themes} from '../astryx-themes';

// Astryx's own strings ("Optional", "Dismiss", ...) follow the app locale.
const astryxLocale = {en: 'en', vi: 'vi-VN'} as const;
const astryxMessages = {'vi-VN': viVN};

export function Providers({children}: {children: React.ReactNode}) {
  const locale = useLocale() as keyof typeof astryxLocale;
  const [queryClient] = useState(() => new QueryClient({defaultOptions: {queries: {retry: false}}}));
  return (
    <MockProvider>
      <QueryClientProvider client={queryClient}>
        <InternationalizationProvider locale={astryxLocale[locale] ?? 'en'} messages={astryxMessages}>
          <Theme theme={themes[defaultThemeSlug]} mode="system">
            <LinkProvider component={Link}>{children}</LinkProvider>
          </Theme>
        </InternationalizationProvider>
      </QueryClientProvider>
    </MockProvider>
  );
}
