import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, InkText, PagedList, ago, useMinute } from '@inkpager/ink';
import { usePages } from '../src/state/session';
import { Shell } from '../src/views/shell';
import { usePageKeys } from '../src/eink/keys';

/** Stored messages: every active page, paged 8 at a time, most urgent first. */
export default function StoredScreen() {
  const pages = usePages();
  const router = useRouter();
  const keys = usePageKeys();
  const now = useMinute();
  const sorted = [...pages].sort((a, b) => b.priority - a.priority || b.createdAt - a.createdAt);
  return (
    <Shell>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <InkText bold>STORED MSGS ({pages.length})</InkText>
        <Button small label="BACK" onPress={() => router.back()} />
      </View>
      <PagedList keys={keys} items={sorted} perPage={8} keyOf={(p) => p.id} empty="NO STORED MSGS" render={(p) => (
        <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/page/[id]', params: { id: p.id } })}
          style={{ flexDirection: 'row', gap: 8, paddingVertical: 6, borderBottomWidth: 1, borderStyle: 'dotted' }}>
          <InkText>{p.priority}</InkText>
          <View style={{ flex: 1 }}><InkText line>{p.headline}</InkText></View>
          <InkText>{ago(p.createdAt, now)}</InkText>
        </Pressable>
      )} />
    </Shell>
  );
}
