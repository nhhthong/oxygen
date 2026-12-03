'use client';

import {use} from 'react';
import {TaskDrawer} from '@/components/tasks/TaskDrawer';

/** Intercepts `/[ws]/tasks/[key]` during in-app navigation; a direct load gets the full page instead. */
export default function TaskDrawerPage({params}: {params: Promise<{ws: string; key: string}>}) {
  const {ws, key} = use(params);
  return <TaskDrawer ws={ws} taskKey={decodeURIComponent(key)} />;
}
