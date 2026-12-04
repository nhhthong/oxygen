'use client';

import {useState, type FormEvent} from 'react';
import {useTranslations} from 'next-intl';
import {
  InviteMembersRequest,
  MAX_INVITES_PER_REQUEST,
  MEMBER_MANAGERS,
  WorkspaceRole,
  parseEmailList,
  type WorkspaceMember,
} from '@oxygen-pm/shared';
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Center} from '@astryxdesign/core/Center';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {List, ListItem} from '@astryxdesign/core/List';
import {Selector} from '@astryxdesign/core/Selector';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Table} from '@astryxdesign/core/Table';
import {TextArea} from '@astryxdesign/core/TextArea';
import {useToast} from '@astryxdesign/core/Toast';
import {ApiError} from '@/api/client';
import {useSession} from '@/api/auth';
import {useChangeMemberRole, useMembers, usePendingInvites, useRemoveMember} from '@/api/members';
import {useInviteMembers} from '@/api/workspaces';

const isManager = (role: WorkspaceRole | undefined) => role !== undefined && (MEMBER_MANAGERS as readonly string[]).includes(role);

/** Workspace members: owners and admins invite, change roles and remove; everyone else sees the list. */
export function MembersTable({ws}: {ws: string}) {
  const t = useTranslations('Settings.members');
  const members = useMembers(ws);
  const session = useSession().data;
  const me = session?.user.id;
  const myRole = session?.workspaces.find((w) => w.slug === ws)?.role;
  const canManage = isManager(myRole);
  const invites = usePendingInvites(ws, canManage);
  const changeRole = useChangeMemberRole(ws);
  const remove = useRemoveMember(ws);
  const [isInviting, setInviting] = useState(false);
  const [removing, setRemoving] = useState<WorkspaceMember | null>(null);

  const failure = changeRole.error ?? remove.error;
  const failureText =
    failure instanceof ApiError && failure.code === 'last_owner'
      ? t('errors.lastOwner')
      : failure instanceof ApiError && failure.code === 'forbidden'
        ? t('errors.forbidden')
        : t('errors.failed');

  const columns = [
    {
      key: 'member',
      header: t('columns.member'),
      renderCell: (m: WorkspaceMember) => (
        <HStack gap={3} vAlign="center">
          <Avatar name={m.name} size="sm" tooltip={false} />
          <VStack gap={0}>
            <Text type="body" weight="semibold">
              {m.id === me ? t('you', {name: m.name}) : m.name}
            </Text>
            <Text type="supporting" color="secondary">
              {m.email}
            </Text>
          </VStack>
        </HStack>
      ),
    },
    {
      key: 'role',
      header: t('columns.role'),
      renderCell: (m: WorkspaceMember) =>
        // Only an Owner touches an Owner or grants the role; the API enforces the same.
        canManage && (myRole === 'owner' || m.role !== 'owner') ? (
          <Selector
            label={t('roleOf', {name: m.name})}
            isLabelHidden
            size="sm"
            variant="ghost"
            value={m.role}
            options={WorkspaceRole.options.map((role) => ({value: role, label: t(`roles.${role}`), disabled: role === 'owner' && myRole !== 'owner'}))}
            onChange={(role) => role && role !== m.role && changeRole.mutate({userId: m.id, role: WorkspaceRole.parse(role)})}
          />
        ) : (
          <Text type="body">{t(`roles.${m.role}`)}</Text>
        ),
    },
    {
      key: 'actions',
      header: t('columns.actions'),
      align: 'end' as const,
      renderCell: (m: WorkspaceMember) =>
        m.id === me || (canManage && (myRole === 'owner' || m.role !== 'owner')) ? (
          <Button label={m.id === me ? t('leave') : t('remove')} variant="ghost" size="sm" onClick={() => setRemoving(m)} />
        ) : null,
    },
  ];

  let list;
  if (members.isError) list = <Banner status="error" title={t('loadFailed')} />;
  else if (!members.data)
    list = (
      <Center axis="both" padding={6}>
        <Spinner aria-label={t('loading')} />
      </Center>
    );
  else list = <Table data={members.data.members} columns={columns} idKey="id" />;

  return (
    <VStack gap={4}>
      <HStack hAlign="between" vAlign="start" gap={4}>
        <StackItem size="fill">
          <VStack gap={1}>
            <Heading level={2}>{t('title')}</Heading>
            <Text type="body" color="secondary">
              {t('description')}
            </Text>
          </VStack>
        </StackItem>
        {canManage && (
          <StackItem style={{flexShrink: 0}}>
            <Button label={t('invite')} variant="primary" onClick={() => setInviting(true)} />
          </StackItem>
        )}
      </HStack>
      {(changeRole.isError || remove.isError) && <Banner status="error" title={failureText} />}
      {list}
      {canManage && invites.data && invites.data.invites.length > 0 && (
        <VStack gap={2}>
          <Heading level={3}>{t('pending')}</Heading>
          <List aria-label={t('pending')}>
            {invites.data.invites.map((invite) => (
              <ListItem key={invite.email} label={invite.email} endContent={<Badge label={t('pendingBadge')} />} />
            ))}
          </List>
        </VStack>
      )}
      <InviteDialog ws={ws} isOpen={isInviting} onOpenChange={setInviting} />
      <AlertDialog
        isOpen={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={removing?.id === me ? t('leaveTitle') : t('removeTitle', {name: removing?.name ?? ''})}
        description={removing?.id === me ? t('leaveDescription') : t('removeDescription')}
        actionLabel={removing?.id === me ? t('leave') : t('remove')}
        cancelLabel={t('cancel')}
        isActionLoading={remove.isPending}
        onAction={() => removing && remove.mutate(removing.id, {onSettled: () => setRemoving(null)})}
      />
    </VStack>
  );
}

/** Invites by email, one or several separated by commas, spaces or new lines. */
function InviteDialog({ws, isOpen, onOpenChange}: {ws: string; isOpen: boolean; onOpenChange: (open: boolean) => void}) {
  const t = useTranslations('Settings.members');
  const showToast = useToast();
  const invite = useInviteMembers(ws);
  const [text, setText] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const parsed = InviteMembersRequest.safeParse({emails: parseEmailList(text)});

  const close = (open: boolean) => {
    onOpenChange(open);
    if (!open) {
      setText('');
      setShowErrors(false);
      invite.reset();
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setShowErrors(true);
    if (parsed.success)
      invite.mutate(parsed.data, {
        onSuccess: ({invited}) => {
          showToast({body: t('invited', {count: invited})});
          close(false);
        },
      });
  };

  return (
    <Dialog isOpen={isOpen} onOpenChange={close} purpose="form" width={480}>
      <DialogHeader title={t('inviteTitle')} onOpenChange={close} />
      <form onSubmit={submit} noValidate>
        <VStack gap={4} padding={4}>
          {invite.isError && <Banner status="error" title={t('errors.inviteFailed')} />}
          <TextArea
            label={t('inviteEmails')}
            description={t('inviteHint', {max: MAX_INVITES_PER_REQUEST})}
            isRequired
            hasAutoFocus
            value={text}
            onChange={setText}
            rows={3}
            status={showErrors && !parsed.success ? {type: 'error', message: t('inviteError', {max: MAX_INVITES_PER_REQUEST})} : undefined}
          />
          <HStack gap={2} hAlign="end">
            <Button label={t('cancel')} variant="ghost" onClick={() => close(false)} />
            <Button label={t('invite')} variant="primary" type="submit" isLoading={invite.isPending} />
          </HStack>
        </VStack>
      </form>
    </Dialog>
  );
}
