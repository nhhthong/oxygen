'use client';

import {useMemo, useState, type ReactNode} from 'react';
import {usePathname} from 'next/navigation';
import {useTranslations} from 'next-intl';
import {
  ChartBarIcon,
  CheckCircleIcon,
  Cog6ToothIcon,
  FolderIcon,
  HomeIcon,
  InboxIcon,
  MagnifyingGlassIcon,
} from '@heroicons/react/24/outline';
import type {Session} from '@oxygen-pm/shared';
import {AppShell} from '@astryxdesign/core/AppShell';
import {Badge} from '@astryxdesign/core/Badge';
import {SideNav, SideNavItem, SideNavSection} from '@astryxdesign/core/SideNav';
import {TopNav} from '@astryxdesign/core/TopNav';
import {Button} from '@astryxdesign/core/Button';
import {Kbd} from '@astryxdesign/core/Kbd';
import {Icon} from '@astryxdesign/core/Icon';
import {useHotkeys} from '@astryxdesign/core/hooks';
import {useNotifications} from '@/api/notifications';
import {useWorkspaceHome} from '@/api/workspaces';
import {useWorkspaceRealtime} from '@/api/realtime';
import {WorkspaceSwitcher} from './WorkspaceSwitcher';
import {CommandMenu, type CommandTarget} from './CommandMenu';
import {UserMenu} from './UserMenu';
import {QuickCreateTask} from './QuickCreateTask';

const sections = [
  {id: 'home', icon: HomeIcon},
  {id: 'inbox', icon: InboxIcon},
  {id: 'dashboard', icon: ChartBarIcon},
  {id: 'projects', icon: FolderIcon},
  {id: 'tasks', icon: CheckCircleIcon},
  {id: 'settings', icon: Cog6ToothIcon},
] as const;

/** The `shell-side-nav` frame around every `/[ws]/*` page. */
export function AppFrame({ws, session, children}: {ws: string; session: Session; children: ReactNode}) {
  const t = useTranslations('Shell');
  const pathname = usePathname();
  useWorkspaceRealtime(ws);
  const projectData = useWorkspaceHome(ws).data?.projects;
  const projects = useMemo(() => projectData ?? [], [projectData]);
  const unreadCount = useNotifications(ws, {limit: 1}).data?.unreadCount ?? 0;
  const [isPaletteOpen, setPaletteOpen] = useState(false);
  useHotkeys([{keys: 'mod+k', onPress: () => setPaletteOpen(true), allowInInputs: true}]);

  const href = (id: string) => `/${ws}/${id}`;
  const isCurrent = (path: string) => pathname === path;
  const targets = useMemo<CommandTarget[]>(
    () => [
      ...sections.map((s) => ({id: s.id, label: t(`nav.${s.id}`), href: `/${ws}/${s.id}`})),
      ...projects.map((p) => ({id: `project-${p.key}`, label: p.name, href: `/${ws}/projects/${p.key}`})),
    ],
    [projects, t, ws],
  );

  const item = (id: (typeof sections)[number]['id']) => {
    const section = sections.find((s) => s.id === id)!;
    return (
      <SideNavItem
        key={id}
        label={t(`nav.${id}`)}
        icon={section.icon}
        href={href(id)}
        isSelected={id === 'settings' ? pathname.startsWith(href(id)) : isCurrent(href(id))}
        endContent={id === 'inbox' && unreadCount > 0 ? <Badge variant="info" label={unreadCount} /> : undefined}
      />
    );
  };

  return (
    <>
      <AppShell
        contentPadding={0}
        sideNav={
          <SideNav header={<WorkspaceSwitcher current={ws} workspaces={session.workspaces} />}>
            <SideNavSection title={t('nav.label')} isHeaderHidden>
              {item('home')}
              {item('inbox')}
              {item('dashboard')}
              <SideNavItem
                label={t('nav.projects')}
                icon={FolderIcon}
                href={href('projects')}
                isSelected={isCurrent(href('projects'))}
                collapsible={{defaultIsCollapsed: false}}>
                {projects.map((p) => (
                  <SideNavItem
                    key={p.id}
                    label={p.name}
                    href={`/${ws}/projects/${p.key}`}
                    isSelected={isCurrent(`/${ws}/projects/${p.key}`)}
                  />
                ))}
              </SideNavItem>
              {item('tasks')}
              {item('settings')}
            </SideNavSection>
          </SideNav>
        }
        topNav={
          <TopNav
            endContent={
              <>
                <Button
                  label={t('search')}
                  variant="secondary"
                  icon={<Icon icon={MagnifyingGlassIcon} size="sm" />}
                  endContent={<Kbd keys="mod+k" />}
                  onClick={() => setPaletteOpen(true)}
                />
                <QuickCreateTask ws={ws} projects={projects} />
                <UserMenu ws={ws} user={session.user} />
              </>
            }
          />
        }>
        {children}
      </AppShell>
      <CommandMenu isOpen={isPaletteOpen} onOpenChange={setPaletteOpen} targets={targets} />
    </>
  );
}
