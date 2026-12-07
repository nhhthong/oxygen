'use client';

import {use, useState, type CSSProperties} from 'react';
import {useRouter, useSearchParams} from 'next/navigation';
import {useTranslations} from 'next-intl';
import {QuestionMarkCircleIcon} from '@heroicons/react/24/outline';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Center} from '@astryxdesign/core/Center';
import {Icon} from '@astryxdesign/core/Icon';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Button} from '@astryxdesign/core/Button';
import {Spinner} from '@astryxdesign/core/Spinner';
import {ApiError} from '@/api/client';
import {useSession} from '@/api/auth';
import {useWorkspaceHome} from '@/api/workspaces';
import {useConversation, useConversations, useSendMessage} from '@/api/chat';
import {ChatLanding} from '@/components/home/ChatLanding';
import {ChatView} from '@/components/home/ChatView';
import {ConversationList} from '@/components/home/ConversationList';
import {MyTasks} from '@/components/home/MyTasks';

const fill: CSSProperties = {height: '100%', minHeight: 0};
const landingStyle: CSSProperties = {width: '100%', maxWidth: 680, marginInline: 'auto', paddingTop: 40, overflowY: 'auto'};

/**
 * AI chat Home. Before a conversation is open: prompt box, suggested prompts and my nearest-due tasks.
 * With `?c=<id>`: the conversation. The history sidebar shows once any conversation exists.
 */
export default function WorkspaceHomePage({params}: {params: Promise<{ws: string}>}) {
  const {ws} = use(params);
  const t = useTranslations('WorkspaceHome');
  const tChat = useTranslations('Chat');
  const router = useRouter();
  const conversationId = useSearchParams().get('c');
  const session = useSession();
  const home = useWorkspaceHome(ws);
  const conversations = useConversations(ws);
  const conversation = useConversation(ws, conversationId);
  const send = useSendMessage(ws);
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

  const submit = (text: string) => {
    setDraft('');
    send.mutate(
      {conversationId, text},
      {
        onSuccess: (detail) => {
          if (!conversationId) router.push(`/${ws}/home?c=${detail.conversation.id}`);
        },
        onError: () => setDraft(text),
      },
    );
  };

  const errorCode = send.error instanceof ApiError ? send.error.code : null;
  const sendError = !send.isError
    ? null
    : tChat(errorCode === 'llm_key_not_configured' ? 'noKey' : errorCode === 'llm_upstream_error' ? 'providerFailed' : 'sendFailed');

  const history = conversations.data?.conversations ?? [];
  const firstName = session.data?.user.name.split(' ')[0] ?? '';
  const pendingText = send.isPending ? send.variables.text : null;

  let content;
  if (conversationId === null) {
    content = (
      <VStack gap={10} padding={6} style={landingStyle}>
        <ChatLanding firstName={firstName} value={draft} onChange={setDraft} onSubmit={submit} isDisabled={send.isPending} error={sendError} />
        <MyTasks ws={ws} />
      </VStack>
    );
  } else if (conversation.data) {
    content = (
      <ChatView
        messages={conversation.data.messages}
        pendingText={pendingText}
        draft={draft}
        onDraftChange={setDraft}
        onSubmit={submit}
        error={sendError}
      />
    );
  } else {
    content = (
      <Center axis="both" style={fill}>
        <Spinner size="lg" aria-label={tChat('loading')} />
      </Center>
    );
  }

  return (
    <HStack style={fill}>
      {history.length > 0 && <ConversationList ws={ws} conversations={history} selectedId={conversationId} />}
      <VStack
        style={{...fill, flex: 1, minWidth: 0}}
        role={conversationId ? 'region' : undefined}
        aria-label={conversationId ? tChat('conversationLabel') : undefined}>
        {content}
      </VStack>
    </HStack>
  );
}
