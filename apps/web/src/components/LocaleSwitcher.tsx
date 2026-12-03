'use client';

import {useTransition} from 'react';
import {useRouter} from 'next/navigation';
import {useLocale, useTranslations} from 'next-intl';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {setLocale} from '@/i18n/set-locale';

export function LocaleSwitcher() {
  const t = useTranslations('LocaleSwitcher');
  const locale = useLocale();
  const router = useRouter();
  const [, startTransition] = useTransition();
  return (
    <SegmentedControl
      label={t('label')}
      value={locale}
      onChange={(next) =>
        startTransition(async () => {
          await setLocale(next);
          router.refresh();
        })
      }>
      <SegmentedControlItem value="en" label="English" />
      <SegmentedControlItem value="vi" label="Tiếng Việt" />
    </SegmentedControl>
  );
}
