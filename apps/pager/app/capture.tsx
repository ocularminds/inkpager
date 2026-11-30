import { useMemo, useState } from 'react';
import { TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { parseCapture } from '@inkpager/core';
import { Button, ButtonRow, InkText, dayLabel, hhmm, metrics, useTheme } from '@inkpager/ink';
import { useData, useSession } from '../src/state/session';
import { Shell } from '../src/views/shell';

/** One input + live deterministic preview. Saved instantly (offline-safe); AI refines afterwards. */
export default function CaptureScreen() {
  const { settings, contacts } = useData();
  const { actions } = useSession();
  const router = useRouter();
  const t = useTheme();
  const [text, setText] = useState('');
  const known = useMemo(() => contacts.map((c) => ({ id: c.id, name: c.name, aliases: c.aliases })), [contacts]);
  const draft = useMemo(() => (text.trim() ? parseCapture(text, { now: Date.now(), settings, contacts: known }) : null), [text, settings, known]);
  const when = draft?.start ?? draft?.due;
  const save = () => {
    if (!text.trim()) return;
    actions.capture(text.trim());
    router.back();
  };
  return (
    <Shell>
      <InkText bold>CAPTURE</InkText>
      <TextInput
        autoFocus multiline accessibilityLabel="Capture" value={text} onChangeText={setText} onSubmitEditing={save} blurOnSubmit
        placeholder="Remind me to call Alex Tue 2pm re invoice"
        style={{ fontFamily: metrics.font, fontSize: metrics.size, color: t.fg, borderWidth: 1, borderColor: t.fg, minHeight: 88, padding: 8, marginVertical: 8, textAlignVertical: 'top' }}
      />
      <InkText line>{draft ? `${draft.kind.toUpperCase()} P${draft.priority}${when ? ` · ${dayLabel(when, settings.tz)}${draft.allDay ? '' : ' ' + hhmm(when, settings.tz)}` : ''}` : ' '}</InkText>
      <InkText line>{draft ? `▶ ${draft.headline}` : ' '}</InkText>
      <ButtonRow>
        <Button label="SAVE" onPress={save} disabled={!text.trim()} />
        <Button label="CANCEL" onPress={() => router.back()} />
      </ButtonRow>
      <InkText>Saved instantly, even offline. AI tidies it on-device when possible.</InkText>
    </Shell>
  );
}
