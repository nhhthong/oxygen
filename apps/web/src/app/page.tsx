'use client';

import type {CSSProperties} from 'react';
import {VStack, HStack, Layout, LayoutContent} from '@astryxdesign/core/Layout';
import {Text, Heading} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {AspectRatio} from '@astryxdesign/core/AspectRatio';
import {Section} from '@astryxdesign/core/Section';
import {rtlStyles} from '@astryxdesign/core/utils';
import {ArrowRightIcon} from '@heroicons/react/20/solid';
import {useTranslations} from 'next-intl';
import {GITHUB_URL} from '@/lib/links';
import {Features} from '@/components/landing/Features';
import {SelfHost} from '@/components/landing/SelfHost';
import {Footer} from '@/components/landing/Footer';

const IMAGE_URL = '/landing/screenshot.jpg';

const heroImage: CSSProperties = {
  width: '100%',
  height: '100%',
  objectFit: 'cover',
};
const heroFrame: CSSProperties = {
  maxWidth: 1200,
  marginInline: 'auto',
  borderRadius: 'var(--radius-container)',
  border: '1px solid var(--color-border)',
  overflow: 'hidden',
};

export default function LandingPage() {
  const t = useTranslations('Landing.hero');
  return (
    <Layout
      content={
        <LayoutContent role="main" padding={6}>
          <VStack gap={10}>
            <VStack gap={6} hAlign="center">
              <VStack gap={3} hAlign="center">
                <Heading
                  level={1}
                  type="display-2"
                  justify="center"
                  textWrap="balance">
                  {t('title')}
                </Heading>
                <Text
                  type="body"
                  color="secondary"
                  justify="center"
                  textWrap="balance">
                  {t('subtitle')}
                </Text>
              </VStack>
              <HStack gap={3}>
                <Button label={t('getStarted')} variant="primary" href="/signup" />
                <Button
                  label={t('github')}
                  variant="secondary"
                  href={GITHUB_URL}
                  endContent={
                    <Icon
                      icon={ArrowRightIcon}
                      size="sm"
                      color="inherit"
                      xstyle={rtlStyles.mirror}
                    />
                  }
                />
              </HStack>
            </VStack>
            <Section variant="transparent" padding={0}>
              <AspectRatio ratio={16 / 9} style={heroFrame}>
                {/* eslint-disable-next-line @next/next/no-img-element -- static SVG, nothing to optimize */}
                <img
                  style={heroImage}
                  src={IMAGE_URL}
                  alt={t('screenshotAlt')}
                />
              </AspectRatio>
            </Section>
            <Features />
            <SelfHost />
            <Footer />
          </VStack>
        </LayoutContent>
      }
    />
  );
}
