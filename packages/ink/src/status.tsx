import { memo } from 'react';
import { View } from 'react-native';
import { useMinute } from './clock';
import { dayLabel, hhmm } from './format';
import { InkText } from './text';
import { metrics, useTheme } from './theme';

export interface StatusLineProps {
  tz: string;
  /** e.g. OFFLINE / SYNC */
  sync?: string;
  /** e.g. NANO / CLOUD / AI… — where inference runs */
  ai?: string;
}

/** Top status line, minute resolution. */
export const StatusLine = memo(function StatusLine({ tz, sync, ai }: StatusLineProps) {
  const t = useTheme();
  const now = useMinute();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', borderBottomWidth: metrics.border, borderColor: t.fg, paddingVertical: 2, height: metrics.line + 6 }}>
      <InkText bold>INKPAGER</InkText>
      <InkText>{[sync, ai].filter(Boolean).join(' ')}</InkText>
      <InkText>{dayLabel(now, tz)} {hhmm(now, tz)}</InkText>
    </View>
  );
});
