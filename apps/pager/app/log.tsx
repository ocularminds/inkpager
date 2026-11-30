import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { formatShare, inferenceShare, type Page } from '@inkpager/core';
import { queries, watch } from '@inkpager/core/store';
import { Button, ButtonRow, InkText, PagedList, ago, useMinute } from '@inkpager/ink';
import { useSession } from '../src/state/session';
import { Shell } from '../src/views/shell';
import { usePageKeys } from '../src/eink/keys';

const where = (p: Page) => (p.triage.mode === 'on_device' ? 'ON-DEVICE' : p.triage.mode === 'cloud' ? 'CLOUD' : p.triage.by.toUpperCase());

/** Triage log: last 50 pages in any state, where inference ran (with the on-device share), and feedback that tunes future triage (few-shots). */
export default function LogScreen() {
  const { db, user, actions } = useSession();
  const router = useRouter();
  const keys = usePageKeys();
  const now = useMinute();
  const [pages, setPages] = useState<Page[]>([]);
  useEffect(() => watch(db, user.uid, 'pages', queries.recentPages(db), (l) => setPages(l.items)), [db, user.uid]);
  return (
    <Shell>
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <InkText bold>TRIAGE LOG ({pages.length})</InkText>
          <Button small label="BACK" onPress={() => router.back()} />
        </View>
        {pages.length > 0 && <InkText line>{formatShare(inferenceShare(pages))}</InkText>}
        <PagedList keys={keys} items={pages} perPage={4} keyOf={(p) => p.id} empty="No pages yet." render={(p) => (
          <View style={{ borderBottomWidth: 1, borderStyle: 'dotted', paddingVertical: 4, gap: 2 }}>
            <InkText line bold>P{p.priority} {p.headline}</InkText>
            <InkText line>{where(p)} · {p.state.toUpperCase()} · {ago(p.createdAt, now)} ago</InkText>
            <InkText line>{p.reason}</InkText>
            <ButtonRow>
              <Button small label="TOO LOUD" selected={p.feedback === 'should_not_page'} onPress={() => actions.feedback(p.id, 'should_not_page')} />
              <Button small label="RIGHT" selected={p.feedback === 'ok'} onPress={() => actions.feedback(p.id, 'ok')} />
              <Button small label="TOO QUIET" selected={p.feedback === 'should_page'} onPress={() => actions.feedback(p.id, 'should_page')} />
            </ButtonRow>
          </View>
        )} />
      </View>
    </Shell>
  );
}
