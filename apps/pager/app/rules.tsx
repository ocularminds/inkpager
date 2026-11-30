import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { applyRules, sortRules, type Priority, type Rule } from '@inkpager/core';
import { Button, ButtonRow, InkText, PagedList } from '@inkpager/ink';
import { useData, useSession } from '../src/state/session';
import { Choice, Field } from '../src/views/fields';
import { Shell } from '../src/views/shell';
import { usePageKeys } from '../src/eink/keys';

const FIELDS = ['sender', 'app', 'keyword', 'source'] as const;
const ACTIONS = ['mute', 'min', 'max', 'set'] as const;
const describe = (r: Rule) => `${Object.entries(r.match).map(([k, v]) => `${k}=${v}`).join(' ')} → ${r.action}${r.action === 'mute' ? '' : ` P${r.priority}`}`;

/** Triage rules (applied by the server policy after AI); TEST previews a sample through the same engine. */
export default function RulesScreen() {
  const { rules } = useData();
  const { actions } = useSession();
  const router = useRouter();
  const keys = usePageKeys();
  const [field, setField] = useState<(typeof FIELDS)[number]>('sender');
  const [value, setValue] = useState('');
  const [action, setAction] = useState<(typeof ACTIONS)[number]>('min');
  const [priority, setPriority] = useState<Priority>(4);
  const [sample, setSample] = useState('');
  const sorted = sortRules(rules);
  const add = () => {
    if (!value.trim()) return;
    actions.saveRule({ label: `${field} ${value.trim()}`, match: { [field]: value.trim() }, action, priority });
    setValue('');
  };
  const preview = sample.trim()
    ? applyRules(3, sorted, { source: 'mirror', sender: sample, app: sample, title: sample, text: sample })
    : null;
  return (
    <Shell>
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <InkText bold>RULES ({sorted.length})</InkText>
          <Button small label="BACK" onPress={() => router.back()} />
        </View>
        <PagedList keys={keys} items={sorted} perPage={5} keyOf={(r) => r.id} empty="No rules yet." render={(r) => (
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <View style={{ flex: 1 }}><InkText line>{r.enabled ? '' : '(off) '}{describe(r)}</InkText></View>
            <Button small label={r.enabled ? 'ON' : 'OFF'} selected={r.enabled} onPress={() => actions.saveRule({ ...r, enabled: !r.enabled }, r)} />
            <Button small label="DEL" accessibilityLabel={`Delete rule ${r.label}`} onPress={() => actions.deleteRule(r.id)} />
          </View>
        )} />
        <InkText bold>ADD RULE</InkText>
        <Choice<(typeof FIELDS)[number]> label="When" options={FIELDS} value={field} onChange={setField} />
        <Field label="Contains" value={value} onChange={setValue} placeholder="dana / Slack / outage" />
        <Choice<(typeof ACTIONS)[number]> label="Then" options={ACTIONS} value={action} onChange={setAction} />
        {action !== 'mute' ? <Choice<Priority> label="Priority" options={[1, 2, 3, 4, 5] as Priority[]} value={priority} onChange={setPriority} show={(p) => `P${p}`} /> : null}
        <ButtonRow><Button label="ADD RULE" disabled={!value.trim()} onPress={add} /></ButtonRow>
        <InkText bold>TEST</InkText>
        <Field label="Sample sender / app / text" value={sample} onChange={setSample} />
        {preview ? <InkText>P3 → {preview.muted ? 'MUTED' : `P${preview.priority}`}{preview.applied.length ? ` (${preview.applied.join(', ')})` : ' (no rule matched)'}</InkText> : null}
      </View>
    </Shell>
  );
}
