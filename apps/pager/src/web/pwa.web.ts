/**
 * Web: register the app-shell service worker (offline start; data offline comes from Firestore's cache).
 * The manifest + icons are linked by public/index.html. Skipped in development unless ?pwa=1.
 */
export function installPwa(): void {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  const force = new URLSearchParams(location.search).get('pwa') === '1';
  if (__DEV__ && !force) return;
  void navigator.serviceWorker.register('/sw.js').catch((e) => console.warn('[inkpager] service worker', e));
}
