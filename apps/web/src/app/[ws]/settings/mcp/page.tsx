'use client';

import {use} from 'react';
import {McpGuide} from '@/components/settings/McpGuide';

export default function Page({params}: {params: Promise<{ws: string}>}) {
  const {ws} = use(params);
  return <McpGuide ws={ws} />;
}
