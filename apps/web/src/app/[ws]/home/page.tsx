'use client';

import {use, useState, type CSSProperties} from 'react';
import {useTranslations} from 'next-intl';
import {QuestionMarkCircleIcon} from '@heroicons/react/24/outline';
import {VStack} from '@astryxdesign/core/Layout';
import {Center} from '@astryxdesign/core/Center';
import {Icon} from '@astryxdesign/core/Icon';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Button} from '@astryxdesign/core/Button';
import {ApiError} from '@/api/client';
import {useSession} from '@/api/auth';
import {useWorkspaceHome} from '@/api/workspaces';
import {ChatLanding} from '@/components/home/ChatLanding';
import {MyTasks} from '@/components/home/MyTasks';

const contentStyle: CSSProperties = {width: '100%', maxWidth: 720, marginInline: 'auto'};

/** AI chat Home before the first message: prompt box, suggested prompts and my nearest-due tasks. */
export default function WorkspaceHomePage({params}: {params: Promise<{ws: string}>}) {
  const {ws} = use(params);
  const t = useTranslations('WorkspaceHome');
  const session = useSession();
  const home = useWorkspaceHome(ws);
  const [draft, setDraft] = useState('');

  if (home.error instanceof ApiError && home.error.status === 404) {
    return (
      <Center axis="both" padding={6} style={{minHeight: '100%'}}>
        <EmptyState
          headingLevel={1}
          icon={<Icon icon={QuestionMarkCircleIcon} size="lg" />}
          title={t('notFoundTitle')}
          description={t('notFoundBody', {slug: ws})}
          actions={<Button label={t('backHome')} variant="secondary" href="/" />}
        />
      </Center>
    );
  }

  const firstName = session.data?.user.name.split(' ')[0] ?? '';
  return (
    <VStack gap={10} padding={6} style={contentStyle}>
      {/* Sending lands with the conversation view (T-11). */}
      <ChatLanding firstName={firstName} value={draft} onChange={setDraft} onSubmit={() => {}} />
      <MyTasks ws={ws} />
    </VStack>
  );
}
