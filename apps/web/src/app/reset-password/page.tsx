'use client';

import {Suspense, useState, type CSSProperties} from 'react';
import {useSearchParams} from 'next/navigation';
import {ResetPasswordRequest} from '@oxygen-pm/shared';
import {useTranslations} from 'next-intl';
import {VStack} from '@astryxdesign/core/Layout';
import {Center} from '@astryxdesign/core/Center';
import {Text, Heading} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Link} from '@astryxdesign/core/Link';
import {Banner} from '@astryxdesign/core/Banner';
import {useResetPassword} from '@/api/auth';
import {ApiError} from '@/api/client';
import {Brand} from '@/components/Brand';

const pageStyle: CSSProperties = {minHeight: '100vh', backgroundColor: 'var(--color-background-body)'};
const contentStyle: CSSProperties = {width: '100%', maxWidth: 400};

function ResetPasswordForm() {
  const t = useTranslations('ResetPassword');
  const searchParams = useSearchParams();
  const token = searchParams.get('token')?.trim() ?? '';
  const [password, setPassword] = useState('');
  const [invalidPassword, setInvalidPassword] = useState(false);
  const reset = useResetPassword();

  const submit = () => {
    const parsed = ResetPasswordRequest.safeParse({token, password});
    setInvalidPassword(!parsed.success);
    if (parsed.success) reset.mutate(parsed.data);
  };

  const errorMessage =
    reset.error instanceof ApiError && reset.error.code === 'invalid_token' ? t('invalidToken') : t('failed');

  return (
    <Center role="main" axis="both" padding={6} style={pageStyle}>
      <VStack gap={4} hAlign="center" style={contentStyle}>
        <Brand />
        <Card padding={8} width="100%">
          {reset.isSuccess ? (
            <VStack gap={4} hAlign="stretch">
              <VStack gap={1} hAlign="center">
                <Heading level={2} accessibilityLevel={1}>
                  {t('successTitle')}
                </Heading>
                <Text type="body" color="secondary" size="sm" justify="center">
                  {t('successBody')}
                </Text>
              </VStack>
              <VStack hAlign="center">
                <Link href="/login" type="supporting">
                  {t('backToLogin')}
                </Link>
              </VStack>
            </VStack>
          ) : !token ? (
            <VStack gap={4} hAlign="stretch">
              <VStack gap={1} hAlign="center">
                <Heading level={2} accessibilityLevel={1}>
                  {t('title')}
                </Heading>
              </VStack>
              <Banner status="error" title={t('missingToken')} />
              <VStack gap={2} hAlign="center">
                <Link href="/forgot-password" type="supporting">
                  {t('requestNewLink')}
                </Link>
                <Link href="/login" type="supporting">
                  {t('backToLogin')}
                </Link>
              </VStack>
            </VStack>
          ) : (
            <form
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                submit();
              }}>
              <VStack gap={4} hAlign="stretch">
                <VStack gap={1} hAlign="center">
                  <Heading level={2} accessibilityLevel={1}>
                    {t('title')}
                  </Heading>
                  <Text type="body" color="secondary" size="sm" justify="center">
                    {t('subtitle')}
                  </Text>
                </VStack>
                {reset.isError && <Banner status="error" title={errorMessage} />}
                <TextInput
                  label={t('passwordLabel')}
                  type="password"
                  placeholder={t('passwordPlaceholder')}
                  value={password}
                  onChange={(value: string) => {
                    setPassword(value);
                    setInvalidPassword(false);
                  }}
                  size="lg"
                  status={invalidPassword ? {type: 'error', message: t('passwordTooShort')} : undefined}
                />
                <Button label={t('submit')} variant="primary" size="lg" type="submit" isLoading={reset.isPending} />
                <VStack hAlign="center">
                  <Link href="/login" type="supporting">
                    {t('backToLogin')}
                  </Link>
                </VStack>
              </VStack>
            </form>
          )}
        </Card>
      </VStack>
    </Center>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  );
}
