'use client';

import {useTranslations} from 'next-intl';
import {BuildingOffice2Icon} from '@heroicons/react/24/outline';
import type {WorkspaceMembership} from '@oxygen-pm/shared';
import {SideNavHeading} from '@astryxdesign/core/SideNav';
import {ListItem} from '@astryxdesign/core/List';
import {NavIcon} from '@astryxdesign/core/NavIcon';
import {Icon} from '@astryxdesign/core/Icon';

/** Side nav heading: the current workspace, with a menu to switch or create one. */
export function WorkspaceSwitcher({current, workspaces}: {current: string; workspaces: WorkspaceMembership[]}) {
  const t = useTranslations('Shell');
  const name = workspaces.find((w) => w.slug === current)?.name ?? current;
  return (
    <SideNavHeading
      heading={name}
      subheading={t('switchWorkspace')}
      icon={<NavIcon icon={<Icon icon={BuildingOffice2Icon} size="sm" />} />}
      menu={
        <>
          {workspaces.map((w) => (
            <ListItem key={w.slug} label={w.name} href={`/${w.slug}/home`} />
          ))}
          <ListItem label={t('createWorkspace')} href="/onboarding" />
        </>
      }
    />
  );
}
