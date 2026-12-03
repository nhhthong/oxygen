'use client';

import {useRouter} from 'next/navigation';
import {useTranslations} from 'next-intl';
import {Drawer} from '@astryxdesign/core/Drawer';
import {TaskDetail} from './TaskDetail';

/** Task detail over the list it was opened from; closing goes back to that list. */
export function TaskDrawer({ws, taskKey}: {ws: string; taskKey: string}) {
  const t = useTranslations('TaskDetail');
  const router = useRouter();
  return (
    <Drawer isOpen onOpenChange={(isOpen) => !isOpen && router.back()} label={t('drawerLabel', {key: taskKey})} width={720} padding={0}>
      <TaskDetail ws={ws} taskKey={taskKey} variant="drawer" />
    </Drawer>
  );
}
