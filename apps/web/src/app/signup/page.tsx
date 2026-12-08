'use client';

import {Suspense, useState} from 'react';
import {useSearchParams} from 'next/navigation';
import {useTranslations} from 'next-intl';
import {SignupRequest} from '@oxygen-pm/shared';
import {VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Button} from '@astryxdesign/core/Button';
import {Link} from '@astryxdesign/core/Link';
import {Banner} from '@astryxdesign/core/Banner';
import {ApiError} from '@/api/client';
import {useSignup} from '@/api/auth';
import {safeNextPath} from '@/lib/safeNext';
import {AuthSplit} from '@/components/auth/AuthSplit';
import {OAuthButtons} from '@/components/auth/OAuthButtons';
import {VerifyEmail} from '@/components/auth/VerifyEmail';

type Field = 'name' | 'email' | 'password';

function SignupForm() {
  const t = useTranslations('Signup');
  const searchParams = useSearchParams();
  const nextPath = safeNextPath(searchParams.get('next'));
  const loginHref = nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : '/login';
  const [values, setValues] = useState<Record<Field, string>>({name: '', email: '', password: ''});
  const [invalid, setInvalid] = useState<Partial<Record<Field, boolean>>>({});
  const signup = useSignup();

  const set = (field: Field) => (value: string) => {
    setValues((v) => ({...v, [field]: value}));
    setInvalid((e) => ({...e, [field]: false}));
  };

  const submit = () => {
    const parsed = SignupRequest.safeParse({...values, email: values.email.trim()});
    if (!parsed.success) {
      const fields = new Set(parsed.error.issues.map((issue) => issue.path[0]));
      setInvalid({name: fields.has('name'), email: fields.has('email'), password: fields.has('password')});
      return;
    }
    setInvalid({});
    signup.mutate(parsed.data);
  };

  const failure =
    signup.error instanceof ApiError && signup.error.code === 'email_taken'
      ? t('emailTaken')
      : signup.isError
        ? t('failed')
        : null;

  if (signup.isSuccess) {
    return (
      <AuthSplit>
        <VerifyEmail email={signup.data.user.email} nextPath={nextPath} />
      </AuthSplit>
    );
  }

  return (
    <AuthSplit
      footer={
        <Text type="supporting" color="secondary">
          {t('haveAccount')}{' '}
          <Link href={loginHref} type="supporting">
            {t('logIn')}
          </Link>
        </Text>
      }>
      <form
        noValidate
        style={{width: '100%'}}
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}>
        <VStack gap={4} hAlign="stretch" width="100%">
          <VStack gap={1}>
            <Text type="display-1" as="h1">
              {t('title')}
            </Text>
            <Text type="body" color="secondary" size="sm">
              {t('subtitle')}
            </Text>
          </VStack>
          {failure && <Banner status="error" title={failure} />}
          <VStack gap={2}>
            <TextInput
              label={t('nameLabel')}
              placeholder={t('namePlaceholder')}
              value={values.name}
              onChange={set('name')}
              size="lg"
              status={invalid.name ? {type: 'error', message: t('nameRequired')} : undefined}
            />
            <TextInput
              label={t('emailLabel')}
              type="email"
              placeholder={t('emailPlaceholder')}
              value={values.email}
              onChange={set('email')}
              size="lg"
              status={invalid.email ? {type: 'error', message: t('invalidEmail')} : undefined}
            />
            <TextInput
              label={t('passwordLabel')}
              type="password"
              placeholder={t('passwordPlaceholder')}
              value={values.password}
              onChange={set('password')}
              size="lg"
              status={invalid.password ? {type: 'error', message: t('passwordTooShort')} : undefined}
            />
          </VStack>
          <Button label={t('submit')} variant="primary" size="lg" type="submit" isLoading={signup.isPending} />
          <OAuthButtons />
        </VStack>
      </form>
    </AuthSplit>
  );
}

export default function SignupPage() {
  return (
    <Suspense>
      <SignupForm />
    </Suspense>
  );
}
