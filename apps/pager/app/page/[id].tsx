import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, ButtonRow, InkText } from '@inkpager/ink';
import { usePages, useSession } from '../../src/state/session';
import { Shell } from '../../src/views/shell';

const NAMES = ['', 'NOISE', 'LATER', 'INFO', 'SOON', 'NOW'];

/** Page detail: headline, WHY (reason, rule adjustments, where inference ran), actions, feedback. */
export default function PageScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const page = usePages().find((p) => p.id === id);
  const { actions } = useSession();
  const router = useRouter();
  const done = (fn: () => void) => () => { fn(); router.back(); };
  if (!page) return <Shell><InkText>Page gone (acked elsewhere).</InkText><Button label="BACK" onPress={() => router.back()} /></Shell>;
  const where = page.triage.mode === 'on_device' ? 'ON-DEVICE' : page.triage.mode === 'cloud' ? 'CLOUD' : page.triage.by.toUpperCase();
  return (
    <Shell>
      <View style={{ gap: 8 }}>
        <InkText bold inverse={page.priority === 5}> P{page.priority} {NAMES[page.priority]} </InkText>
        <InkText large>{page.headline}</InkText>
        <InkText bold>WHY</InkText>
        <InkText>{page.reason}</InkText>
        {page.adjustments.length ? <InkText>Adjusted: {page.adjustments.join(', ')}</InkText> : null}
        <InkText>Triage: {where}{page.triage.model ? ` · ${page.triage.model}` : ''}</InkText>
        <ButtonRow>
          <Button label="ACK" onPress={done(() => actions.ack(page.id))} />
          <Button label="15M" onPress={done(() => actions.snooze(page.id, 15))} />
          <Button label="1H" onPress={done(() => actions.snooze(page.id, 60))} />
          <Button label="BACK" onPress={() => router.back()} />
        </ButtonRow>
        <InkText bold>FEEDBACK</InkText>
        <ButtonRow>
          <Button label="TOO LOUD" selected={page.feedback === 'should_not_page'} onPress={() => actions.feedback(page.id, 'should_not_page')} />
          <Button label="RIGHT" selected={page.feedback === 'ok'} onPress={() => actions.feedback(page.id, 'ok')} />
          <Button label="TOO QUIET" selected={page.feedback === 'should_page'} onPress={() => actions.feedback(page.id, 'should_page')} />
        </ButtonRow>
      </View>
    </Shell>
  );
}
