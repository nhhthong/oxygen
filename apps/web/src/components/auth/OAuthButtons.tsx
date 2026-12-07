'use client';

import {useTranslations} from 'next-intl';
import type {OAuthProvider} from '@oxygen-pm/shared';
import {Grid} from '@astryxdesign/core/Grid';
import {Button} from '@astryxdesign/core/Button';
import {Divider} from '@astryxdesign/core/Divider';
import {useToast} from '@astryxdesign/core/Toast';
import {useSocialSignIn} from '@/api/auth';
import {ApiError} from '@/api/client';

const GitHubIcon = () => (
  <svg viewBox="0 0 24 24" width={16} height={16} fill="currentColor" aria-hidden="true">
    <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.69 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" />
  </svg>
);

const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" width={16} height={16} aria-hidden="true">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" fill="#34A853" />
    <path d="M5.84 14.09a6.6 6.6 0 0 1 0-4.18V7.07H2.18a11 11 0 0 0 0 9.86l3.66-2.84z" fill="#FBBC05" />
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A11 11 0 0 0 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" fill="#EA4335" />
  </svg>
);

/** GitHub and Google sign-in: sends the browser to the provider, or says the server has no credentials for it. */
export function OAuthButtons() {
  const t = useTranslations('Auth');
  const showToast = useToast();
  const signIn = useSocialSignIn();
  const start = (provider: OAuthProvider, name: string) =>
    signIn.mutate(provider, {
      onSuccess: ({url}) => window.location.assign(url),
      onError: (error) => {
        const unavailable = error instanceof ApiError && error.status === 404;
        showToast({body: t(unavailable ? 'oauthUnavailable' : 'oauthFailed', {provider: name}), uniqueID: `oauth-${provider}`});
      },
    });
  const isStarting = (provider: OAuthProvider) => signIn.isPending && signIn.variables === provider;
  return (
    <>
      <Divider label={t('orContinueWith')} />
      <Grid columns={2} gap={3} justify="stretch">
        <Button label="GitHub" variant="secondary" icon={<GitHubIcon />} size="lg" isLoading={isStarting('github')} onClick={() => start('github', 'GitHub')} />
        <Button label="Google" variant="secondary" icon={<GoogleIcon />} size="lg" isLoading={isStarting('google')} onClick={() => start('google', 'Google')} />
      </Grid>
    </>
  );
}
