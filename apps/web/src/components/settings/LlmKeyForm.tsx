'use client';

import {useState, type FormEvent} from 'react';
import {useTranslations} from 'next-intl';
import {LLM_KEY_MANAGERS, LlmProvider, SaveLlmKeyRequest, type LlmKeySettings} from '@oxygen-pm/shared';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {Card} from '@astryxdesign/core/Card';
import {Code} from '@astryxdesign/core/Code';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {MetadataList, MetadataListItem} from '@astryxdesign/core/MetadataList';
import {RadioList, RadioListItem} from '@astryxdesign/core/RadioList';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Timestamp} from '@astryxdesign/core/Timestamp';
import {Center} from '@astryxdesign/core/Center';
import {Spinner} from '@astryxdesign/core/Spinner';
import {useSession} from '@/api/auth';
import {useLlmKey, useRemoveLlmKey, useSaveLlmKey} from '@/api/llm';

/** The workspace's LLM provider and key for the assistant: saved, shown masked, replaced or removed. */
export function LlmKeyForm({ws}: {ws: string}) {
  const t = useTranslations('Settings.llm');
  const settings = useLlmKey(ws);
  const role = useSession().data?.workspaces.find((w) => w.slug === ws)?.role;
  // The API refuses changes from anyone else; the page only reflects it.
  const canManage = role !== undefined && (LLM_KEY_MANAGERS as readonly string[]).includes(role);
  const [isEditing, setEditing] = useState(false);

  let body;
  if (settings.isError) body = <Banner status="error" title={t('loadFailed')} />;
  else if (!settings.data)
    body = (
      <Center axis="both" padding={6}>
        <Spinner aria-label={t('loading')} />
      </Center>
    );
  else if (!canManage)
    body = (
      <VStack gap={4}>
        <Banner status="info" title={t('managersOnly')} />
        {settings.data.key && <SavedKey ws={ws} saved={settings.data.key} />}
      </VStack>
    );
  else if (settings.data.key && !isEditing) body = <SavedKey ws={ws} saved={settings.data.key} onReplace={() => setEditing(true)} />;
  else body = <KeyForm ws={ws} onCancel={settings.data.key ? () => setEditing(false) : undefined} onSaved={() => setEditing(false)} />;

  return (
    <VStack gap={4}>
      <VStack gap={1}>
        <Heading level={2}>{t('title')}</Heading>
        <Text type="body" color="secondary">
          {t('description')}
        </Text>
      </VStack>
      {body}
    </VStack>
  );
}

/** The saved key, masked; without `onReplace` it is read-only. */
function SavedKey({ws, saved, onReplace}: {ws: string; saved: NonNullable<LlmKeySettings['key']>; onReplace?: () => void}) {
  const t = useTranslations('Settings.llm');
  const remove = useRemoveLlmKey(ws);
  const [isConfirming, setConfirming] = useState(false);
  return (
    <Card>
      <VStack gap={4}>
        {remove.isError && <Banner status="error" title={t('removeFailed')} />}
        <MetadataList>
          <MetadataListItem label={t('provider')}>
            <Text type="body">{t(`providers.${saved.provider}.label`)}</Text>
          </MetadataListItem>
          {saved.model && (
            <MetadataListItem label={t('model')}>
              <Code>{saved.model}</Code>
            </MetadataListItem>
          )}
          <MetadataListItem label={t('apiKey')}>
            <Code>{`••••${saved.last4}`}</Code>
          </MetadataListItem>
          {saved.baseUrl && (
            <MetadataListItem label={t('baseUrl')}>
              <Code>{saved.baseUrl}</Code>
            </MetadataListItem>
          )}
          <MetadataListItem label={t('updated')}>
            <Timestamp value={saved.updatedAt} format="relative" />
          </MetadataListItem>
        </MetadataList>
        {onReplace && (
          <HStack gap={2}>
            <Button label={t('replace')} onClick={onReplace} />
            <Button label={t('remove')} variant="ghost" onClick={() => setConfirming(true)} />
          </HStack>
        )}
      </VStack>
      <AlertDialog
        isOpen={isConfirming}
        onOpenChange={setConfirming}
        title={t('removeTitle')}
        description={t('removeDescription')}
        actionLabel={t('remove')}
        cancelLabel={t('cancel')}
        isActionLoading={remove.isPending}
        onAction={() => remove.mutate(undefined, {onSettled: () => setConfirming(false)})}
      />
    </Card>
  );
}

function KeyForm({ws, onCancel, onSaved}: {ws: string; onCancel?: () => void; onSaved: () => void}) {
  const t = useTranslations('Settings.llm');
  const save = useSaveLlmKey(ws);
  const [provider, setProvider] = useState<LlmProvider>('anthropic');
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [model, setModel] = useState('');
  const [showErrors, setShowErrors] = useState(false);

  const parsed = SaveLlmKeyRequest.safeParse(provider === 'anthropic' ? {provider, apiKey, model} : {provider, apiKey, baseUrl, model});
  const invalid = new Set(parsed.success ? [] : parsed.error.issues.map((issue) => issue.path[0]));
  const error = (field: string, message: string) => (showErrors && invalid.has(field) ? {type: 'error' as const, message} : undefined);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setShowErrors(true);
    if (parsed.success) save.mutate(parsed.data, {onSuccess: onSaved});
  };

  return (
    <Card>
      <form onSubmit={submit} noValidate>
        <VStack gap={4}>
          {save.isError && <Banner status="error" title={t('saveFailed')} />}
          <RadioList label={t('provider')} value={provider} onChange={(value) => setProvider(LlmProvider.parse(value))}>
            {LlmProvider.options.map((option) => (
              <RadioListItem key={option} value={option} label={t(`providers.${option}.label`)} description={t(`providers.${option}.description`)} />
            ))}
          </RadioList>
          <TextInput
            label={t('apiKey')}
            type="password"
            isRequired
            value={apiKey}
            onChange={setApiKey}
            autoComplete="off"
            status={error('apiKey', t('apiKeyError'))}
          />
          {provider === 'openai-compatible' && (
            <TextInput
              label={t('baseUrl')}
              description={t('baseUrlHint')}
              type="url"
              isRequired
              value={baseUrl}
              onChange={setBaseUrl}
              status={error('baseUrl', t('baseUrlError'))}
            />
          )}
          <TextInput label={t('model')} description={t('modelHint')} isOptional value={model} onChange={setModel} autoComplete="off" />
          <HStack gap={2} hAlign="end">
            {onCancel && <Button label={t('cancel')} variant="ghost" onClick={onCancel} />}
            <Button label={t('save')} variant="primary" type="submit" isLoading={save.isPending} />
          </HStack>
        </VStack>
      </form>
    </Card>
  );
}
