import { useMemo } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { agendaBetween, openTasks, startOfLocalDay } from '@inkpager/core';
import { Button, ButtonRow, InkText, metrics, useMinute, useTheme } from '@inkpager/ink';
import { useData } from '../src/state/session';
import { AgendaRow } from '../src/views/rows';
import { Shell } from '../src/views/shell';

/** Pager home: today's agenda + task summary (static region); ticker lives in the shell. */
export default function PagerScreen() {
  const { entries, settings } = useData();
  const router = useRouter();
  const t = useTheme();
  const now = useMinute();
  const day0 = startOfLocalDay(now, settings.tz);
  const today = useMemo(() => agendaBetween(entries, day0, day0 + 86_400_000), [entries, day0]);
  const tasks = useMemo(() => openTasks(entries), [entries]);
  const overdue = tasks.filter((x) => x.due !== undefined && x.due < day0).length;
  const due = tasks.filter((x) => x.due !== undefined && x.due < day0 + 86_400_000).length;
  return (
    <Shell>
      <View style={{ gap: 2 }}>
        {today.length === 0 ? <InkText>  Nothing scheduled today.</InkText> : null}
        {today.slice(0, 8).map((e) => <AgendaRow key={e.id} e={e} tz={settings.tz} now={now} />)}
        {today.length > 8 ? <InkText>  +{today.length - 8} more…</InkText> : null}
      </View>
      <View style={{ borderTopWidth: metrics.border, borderColor: t.fg, marginVertical: 6 }} />
      <InkText bold>TASKS {due} due{overdue ? ` · ${overdue} overdue` : ''}</InkText>
      {tasks.slice(0, 4).map((x) => <InkText key={x.id} line> ▢ {x.headline}</InkText>)}
      <View style={{ marginTop: 10 }}>
        <ButtonRow>
          <Button label="+ CAPTURE" onPress={() => router.push('/capture')} />
          <Button label="AGENDA" onPress={() => router.push('/agenda')} />
          <Button label="TASKS" onPress={() => router.push('/tasks')} />
          <Button label="STORED" onPress={() => router.push('/stored')} />
          <Button label="⚙" accessibilityLabel="settings" onPress={() => router.push('/settings')} />
        </ButtonRow>
      </View>
    </Shell>
  );
}
