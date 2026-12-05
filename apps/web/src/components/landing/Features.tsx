'use client';

import {useTranslations} from 'next-intl';
import {ChatBubbleLeftRightIcon, CheckCircleIcon, CpuChipIcon, ViewColumnsIcon} from '@heroicons/react/24/outline';
import {VStack} from '@astryxdesign/core/Layout';
import {Grid} from '@astryxdesign/core/Grid';
import {Card} from '@astryxdesign/core/Card';
import {Heading, Text} from '@astryxdesign/core/Text';
import {Icon} from '@astryxdesign/core/Icon';

const FEATURES = [
  {key: 'kanban', icon: ViewColumnsIcon},
  {key: 'tasks', icon: CheckCircleIcon},
  {key: 'mcp', icon: CpuChipIcon},
  {key: 'chat', icon: ChatBubbleLeftRightIcon},
] as const;

export function Features() {
  const t = useTranslations('Landing.features');
  return (
    <VStack gap={6} hAlign="center">
      <Heading level={2} justify="center">
        {t('title')}
      </Heading>
      <Grid columns={{minWidth: 240, repeat: 'fit'}} gap={4} style={{width: '100%', maxWidth: 1200}}>
        {FEATURES.map(({key, icon}) => (
          <Card key={key} padding={6}>
            <VStack gap={3}>
              <Icon icon={icon} size="lg" color="accent" />
              <Heading level={3}>{t(`${key}.title`)}</Heading>
              <Text type="body" color="secondary">
                {t(`${key}.body`)}
              </Text>
            </VStack>
          </Card>
        ))}
      </Grid>
    </VStack>
  );
}
