'use client';

import {use} from 'react';
import {PlaceholderPage} from '@/components/shell/PlaceholderPage';

export default function Page({params}: {params: Promise<{key: string}>}) {
  const {key} = use(params);
  return <PlaceholderPage title={key} />;
}
