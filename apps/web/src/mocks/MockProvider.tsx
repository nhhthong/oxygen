'use client';

import dynamic from 'next/dynamic';
import {setApiReady} from '@/api/ready';

const MockWorker = dynamic(() => import('./MockWorker'), {ssr: false});

/** Phase 1 has no backend: every build serves the API from the mock service worker. */
const mockingEnabled = process.env.NEXT_PUBLIC_API_MOCKING !== 'disabled';

// Close the API gate at module load in the browser, before any component can call the API;
// MockWorker opens it once the worker is running.
let markReady: () => void = () => {};
if (mockingEnabled && typeof window !== 'undefined') {
  setApiReady(new Promise<void>((resolve) => (markReady = resolve)));
}

export function MockProvider({children}: {children: React.ReactNode}) {
  return (
    <>
      {mockingEnabled && <MockWorker onReady={markReady} />}
      {children}
    </>
  );
}
