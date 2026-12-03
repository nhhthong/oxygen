'use client';

import {use} from 'react';
import {TaskDetail} from '@/components/tasks/TaskDetail';

/** Task detail on a direct URL; lists open the same detail in a drawer. */
export default function TaskPage({params}: {params: Promise<{ws: string; key: string}>}) {
  const {ws, key} = use(params);
  return <TaskDetail ws={ws} taskKey={decodeURIComponent(key)} />;
}
