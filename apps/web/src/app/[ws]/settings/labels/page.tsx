'use client';

import {use} from 'react';
import {LabelsSettings} from '@/components/settings/LabelsSettings';

export default function Page({params}: {params: Promise<{ws: string}>}) {
  const {ws} = use(params);
  return <LabelsSettings ws={ws} />;
}
