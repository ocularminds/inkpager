import { memo, useState } from 'react';
import { View } from 'react-native';
import { visiblePages, type Page } from '@inkpager/core';
import { Button, ButtonRow } from './button';
import { useMinute } from './clock';
import { InkText } from './text';
import { metrics, useTheme } from './theme';

export interface TickerProps {
  pages: Page[];
  onAck: (id: string) => void;
  onSnooze: (id: string) => void;
  onWhy: (id: string) => void;
}

/**
 * The single live pager line. Memoised and fed by its own pages subscription so it is the only region
 * that repaints when a page arrives (e-ink partial refresh discipline). Fixed height: no reflow.
 */
export const Ticker = memo(function Ticker({ pages, onAck, onSnooze, onWhy }: TickerProps) {
  const t = useTheme();
  const minute = useMinute();
  const visible = visiblePages(pages, Math.max(minute, Date.now()));
  const [i, setI] = useState(0);
  const idx = visible.length ? Math.min(i, visible.length - 1) : 0;
  const p = visible[idx];
  return (
    <View style={{ borderTopWidth: metrics.borderStrong, borderColor: t.fg, paddingVertical: 6, gap: 6, height: metrics.line + metrics.touch + 20 }}
      accessibilityLiveRegion="polite">
      <InkText line inverse={p?.priority === 5}>
        {p ? `▶${p.priority}${p.count > 1 ? `×${p.count}` : ''} ${p.headline}` : '  NO NEW MSGS'}
      </InkText>
      <ButtonRow>
        <Button small label="ACK" disabled={!p} onPress={() => p && onAck(p.id)} />
        <Button small label="SNZ" disabled={!p} onPress={() => p && onSnooze(p.id)} />
        <Button small label="WHY" disabled={!p} onPress={() => p && onWhy(p.id)} />
        <View style={{ flex: 1 }} />
        <InkText>{visible.length ? `${idx + 1}/${visible.length}` : '0/0'}</InkText>
        <Button small label="◀" accessibilityLabel="previous message" disabled={idx === 0} onPress={() => setI(idx - 1)} />
        <Button small label="▶" accessibilityLabel="next message" disabled={idx >= visible.length - 1} onPress={() => setI(idx + 1)} />
      </ButtonRow>
    </View>
  );
});
