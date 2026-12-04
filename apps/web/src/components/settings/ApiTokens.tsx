'use client';

import {useState, type FormEvent} from 'react';
import {useTranslations} from 'next-intl';
import {CreateApiTokenRequest, type ApiToken} from '@oxygen-pm/shared';
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {Code} from '@astryxdesign/core/Code';
import {CodeBlock} from '@astryxdesign/core/CodeBlock';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Table} from '@astryxdesign/core/Table';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Timestamp} from '@astryxdesign/core/Timestamp';
import {Center} from '@astryxdesign/core/Center';
import {Spinner} from '@astryxdesign/core/Spinner';
import {useApiTokens, useCreateApiToken, useRevokeApiToken} from '@/api/tokens';

/** Personal API tokens: create one (its secret shows once), list them, revoke one. */
export function ApiTokens() {
  const t = useTranslations('Settings.tokens');
  const tokens = useApiTokens();
  const revoke = useRevokeApiToken();
  const [isCreating, setCreating] = useState(false);
  const [revoking, setRevoking] = useState<ApiToken | null>(null);

  const columns = [
    {key: 'name', header: t('columns.name'), renderCell: (token: ApiToken) => <Text type="body" weight="semibold">{token.name}</Text>},
    {key: 'prefix', header: t('columns.token'), renderCell: (token: ApiToken) => <Code>{`${token.prefix}…`}</Code>},
    {key: 'createdAt', header: t('columns.created'), renderCell: (token: ApiToken) => <Timestamp value={token.createdAt} format="relative" />},
    {
      key: 'lastUsedAt',
      header: t('columns.lastUsed'),
      renderCell: (token: ApiToken) =>
        token.lastUsedAt ? <Timestamp value={token.lastUsedAt} format="relative" /> : <Text type="body" color="secondary">{t('never')}</Text>,
    },
    {
      key: 'actions',
      header: t('columns.actions'),
      align: 'end' as const,
      renderCell: (token: ApiToken) => (
        <Button label={t('revoke')} variant="ghost" size="sm" onClick={() => setRevoking(token)} />
      ),
    },
  ];

  let list;
  if (tokens.isError) list = <Banner status="error" title={t('loadFailed')} />;
  else if (!tokens.data)
    list = (
      <Center axis="both" padding={6}>
        <Spinner aria-label={t('loading')} />
      </Center>
    );
  else
    list = (
      <Table
        data={tokens.data.tokens}
        columns={columns}
        idKey="id"
        emptyState={<EmptyState title={t('empty.title')} description={t('empty.description')} isCompact />}
      />
    );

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
        <StackItem style={{flexShrink: 0}}>
          <Button label={t('create')} variant="primary" onClick={() => setCreating(true)} />
        </StackItem>
      </HStack>
      {revoke.isError && <Banner status="error" title={t('revokeFailed')} />}
      {list}
      <CreateTokenDialog isOpen={isCreating} onOpenChange={setCreating} />
      <AlertDialog
        isOpen={revoking !== null}
        onOpenChange={(open) => !open && setRevoking(null)}
        title={t('revokeTitle', {name: revoking?.name ?? ''})}
        description={t('revokeDescription')}
        actionLabel={t('revoke')}
        cancelLabel={t('cancel')}
        isActionLoading={revoke.isPending}
        onAction={() => revoking && revoke.mutate(revoking.id, {onSettled: () => setRevoking(null)})}
      />
    </VStack>
  );
}

/** Names a new token, then shows its secret once with a copy button. */
function CreateTokenDialog({isOpen, onOpenChange}: {isOpen: boolean; onOpenChange: (open: boolean) => void}) {
  const t = useTranslations('Settings.tokens');
  const create = useCreateApiToken();
  const [name, setName] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const parsed = CreateApiTokenRequest.safeParse({name});

  const close = (open: boolean) => {
    onOpenChange(open);
    if (!open) {
      setName('');
      setShowErrors(false);
      create.reset();
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setShowErrors(true);
    if (parsed.success) create.mutate(parsed.data);
  };

  return (
    <Dialog isOpen={isOpen} onOpenChange={close} purpose="form" width={520}>
      <DialogHeader title={create.data ? t('created.title') : t('dialogTitle')} onOpenChange={close} />
      {create.data ? (
        <VStack gap={4} padding={4}>
          <Banner status="warning" title={t('created.warning')} />
          <CodeBlock code={create.data.secret} title={create.data.token.name} hasLanguageLabel={false} width="100%" isWrapped />
          <HStack hAlign="end">
            <Button label={t('done')} variant="primary" onClick={() => close(false)} />
          </HStack>
        </VStack>
      ) : (
        <form onSubmit={submit} noValidate>
          <VStack gap={4} padding={4}>
            {create.isError && <Banner status="error" title={t('createFailed')} />}
            <TextInput
              label={t('name')}
              description={t('nameHint')}
              isRequired
              hasAutoFocus
              value={name}
              onChange={setName}
              status={showErrors && !parsed.success ? {type: 'error', message: t('nameError')} : undefined}
            />
            <HStack gap={2} hAlign="end">
              <Button label={t('cancel')} variant="ghost" onClick={() => close(false)} />
              <Button label={t('create')} variant="primary" type="submit" isLoading={create.isPending} />
            </HStack>
          </VStack>
        </form>
      )}
    </Dialog>
  );
}
