'use client';

import {usePathname} from 'next/navigation';
import {useTranslations} from 'next-intl';
import {VStack} from '@astryxdesign/core/Layout';
import {List, ListItem} from '@astryxdesign/core/List';
import {Icon} from '@astryxdesign/core/Icon';
import {Heading} from '@astryxdesign/core/Text';
import {SETTINGS_SECTIONS} from './sections';


/** The settings side nav: one link per section, the current one selected. */
export function SettingsNav({ws}: {ws: string}) {
  const t = useTranslations('Settings');
  const pathname = usePathname();
  return (
    <VStack gap={4} padding={4}>
      <Heading level={1}>{t('title')}</Heading>
      <nav aria-label={t('title')}>
        <List>
          {SETTINGS_SECTIONS.map(({id, icon}) => {
            const href = `/${ws}/settings/${id}`;
            return <ListItem key={id} label={t(`nav.${id}`)} startContent={<Icon icon={icon} />} href={href} isSelected={pathname === href} />;
          })}
        </List>
      </nav>
    </VStack>
  );
}
