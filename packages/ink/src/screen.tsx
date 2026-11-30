import type { ReactNode } from 'react';
import { View } from 'react-native';
import { metrics, useTheme } from './theme';

/**
 * Pager layout: status line / body / ticker, fixed regions, centred on a 40-column grid.
 * `wide` lifts the column limit for desktop management screens.
 */
export function Screen({ status, ticker, children, wide }: { status: ReactNode; ticker?: ReactNode; children: ReactNode; wide?: boolean }) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center' }}>
      <View style={{ flex: 1, width: '100%', maxWidth: wide ? 960 : metrics.cols * 10 + 32, paddingHorizontal: 12 }}>
        {status}
        <View style={{ flex: 1, overflow: 'hidden', paddingVertical: 4 }}>{children}</View>
        {ticker}
      </View>
    </View>
  );
}
