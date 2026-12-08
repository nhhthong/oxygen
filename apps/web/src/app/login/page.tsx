'use client';

import {Suspense, useState} from 'react';
import {useRouter, useSearchParams} from 'next/navigation';
import {useTranslations} from 'next-intl';
import {LoginRequest} from '@oxygen-pm/shared';
import {VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Button} from '@astryxdesign/core/Button';
import {Link} from '@astryxdesign/core/Link';
import {Banner} from '@astryxdesign/core/Banner';
import {ApiError} from '@/api/client';
import {useLogin} from '@/api/auth';
import {safeNextPath} from '@/lib/safeNext';
import {AuthSplit} from '@/components/auth/AuthSplit';
import {OAuthButtons} from '@/components/auth/OAuthButtons';
import {OAuthReturn, startPath} from '@/components/auth/OAuthReturn';

function LoginForm() {
  const t = useTranslations('Login');
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = safeNextPath(searchParams.get('next'));
  const signupHref = nextPath ? `/signup?next=${encodeURIComponent(nextPath)}` : '/signup';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{email?: boolean; password?: boolean}>({});
  const login = useLogin();

  const submit = () => {
    const parsed = LoginRequest.safeParse({email: email.trim(), password});
    if (!parsed.success) {
      const fields = new Set(parsed.error.issues.map((issue) => issue.path[0]));
      setErrors({email: fields.has('email'), password: fields.has('password')});
      return;
    }
    setErrors({});
    login.mutate(parsed.data, {
      onSuccess: (session) => router.push(nextPath ?? startPath(session)),
    });
  };

  const failure =
    login.error instanceof ApiError && login.error.code === 'invalid_credentials'
      ? t('invalidCredentials')
      : login.isError
        ? t('failed')
        : null;

  return (
    <AuthSplit
      footer={
        <Text type="supporting" color="secondary">
          {t('noAccount')}{' '}
          <Link href={signupHref} type="supporting">
            {t('signUp')}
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
          <Suspense>
            <OAuthReturn />
          </Suspense>
          <VStack gap={2}>
            <TextInput
              label={t('emailLabel')}
              type="email"
              placeholder={t('emailPlaceholder')}
              value={email}
              onChange={(value: string) => {
                setEmail(value);
                setErrors((e) => ({...e, email: false}));
              }}
              size="lg"
              status={errors.email ? {type: 'error', message: t('invalidEmail')} : undefined}
            />
            <VStack gap={1}>
              <TextInput
                label={t('passwordLabel')}
                type="password"
                placeholder={t('passwordPlaceholder')}
                value={password}
                onChange={(value: string) => {
                  setPassword(value);
                  setErrors((e) => ({...e, password: false}));
                }}
                size="lg"
                status={errors.password ? {type: 'error', message: t('passwordRequired')} : undefined}
              />
              <VStack hAlign="end">
                <Link href="/forgot-password" size="sm" color="secondary" type="supporting">
                  {t('forgotPassword')}
                </Link>
              </VStack>
            </VStack>
          </VStack>
          <Button label={t('submit')} variant="primary" size="lg" type="submit" isLoading={login.isPending} />
          <OAuthButtons />
        </VStack>
      </form>
    </AuthSplit>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
