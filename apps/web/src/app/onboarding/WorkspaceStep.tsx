'use client';

import {useState} from 'react';
import {useTranslations} from 'next-intl';
import {CreateWorkspaceRequest, WorkspaceSlug, slugify, type Workspace} from '@oxygen-pm/shared';
import {VStack} from '@astryxdesign/core/Layout';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {ApiError} from '@/api/client';
import {useCreateWorkspace} from '@/api/workspaces';

export function WorkspaceStep({onCreated}: {onCreated: (workspace: Workspace) => void}) {
  const t = useTranslations('Onboarding');
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [invalid, setInvalid] = useState<{name?: boolean; slug?: boolean}>({});
  const create = useCreateWorkspace();

  const slugTaken = create.error instanceof ApiError && create.error.code === 'slug_taken';
  const slugMessage = slugTaken ? t('slugTaken') : invalid.slug ? t('slugInvalid') : undefined;

  const submit = () => {
    const parsed = CreateWorkspaceRequest.safeParse({name, slug});
    if (!parsed.success) {
      const fields = new Set(parsed.error.issues.map((issue) => issue.path[0]));
      setInvalid({name: fields.has('name'), slug: fields.has('slug')});
      return;
    }
    setInvalid({});
    create.mutate(parsed.data, {onSuccess: onCreated});
  };

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}>
      <VStack gap={4} hAlign="stretch">
        {create.isError && !slugTaken && <Banner status="error" title={t('failed')} />}
        <TextInput
          label={t('nameLabel')}
          placeholder={t('namePlaceholder')}
          value={name}
          onChange={(value: string) => {
            setName(value);
            if (!slugEdited) setSlug(slugify(value));
            setInvalid({});
            create.reset();
          }}
          size="lg"
          status={invalid.name ? {type: 'error', message: t('nameRequired')} : undefined}
        />
        <TextInput
          label={t('slugLabel')}
          description={t('slugHint', {slug: slug || 'your-team'})}
          value={slug}
          onChange={(value: string) => {
            setSlug(value);
            setSlugEdited(true);
            setInvalid((e) => ({...e, slug: value !== '' && !WorkspaceSlug.safeParse(value).success}));
            create.reset();
          }}
          size="lg"
          status={slugMessage ? {type: 'error', message: slugMessage} : undefined}
        />
        <Button label={t('create')} variant="primary" size="lg" type="submit" isLoading={create.isPending} />
      </VStack>
    </form>
  );
}
