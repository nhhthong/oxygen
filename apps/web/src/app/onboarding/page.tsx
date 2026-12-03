'use client';

import {useState, type CSSProperties} from 'react';
import {useRouter} from 'next/navigation';
import {useTranslations} from 'next-intl';
import {LockClosedIcon} from '@heroicons/react/24/outline';
import type {Workspace} from '@oxygen-pm/shared';
import {VStack} from '@astryxdesign/core/Layout';
import {Center} from '@astryxdesign/core/Center';
import {Card} from '@astryxdesign/core/Card';
import {Heading, Text} from '@astryxdesign/core/Text';
import {Stepper, Step} from '@astryxdesign/core/Stepper';
import {Spinner} from '@astryxdesign/core/Spinner';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {useSession} from '@/api/auth';
import {Brand} from '@/components/Brand';
import {InviteStep} from './InviteStep';
import {WorkspaceStep} from './WorkspaceStep';

// Two-step layout after the Astryx `form-wizard` template.
const pageStyle: CSSProperties = {minHeight: '100vh', backgroundColor: 'var(--color-background-body)'};
const contentStyle: CSSProperties = {width: '100%', maxWidth: 560};

export default function OnboardingPage() {
  const t = useTranslations('Onboarding');
  const router = useRouter();
  const session = useSession();
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const goHome = () => workspace && router.push(`/${workspace.slug}/home`);

  if (session.isPending) {
    return (
      <Center role="main" axis="both" style={pageStyle}>
        <Spinner size="lg" />
      </Center>
    );
  }

  if (session.isError) {
    return (
      <Center role="main" axis="both" padding={6} style={pageStyle}>
        <EmptyState
          headingLevel={1}
          icon={<Icon icon={LockClosedIcon} size="lg" />}
          title={t('signInTitle')}
          description={t('signInBody')}
          actions={<Button label={t('signIn')} variant="primary" href="/login" />}
        />
      </Center>
    );
  }

  return (
    <Center role="main" axis="both" padding={6} style={pageStyle}>
      <VStack gap={4} hAlign="center" style={contentStyle}>
        <Brand />
        <Card padding={8} width="100%">
          <VStack gap={6} hAlign="stretch">
            <Stepper activeStep={workspace ? 1 : 0} label={t('progress')}>
              <Step step={0} label={t('stepWorkspace')} />
              <Step step={1} label={t('stepInvite')} isOptional />
            </Stepper>
            {workspace ? (
              <VStack gap={4} hAlign="stretch">
                <VStack gap={1}>
                  <Heading level={1}>{t('inviteTitle', {workspace: workspace.name})}</Heading>
                  <Text type="body" color="secondary">
                    {t('inviteSubtitle')}
                  </Text>
                </VStack>
                <InviteStep workspace={workspace} onDone={goHome} />
              </VStack>
            ) : (
              <VStack gap={4} hAlign="stretch">
                <VStack gap={1}>
                  <Heading level={1}>{t('workspaceTitle')}</Heading>
                  <Text type="body" color="secondary">
                    {t('workspaceSubtitle')}
                  </Text>
                </VStack>
                <WorkspaceStep onCreated={setWorkspace} />
              </VStack>
            )}
          </VStack>
        </Card>
      </VStack>
    </Center>
  );
}
