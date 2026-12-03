'use client';

import {useState} from 'react';
import {useTranslations} from 'next-intl';
import {Email, InviteMembersRequest, MAX_INVITES_PER_REQUEST, parseEmailList, type Workspace} from '@oxygen-pm/shared';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {TextArea} from '@astryxdesign/core/TextArea';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {useToast} from '@astryxdesign/core/Toast';
import {useInviteMembers} from '@/api/workspaces';

function validationMessage(emails: string[], t: ReturnType<typeof useTranslations<'Onboarding'>>) {
  if (emails.length === 0) return t('invitesEmpty');
  const bad = emails.find((email) => !Email.safeParse(email).success);
  if (bad) return t('inviteInvalid', {email: bad});
  if (emails.length > MAX_INVITES_PER_REQUEST) return t('invitesTooMany', {max: MAX_INVITES_PER_REQUEST});
  return t('invitesDuplicate');
}

export function InviteStep({workspace, onDone}: {workspace: Workspace; onDone: () => void}) {
  const t = useTranslations('Onboarding');
  const showToast = useToast();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const invite = useInviteMembers(workspace.slug);

  const submit = () => {
    const emails = parseEmailList(text);
    const parsed = InviteMembersRequest.safeParse({emails});
    if (!parsed.success) {
      setError(validationMessage(emails, t));
      return;
    }
    setError(null);
    invite.mutate(parsed.data, {
      onSuccess: ({invited}) => {
        showToast({body: t('invitesSent', {count: invited}), uniqueID: 'invites-sent'});
        onDone();
      },
    });
  };

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}>
      <VStack gap={4} hAlign="stretch">
        {invite.isError && <Banner status="error" title={t('failed')} />}
        <TextArea
          label={t('invitesLabel')}
          description={t('invitesHint', {max: MAX_INVITES_PER_REQUEST})}
          placeholder="bo@example.com, cy@example.com"
          value={text}
          onChange={(value: string) => {
            setText(value);
            setError(null);
          }}
          status={error ? {type: 'error', message: error} : undefined}
        />
        <HStack gap={3} hAlign="end">
          <Button label={t('skip')} variant="secondary" size="lg" onClick={onDone} />
          <Button label={t('sendInvites')} variant="primary" size="lg" type="submit" isLoading={invite.isPending} />
        </HStack>
      </VStack>
    </form>
  );
}
