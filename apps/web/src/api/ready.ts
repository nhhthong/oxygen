/**
 * API calls wait on this gate. In phase 1 the mock service worker must be running before the first
 * request; the gate lets pages render (and server-render) without waiting for it.
 */
let ready: Promise<void> = Promise.resolve();

export function setApiReady(promise: Promise<void>) {
  ready = promise;
}

export function whenApiReady() {
  return ready;
}
