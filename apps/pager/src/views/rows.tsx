import { View } from 'react-native';
import type { Entry } from '@inkpager/core';
import { InkText, hhmm, pad } from '@inkpager/ink';

/** One agenda row on the character grid: time column, headline, priority flag for P4+. */
export function AgendaRow({ e, tz, now }: { e: Entry; tz: string; now: number }) {
  const time = e.allDay ? pad('ALL DAY', 11) : e.kind === 'event' && e.end ? `${hhmm(e.start!, tz)}-${hhmm(e.end, tz)}` : pad(hhmm(e.start!, tz), 11);
  const past = (e.end ?? e.start ?? 0) < now;
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <InkText>{time}</InkText>
      <View style={{ flex: 1 }}><InkText line style={past ? { textDecorationLine: 'line-through' } : undefined}>{e.kind === 'reminder' ? '⏰ ' : ''}{e.headline}</InkText></View>
      {e.priority >= 4 ? <InkText>{e.priority}</InkText> : null}
    </View>
  );
}
