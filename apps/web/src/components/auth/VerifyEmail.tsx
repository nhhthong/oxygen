'use client';

import {useRouter} from 'next/navigation';
import {useTranslations} from 'next-intl';
import {EnvelopeIcon} from '@heroicons/react/24/outline';
import {VStack} from '@astryxdesign/core/Layout';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {useToast} from '@astryxdesign/core/Toast';
import {useResendVerification} from '@/api/auth';

/**
 * "Check your email" state of `/signup`. There is no mail in phase 1, so "Continue" stands in for the emailed link.
 */
export function VerifyEmail({email, nextPath}: {email: string; nextPath?: string | null}) {
  const t = useTranslations('Signup');
  const router = useRouter();
  const showToast = useToast();
  const resend = useResendVerification();

  return (
    <VStack gap={4} hAlign="stretch" width="100%">
      <EmptyState
        headingLevel={1}
        icon={<Icon icon={EnvelopeIcon} size="lg" />}
        title={t('verifyTitle')}
        description={t('verifyBody', {email})}
      />
      <Button label={t('continue')} variant="primary" size="lg" onClick={() => router.push(nextPath ?? '/onboarding')} />
      <Button
        label={t('resend')}
        variant="secondary"
        size="lg"
        isLoading={resend.isPending}
        onClick={() =>
          resend.mutate(email, {
            onSuccess: () => showToast({body: t('resent', {email}), uniqueID: 'resend-verification'}),
            onError: () => showToast({body: t('failed'), uniqueID: 'resend-verification'}),
          })
        }
      />
    </VStack>
  );
}
