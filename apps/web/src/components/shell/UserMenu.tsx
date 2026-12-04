'use client';

import {useRouter} from 'next/navigation';
import {useTranslations} from 'next-intl';
import {useQueryClient} from '@tanstack/react-query';
import {ArrowRightStartOnRectangleIcon, UserCircleIcon} from '@heroicons/react/24/outline';
import type {SessionUser} from '@oxygen-pm/shared';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {Avatar} from '@astryxdesign/core/Avatar';
import {useLogout} from '@/api/auth';

/** Avatar in the top bar; its menu leads to the profile and holds "Log out". */
export function UserMenu({ws, user}: {ws: string; user: SessionUser}) {
  const t = useTranslations('Shell');
  const router = useRouter();
  const queryClient = useQueryClient();
  const logout = useLogout();
  return (
    <DropdownMenu
      placement="below"
      alignment="end"
      renderTrigger={(props) => (
        <button type="button" aria-label={t('accountMenu')} {...props} style={{padding: 0, border: 0, background: 'none', borderRadius: '50%', cursor: 'pointer'}}>
          <Avatar name={user.name} size="sm" tooltip={false} />
        </button>
      )}
      items={[
        {id: 'profile', label: user.name, description: user.email, icon: UserCircleIcon, href: `/${ws}/settings/profile`},
        {
          id: 'logout',
          label: t('logOut'),
          icon: ArrowRightStartOnRectangleIcon,
          onClick: () =>
            logout.mutate(undefined, {
              onSuccess: () => {
                queryClient.clear();
                router.replace('/login');
              },
            }),
        },
      ]}
    />
  );
}
