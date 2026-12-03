'use client';

import {useEffect} from 'react';
import {worker} from './browser';

/** Browser-only (loaded with `ssr: false`): `msw/browser` has no server build. */
export default function MockWorker({onReady}: {onReady: () => void}) {
  useEffect(() => {
    worker.start({quiet: true, onUnhandledFrame: 'bypass'}).then(onReady, onReady);
  }, [onReady]);
  return null;
}
