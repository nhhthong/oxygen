'use client';

import {use, useEffect, type ReactNode} from 'react';
import {useRouter} from 'next/navigation';
import {useTranslations} from 'next-intl';
import {Center} from '@astryxdesign/core/Center';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Text} from '@astryxdesign/core/Text';
import {ApiError} from '@/api/client';
import {useSession} from '@/api/auth';
import {AppFrame} from '@/components/shell/AppFrame';

/** Every workspace page needs a session; without one the user goes to log in. */
export default function WorkspaceLayout({
  children,
  drawer,
  params,
}: {
  children: ReactNode;
  /** Task detail opened from a list (intercepting route in `@drawer`). */
  drawer: ReactNode;
  params: Promise<{ws: string}>;
}) {
  const {ws} = use(params);
  const t = useTranslations('Shell');
  const router = useRouter();
  const session = useSession();
  const unauthenticated = session.error instanceof ApiError && session.error.status === 401;

  useEffect(() => {
    if (unauthenticated) router.replace('/login');
  }, [unauthenticated, router]);

  if (!session.data) {
    return (
      <Center axis="both" style={{minHeight: '100vh'}}>
        {session.isError && !unauthenticated ? (
          <Text type="body">{t('loadFailed')}</Text>
        ) : (
          <Spinner size="lg" aria-label={t('loading')} />
        )}
      </Center>
    );
  }
  return (
    <AppFrame ws={ws} session={session.data}>
      {children}
      {drawer}
    </AppFrame>
  );
}
