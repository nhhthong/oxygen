'use client';

import {use, type CSSProperties} from 'react';
import NextLink from 'next/link';
import {useRouter} from 'next/navigation';
import {useTranslations} from 'next-intl';
import {ClockIcon, ExclamationTriangleIcon} from '@heroicons/react/24/outline';
import {VStack} from '@astryxdesign/core/Layout';
import {Center} from '@astryxdesign/core/Center';
import {Heading, Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Link} from '@astryxdesign/core/Link';
import {Banner} from '@astryxdesign/core/Banner';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {Spinner} from '@astryxdesign/core/Spinner';
import {ApiError} from '@/api/client';
import {useLogout, useSession} from '@/api/auth';
import {useAcceptInvite, useInvitePreview} from '@/api/workspaces';
import {Brand} from '@/components/Brand';

const pageStyle: CSSProperties = {minHeight: '100vh', backgroundColor: 'var(--color-background-body)'};
const contentStyle: CSSProperties = {width: '100%', maxWidth: 440};

export default function InvitePage({params}: {params: Promise<{token: string}>}) {
  const {token} = use(params);
  const t = useTranslations('Invite');
  const router = useRouter();
  const preview = useInvitePreview(token);
  const session = useSession({enabled: preview.isSuccess});
  const accept = useAcceptInvite(token);
  const logout = useLogout();

  const invitePath = `/invite/${encodeURIComponent(token)}`;
  const loginHref = `/login?next=${encodeURIComponent(invitePath)}`;
  const signupHref = `/signup?next=${encodeURIComponent(invitePath)}`;

  const previewErrorCode = preview.error instanceof ApiError ? preview.error.code : null;
  const previewStatus = preview.error instanceof ApiError ? preview.error.status : null;
  const isNotFound = previewStatus === 404 || previewErrorCode === 'invite_not_found';
  const isExpired = previewStatus === 410 || previewErrorCode === 'invite_expired';

  const renderContent = () => {
    if (preview.isPending || (preview.isSuccess && session.isPending)) {
      return (
        <Center padding={6}>
          <Spinner size="lg" label={t('loading')} />
        </Center>
      );
    }

    if (isNotFound) {
      return (
        <VStack gap={4} hAlign="center">
          <EmptyState
            headingLevel={1}
            icon={<Icon icon={ExclamationTriangleIcon} size="lg" />}
            title={t('notFoundTitle')}
            description={t('notFoundBody')}
          />
          <Link href="/login" type="supporting">
            {t('backToLogin')}
          </Link>
        </VStack>
      );
    }

    if (isExpired) {
      return (
        <VStack gap={4} hAlign="center">
          <EmptyState
            headingLevel={1}
            icon={<Icon icon={ClockIcon} size="lg" />}
            title={t('expiredTitle')}
            description={t('expiredBody')}
          />
          <Link href="/login" type="supporting">
            {t('backToLogin')}
          </Link>
        </VStack>
      );
    }

    if (preview.isError || !preview.data) {
      return (
        <VStack gap={4} hAlign="stretch">
          <Banner status="error" title={t('failed')} />
          <VStack hAlign="center">
            <Link href="/login" type="supporting">
              {t('backToLogin')}
            </Link>
          </VStack>
        </VStack>
      );
    }

    const invite = preview.data;
    const signedInUser = session.data?.user ?? null;
    const emailMatches =
      signedInUser !== null && signedInUser.email.toLowerCase() === invite.email.toLowerCase();

    return (
      <VStack gap={4} hAlign="stretch">
        <VStack gap={1} hAlign="center">
          <Heading level={2} accessibilityLevel={1}>
            {t('title', {workspace: invite.workspaceName})}
          </Heading>
          <Text type="body" color="secondary" size="sm" justify="center">
            {t('subtitle', {email: invite.email})}
          </Text>
        </VStack>

        {!signedInUser ? (
          <VStack gap={3} hAlign="stretch">
            <Text type="body" color="secondary" size="sm" justify="center">
              {t('unauthenticatedBody', {email: invite.email})}
            </Text>
            <Button label={t('signIn')} variant="primary" size="lg" href={loginHref} as={NextLink} />
            <Button label={t('signUp')} variant="secondary" size="lg" href={signupHref} as={NextLink} />
          </VStack>
        ) : emailMatches ? (
          <VStack gap={3} hAlign="stretch">
            {accept.isError && <Banner status="error" title={t('failed')} />}
            <Button
              label={t('accept')}
              variant="primary"
              size="lg"
              isLoading={accept.isPending}
              onClick={() =>
                accept.mutate(undefined, {
                  onSuccess: (res) => router.push(`/${res.workspace.slug}/home`),
                })
              }
            />
          </VStack>
        ) : (
          <VStack gap={3} hAlign="stretch">
            <Banner
              status="warning"
              title={t('mismatchTitle')}
              description={t('mismatchBody', {
                signedInEmail: signedInUser.email,
                invitedEmail: invite.email,
              })}
            />
            <Button
              label={t('switchAccount')}
              variant="secondary"
              size="lg"
              isLoading={logout.isPending}
              onClick={() =>
                logout.mutate(undefined, {
                  onSuccess: () => router.push(loginHref),
                })
              }
            />
          </VStack>
        )}
      </VStack>
    );
  };

  return (
    <Center role="main" axis="both" padding={6} style={pageStyle}>
      <VStack gap={4} hAlign="center" style={contentStyle}>
        <Brand />
        <Card padding={8} width="100%">
          {renderContent()}
        </Card>
      </VStack>
    </Center>
  );
}
