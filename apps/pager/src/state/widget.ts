import { widgetSnapshot } from '@inkpager/core';
import { updateWidget } from '@inkpager/widget';
import type { Stores } from './model';

/** Keep the home-screen widget in sync with pages + agenda (debounced). Returns a stop function. */
export function startWidget(stores: Stores): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let last = '';
  const update = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const d = stores.data.get();
      const snap = widgetSnapshot(stores.pages.get(), d.entries, Date.now(), d.settings.tz);
      const key = JSON.stringify({ ...snap, updatedAt: 0 });
      if (key === last) return; // avoid redundant widget redraws (e-ink)
      last = key;
      updateWidget(snap);
    }, 1_000);
  };
  const unsubs = [stores.pages.subscribe(update), stores.data.subscribe(update)];
  const minute = setInterval(update, 60_000);
  update();
  return () => { unsubs.forEach((u) => u()); clearInterval(minute); clearTimeout(timer); };
}
