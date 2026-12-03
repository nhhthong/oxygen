'use client';

import type {CSSProperties, ReactNode} from 'react';
import {useTranslations} from 'next-intl';
import {SparklesIcon} from '@heroicons/react/24/outline';
import {VStack, HStack, StackItem} from '@astryxdesign/core/Layout';
import {Grid} from '@astryxdesign/core/Grid';
import {Center} from '@astryxdesign/core/Center';
import {Card} from '@astryxdesign/core/Card';
import {Section} from '@astryxdesign/core/Section';
import {Text} from '@astryxdesign/core/Text';
import {Icon} from '@astryxdesign/core/Icon';

// Layout from the Astryx `login-split` template: form column plus cover image, stacking below 512px of card width.
const COLUMN_MIN_WIDTH = 240;
const pageStyle: CSSProperties = {minHeight: '100vh', backgroundColor: 'var(--color-background-body)'};
const cardWrap: CSSProperties = {width: '100%', maxWidth: 1000, marginInline: 'auto'};
const coverImage: CSSProperties = {width: '100%', height: '100%', objectFit: 'cover'};
const SPLIT_CSS = `
.auth-split-grid { container-type: inline-size; container-name: auth-split; padding: var(--spacing-8); }
.auth-split-image { width: 100%; order: 0; }
@container auth-split (max-width: 511px) {
  .auth-split-grid { padding: var(--spacing-4); }
  .auth-split-image { order: -1; }
}
`;

export function AuthSplit({children, footer}: {children: ReactNode; footer?: ReactNode}) {
  const t = useTranslations('Auth');
  return (
    <Center role="main" axis="both" padding={6} style={pageStyle}>
      <style>{SPLIT_CSS}</style>
      <div style={cardWrap}>
        <Card padding={0} width="100%">
          <Grid columns={{minWidth: COLUMN_MIN_WIDTH, repeat: 'fit'}} gap={8} align="stretch" className="auth-split-grid">
            <Section variant="transparent" padding={0} height="100%">
              <VStack gap={4} height="100%">
                <HStack gap={2} vAlign="center">
                  <Icon icon={SparklesIcon} />
                  <Text type="body" weight="bold">
                    Oxygen
                  </Text>
                </HStack>
                <StackItem size="fill">
                  <Center axis="vertical" height="100%">
                    {children}
                  </Center>
                </StackItem>
                {footer}
              </VStack>
            </Section>
            <div className="auth-split-image">
              <Card variant="transparent" padding={0} width="100%" height="100%">
                {/* eslint-disable-next-line @next/next/no-img-element -- static SVG, nothing to optimize */}
                <img style={coverImage} src="/auth/cover.svg" alt={t('coverAlt')} />
              </Card>
            </div>
          </Grid>
        </Card>
      </div>
    </Center>
  );
}
