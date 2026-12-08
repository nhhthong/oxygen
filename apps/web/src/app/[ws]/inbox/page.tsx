'use client';

import {use} from 'react';
import {InboxView} from '@/components/inbox/InboxView';

export default function InboxPage({params}: {params: Promise<{ws: string}>}) {
  const {ws} = use(params);
  return <InboxView ws={ws} />;
}
