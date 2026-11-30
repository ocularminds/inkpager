import { Platform } from 'react-native';
import { requireOptionalNativeModule, type EventSubscription } from 'expo';

type Direction = 'next' | 'prev';
interface Native {
  isEink(): boolean;
  setPageKeysEnabled(enabled: boolean): void;
  addListener(event: 'onPageKey', cb: (e: { direction: Direction }) => void): EventSubscription;
}

const native = Platform.OS === 'android' ? requireOptionalNativeModule<Native>('InkEink') : null;

/** E-ink device support. Web: `?eink=1` forces e-ink mode; keyboard PageUp/PageDown/arrow keys page. */
export const eink = {
  isEink(): boolean {
    if (native) return native.isEink();
    if (Platform.OS === 'web') return new URLSearchParams(globalThis.location?.search ?? '').get('eink') === '1';
    return false;
  },
  /** Subscribe to hardware/keyboard page keys; returns unsubscribe. */
  onPageKey(cb: (d: Direction) => void): () => void {
    if (native) {
      native.setPageKeysEnabled(true);
      const sub = native.addListener('onPageKey', (e) => cb(e.direction));
      return () => { sub.remove(); native.setPageKeysEnabled(false); };
    }
    const g = globalThis as { addEventListener?: (t: string, f: (e: KeyboardEvent) => void) => void; removeEventListener?: (t: string, f: (e: KeyboardEvent) => void) => void };
    if (!g.addEventListener) return () => {};
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest?.('input,textarea')) return;
      if (e.key === 'PageDown' || e.key === 'ArrowRight') { e.preventDefault(); cb('next'); }
      if (e.key === 'PageUp' || e.key === 'ArrowLeft') { e.preventDefault(); cb('prev'); }
    };
    g.addEventListener('keydown', onKey);
    return () => g.removeEventListener?.('keydown', onKey);
  },
};
