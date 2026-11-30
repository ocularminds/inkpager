import { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { openTasks } from '@inkpager/core';
import { Button, InkText, PagedList, dayLabel } from '@inkpager/ink';
import { useData, useSession } from '../src/state/session';
import { Shell } from '../src/views/shell';
import { usePageKeys } from '../src/eink/keys';

/** Open tasks; tapping a row completes it. */
export default function TasksScreen() {
  const { entries, settings } = useData();
  const { actions } = useSession();
  const router = useRouter();
  const keys = usePageKeys();
  const tasks = useMemo(() => openTasks(entries), [entries]);
  return (
    <Shell>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <InkText bold>TASKS ({tasks.length})</InkText>
        <Button small label="BACK" onPress={() => router.back()} />
      </View>
      <PagedList keys={keys} items={tasks} perPage={10} keyOf={(x) => x.id} empty="All clear." render={(x) => (
        <Pressable accessibilityRole="button" accessibilityLabel={`Complete ${x.title}`} onPress={() => actions.setEntryStatus(x.id, 'done')}
          style={{ flexDirection: 'row', gap: 8, paddingVertical: 6 }}>
          <InkText>▢</InkText>
          <View style={{ flex: 1 }}><InkText line>{x.headline}</InkText></View>
          {x.due !== undefined ? <InkText>{dayLabel(x.due + 3 * 3_600_000, settings.tz).slice(0, 6)}</InkText> : null}
        </Pressable>
      )} />
    </Shell>
  );
}
