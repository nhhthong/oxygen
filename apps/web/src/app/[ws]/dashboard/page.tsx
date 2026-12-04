'use client';

import {use} from 'react';
import {useTranslations} from 'next-intl';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {Center} from '@astryxdesign/core/Center';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Grid} from '@astryxdesign/core/Grid';
import {useDashboard} from '@/api/dashboard';
import {StatusChart} from '@/components/dashboard/StatusChart';

/** The workspace's numbers and charts. */
export default function DashboardPage({params}: {params: Promise<{ws: string}>}) {
  const {ws} = use(params);
  const t = useTranslations('Dashboard');
  const dashboard = useDashboard(ws);

  let content;
  if (dashboard.isError) {
    content = (
      <Center axis="both" padding={6}>
        <Text type="body">{t('loadFailed')}</Text>
      </Center>
    );
  } else if (!dashboard.data) {
    content = (
      <Center axis="both" padding={6}>
        <Spinner size="lg" aria-label={t('loading')} />
      </Center>
    );
  } else {
    content = (
      <Grid columns={{minWidth: 360}} gap={4}>
        <StatusChart byStatus={dashboard.data.byStatus} />
      </Grid>
    );
  }

  return (
    <Layout
      height="fill"
      header={
        <LayoutHeader hasDivider padding={4}>
          <Heading level={1}>{t('title')}</Heading>
        </LayoutHeader>
      }
      content={<LayoutContent padding={4}>{content}</LayoutContent>}
    />
  );
}
