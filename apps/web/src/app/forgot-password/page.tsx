'use client';

import {useState, type CSSProperties} from 'react';
import {ForgotPasswordRequest} from '@oxygen-pm/shared';
import {useTranslations} from 'next-intl';
import {VStack} from '@astryxdesign/core/Layout';
import {Center} from '@astryxdesign/core/Center';
import {Text, Heading} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Link} from '@astryxdesign/core/Link';
import {Banner} from '@astryxdesign/core/Banner';
import {useRequestPasswordReset} from '@/api/auth';
import {Brand} from '@/components/Brand';

// Based on the Astryx `login-card` template.
const pageStyle: CSSProperties = {minHeight: '100vh', backgroundColor: 'var(--color-background-body)'};
const contentStyle: CSSProperties = {width: '100%', maxWidth: 400};

export default function ForgotPasswordPage() {
  const t = useTranslations('ForgotPassword');
  const [email, setEmail] = useState('');
  const [invalid, setInvalid] = useState(false);
  const reset = useRequestPasswordReset();

  const submit = () => {
    const parsed = ForgotPasswordRequest.safeParse({email: email.trim()});
    setInvalid(!parsed.success);
    if (parsed.success) reset.mutate(parsed.data);
  };

  return (
    <Center role="main" axis="both" padding={6} style={pageStyle}>
      <VStack gap={4} hAlign="center" style={contentStyle}>
        <Brand />
        <Card padding={8} width="100%">
          {reset.isSuccess ? (
            <VStack gap={4} hAlign="stretch">
              <VStack gap={1} hAlign="center">
                <Heading level={2} accessibilityLevel={1}>
                  {t('sentTitle')}
                </Heading>
                <Text type="body" color="secondary" size="sm" justify="center">
                  {t('sentBody', {email: reset.variables.email})}
                </Text>
              </VStack>
              <VStack hAlign="center">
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
                {reset.isError && <Banner status="error" title={t('failed')} />}
                <TextInput
                  label={t('emailLabel')}
                  type="email"
                  placeholder={t('emailPlaceholder')}
                  value={email}
                  onChange={(value: string) => {
                    setEmail(value);
                    setInvalid(false);
                  }}
                  size="lg"
                  status={invalid ? {type: 'error', message: t('invalidEmail')} : undefined}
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
