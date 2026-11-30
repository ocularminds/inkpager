import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useTheme } from './theme';

/**
 * E-ink full refresh without vendor SDKs: briefly paint the whole screen inverse when `trigger` changes. A large-area
 * change makes the e-ink controller run a full waveform, clearing ghosting (used for P5 pages and screen changes).
 */
export function FlashRefresh({ enabled, trigger, ms = 120 }: { enabled: boolean; trigger: unknown; ms?: number }) {
  const t = useTheme();
  const [on, setOn] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!enabled) return;
    setOn(true);
    const timer = setTimeout(() => setOn(false), ms);
    return () => clearTimeout(timer);
  }, [trigger, enabled, ms]);
  if (!on) return null;
  return <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: t.fg }} />;
}
