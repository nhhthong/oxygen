'use client';

import {use} from 'react';
import {MembersTable} from '@/components/settings/MembersTable';

export default function Page({params}: {params: Promise<{ws: string}>}) {
  const {ws} = use(params);
  return <MembersTable ws={ws} />;
}
