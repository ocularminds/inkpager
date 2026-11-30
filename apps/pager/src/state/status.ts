import { clearStatus, showStatus } from '../status/ongoing';
import type { Stores } from './model';

/** Keep the Android ongoing status notification in sync with the pages store. Returns a stop function. */
export function startStatus(stores: Stores): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const update = () => { clearTimeout(timer); timer = setTimeout(() => void showStatus(stores.pages.get()).catch(() => {}), 500); };
  const unsub = stores.pages.subscribe(update);
  const minute = setInterval(update, 60_000); // snoozes expiring, digests becoming due
  update();
  return () => { unsub(); clearInterval(minute); clearTimeout(timer); void clearStatus(); };
}
