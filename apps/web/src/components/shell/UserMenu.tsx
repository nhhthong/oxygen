'use client';

import {useRouter} from 'next/navigation';
import {useTranslations} from 'next-intl';
import {useQueryClient} from '@tanstack/react-query';
import {ArrowRightStartOnRectangleIcon} from '@heroicons/react/24/outline';
import type {SessionUser} from '@oxygen-pm/shared';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {Avatar} from '@astryxdesign/core/Avatar';
import {useLogout} from '@/api/auth';

/** Avatar in the top bar; its menu holds "Log out". */
export function UserMenu({user}: {user: SessionUser}) {
  const t = useTranslations('Shell');
  const router = useRouter();
  const queryClient = useQueryClient();
  const logout = useLogout();
  return (
    <DropdownMenu
      placement="below"
      alignment="end"
      renderTrigger={(props) => (
        <button type="button" aria-label={t('accountMenu')} {...props} style={{all: 'unset', cursor: 'pointer'}}>
          <Avatar name={user.name} size="sm" tooltip={false} />
        </button>
      )}
      items={[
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
