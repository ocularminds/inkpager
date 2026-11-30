import { useMemo } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { agendaBetween, startOfLocalDay, type Entry } from '@inkpager/core';
import { Button, InkText, PagedList, dayLabel, useMinute } from '@inkpager/ink';
import { useData } from '../src/state/session';
import { AgendaRow } from '../src/views/rows';
import { Shell } from '../src/views/shell';
import { usePageKeys } from '../src/eink/keys';

type Row = { key: string; day: string } | { key: string; e: Entry };

/** Seven-day agenda, paged (no scrolling on e-ink). */
export default function AgendaScreen() {
  const { entries, settings } = useData();
  const router = useRouter();
  const keys = usePageKeys();
  const now = useMinute();
  const rows = useMemo(() => {
    const out: Row[] = [];
    const d0 = startOfLocalDay(now, settings.tz);
    for (let i = 0; i < 7; i++) {
      const from = d0 + i * 86_400_000;
      const items = agendaBetween(entries, from, from + 86_400_000);
      if (!items.length) continue;
      out.push({ key: `d${i}`, day: dayLabel(from + 3 * 3_600_000, settings.tz) });
      for (const e of items) out.push({ key: e.id, e });
    }
    return out;
  }, [entries, now, settings.tz]);
  return (
    <Shell>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <InkText bold>AGENDA · 7 DAYS</InkText>
        <Button small label="BACK" onPress={() => router.back()} />
      </View>
      <PagedList keys={keys} items={rows} perPage={14} keyOf={(r) => r.key} empty="Nothing in the next 7 days."
        render={(r) => ('day' in r ? <InkText bold inverse> {r.day} </InkText> : <AgendaRow e={r.e} tz={settings.tz} now={now} />)} />
    </Shell>
  );
}
