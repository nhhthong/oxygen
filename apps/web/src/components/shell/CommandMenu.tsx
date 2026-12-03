'use client';

import {useMemo} from 'react';
import {useRouter} from 'next/navigation';
import {useTranslations} from 'next-intl';
import {CommandPalette} from '@astryxdesign/core/CommandPalette';
import {createStaticSource} from '@astryxdesign/core/Typeahead';

export type CommandTarget = {id: string; label: string; href: string};

/** ⌘K palette: choosing an entry navigates to it. */
export function CommandMenu({
  isOpen,
  onOpenChange,
  targets,
}: {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  targets: CommandTarget[];
}) {
  const t = useTranslations('Shell');
  const router = useRouter();
  const source = useMemo(() => createStaticSource(targets), [targets]);
  return (
    <CommandPalette
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      searchSource={source}
      label={t('paletteLabel')}
      emptySearchText={t('paletteEmpty')}
      onValueChange={(id) => {
        const target = targets.find((item) => item.id === id);
        if (!target) return;
        onOpenChange(false);
        router.push(target.href);
      }}
    />
  );
}
