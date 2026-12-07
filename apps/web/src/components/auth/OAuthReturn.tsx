'use client';

import {useEffect} from 'react';
import {useRouter, useSearchParams} from 'next/navigation';
import {useTranslations} from 'next-intl';
import type {Session} from '@oxygen-pm/shared';
import {Banner} from '@astryxdesign/core/Banner';
import {useSession} from '@/api/auth';

/** Where a signed-in person starts: their first workspace, or onboarding. */
export function startPath(session: Session) {
  const first = session.workspaces[0];
  return first ? `/${first.slug}/home` : '/onboarding';
}

/** Handles the return from GitHub or Google: `?oauth=1` routes the new session, `?error=` explains a failure. */
export function OAuthReturn() {
  const t = useTranslations('Auth');
  const router = useRouter();
  const params = useSearchParams();
  const error = params.get('error');
  const session = useSession({enabled: params.has('oauth') && !error});

  useEffect(() => {
    if (session.data) router.replace(startPath(session.data));
  }, [session.data, router]);

  if (!error && !session.isError) return null;
  return <Banner status="error" title={t(error === 'account_not_linked' ? 'oauthNotLinked' : 'oauthFailed')} />;
}
