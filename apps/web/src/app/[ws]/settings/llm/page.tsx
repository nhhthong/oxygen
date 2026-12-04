'use client';

import {use} from 'react';
import {LlmKeyForm} from '@/components/settings/LlmKeyForm';

export default function Page({params}: {params: Promise<{ws: string}>}) {
  const {ws} = use(params);
  return <LlmKeyForm ws={ws} />;
}
