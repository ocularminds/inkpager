import { useCallback, useRef } from 'react';
import { useFocusEffect } from 'expo-router';
import { eink } from '@inkpager/eink';

type Direction = 'next' | 'prev';

/**
 * Page keys for the focused screen only: the native/keyboard subscription exists while this screen is focused, so a
 * list on a screen further back in the stack never captures the volume keys.
 */
export function usePageKeys(): (onKey: (d: Direction) => void) => () => void {
  const handlers = useRef(new Set<(d: Direction) => void>());
  useFocusEffect(useCallback(() => eink.onPageKey((d) => handlers.current.forEach((h) => h(d))), []));
  return useCallback((cb) => {
    handlers.current.add(cb);
    return () => { handlers.current.delete(cb); };
  }, []);
}
