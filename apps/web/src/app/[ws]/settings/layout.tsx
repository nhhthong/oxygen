'use client';

import {use, type ReactNode} from 'react';
import {Layout, LayoutContent, LayoutPanel} from '@astryxdesign/core/Layout';
import {SettingsNav} from '@/components/settings/SettingsNav';

/** Settings: the section nav beside the current section. */
export default function SettingsLayout({children, params}: {children: ReactNode; params: Promise<{ws: string}>}) {
  const {ws} = use(params);
  return (
    <Layout
      height="fill"
      start={
        <LayoutPanel width={240} padding={0} hasDivider>
          <SettingsNav ws={ws} />
        </LayoutPanel>
      }
      content={
        <LayoutContent padding={6}>
          {children}
        </LayoutContent>
      }
    />
  );
}
