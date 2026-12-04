'use client';

import {useState, type FormEvent} from 'react';
import {useTranslations} from 'next-intl';
import {UpdateProfileRequest, type SessionUser} from '@oxygen-pm/shared';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {Center} from '@astryxdesign/core/Center';
import {Spinner} from '@astryxdesign/core/Spinner';
import {useSession, useUpdateProfile} from '@/api/auth';

/** The signed-in user's display name; the email shows read-only. */
export function ProfileForm() {
  const t = useTranslations('Settings.profile');
  const session = useSession();
  return (
    <VStack gap={4}>
      <VStack gap={1}>
        <Heading level={2}>{t('title')}</Heading>
        <Text type="body" color="secondary">
          {t('description')}
        </Text>
      </VStack>
      {session.data ? (
        // Keyed by name so the field restarts from a name saved elsewhere.
        <NameForm key={session.data.user.name} user={session.data.user} />
      ) : (
        <Center axis="both" padding={6}>
          <Spinner aria-label={t('loading')} />
        </Center>
      )}
    </VStack>
  );
}

function NameForm({user}: {user: SessionUser}) {
  const t = useTranslations('Settings.profile');
  const update = useUpdateProfile();
  const showToast = useToast();
  const [name, setName] = useState(user.name);
  const parsed = UpdateProfileRequest.safeParse({name});

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (parsed.success) update.mutate(parsed.data, {onSuccess: () => showToast({body: t('saved')})});
  };

  return (
    <Card>
      <form onSubmit={submit} noValidate>
        <VStack gap={4}>
          <HStack gap={3} vAlign="center">
            <Avatar name={parsed.success ? parsed.data.name : user.name} size="lg" tooltip={false} />
            <Text type="body" color="secondary">
              {t('avatarHint')}
            </Text>
          </HStack>
          {update.isError && <Banner status="error" title={t('saveFailed')} />}
          <TextInput
            label={t('name')}
            isRequired
            value={name}
            onChange={setName}
            autoComplete="name"
            status={parsed.success ? undefined : {type: 'error', message: t('nameError')}}
          />
          <TextInput label={t('email')} description={t('emailHint')} value={user.email} onChange={() => {}} isReadOnly />
          <HStack hAlign="end">
            <Button
              label={t('save')}
              variant="primary"
              type="submit"
              isDisabled={!parsed.success || parsed.data.name === user.name}
              isLoading={update.isPending}
            />
          </HStack>
        </VStack>
      </form>
    </Card>
  );
}
