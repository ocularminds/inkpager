import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { parseCaptureSpec, triageSignalSpec, type AiOutcome } from '@inkpager/core';
import { createEngine } from '../src/ai/engine';

const { engine, transport } = createEngine();

const CASES = {
  capture: () => engine.run(parseCaptureSpec, {
    now: new Date().toISOString(), tz: Intl.DateTimeFormat().resolvedOptions().timeZone, contacts: 'Alex Novak',
    draft: { kind: 'reminder' }, text: 'Remind me to call Alex Tuesday at 2pm about the invoice',
  }),
  triage: () => engine.run(triageSignalSpec, {
    now: new Date().toISOString(), tz: 'UTC', source: 'mirror', app: 'Slack', sender: 'Dana', vip: 'yes', agenda: '', rules: '', feedback: '',
    title: 'Dana', text: 'Prod DB is down and checkout is failing. Can you join the incident call now?',
  }),
};

/** M0 spike S2/S3 screen: run the shared specs through Firebase AI Logic hybrid on this device. */
export default function SpikeScreen() {
  const [local, setLocal] = useState<boolean | null>(null);
  const [out, setOut] = useState<Record<string, AiOutcome<unknown> | string>>({});
  useEffect(() => { transport.onDeviceAvailable().then(setLocal, () => setLocal(false)); }, []);
  const run = (k: keyof typeof CASES) => async () => {
    setOut((o) => ({ ...o, [k]: 'running…' }));
    const r = await CASES[k]().catch((e: unknown) => String(e));
    setOut((o) => ({ ...o, [k]: r }));
  };
  return (
    <ScrollView contentContainerStyle={s.page}>
      <Text style={s.h}>INKPAGER · AI SPIKE</Text>
      <Text style={s.t}>{Platform.OS} · transport {transport.name} · local model {local === null ? '…' : local ? 'AVAILABLE' : 'NONE (cloud fallback)'}</Text>
      <View style={s.row}>
        {(Object.keys(CASES) as (keyof typeof CASES)[]).map((k) => (
          <Pressable key={k} onPress={run(k)} style={({ pressed }) => [s.btn, pressed && s.inv]}>
            {({ pressed }) => <Text style={[s.t, pressed && s.invText]}>RUN {k.toUpperCase()}</Text>}
          </Pressable>
        ))}
      </View>
      {Object.entries(out).map(([k, v]) => (
        <View key={k} style={s.box}>
          <Text style={s.b}>{k.toUpperCase()}{typeof v === 'object' && v.ok ? ` · ${v.source.toUpperCase()} · ${v.latencyMs} ms · ${v.model}` : ''}</Text>
          <Text style={s.t} selectable>{typeof v === 'string' ? v : JSON.stringify(v.ok ? v.value : v, null, 2)}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const mono = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });
const s = StyleSheet.create({
  page: { padding: 16, gap: 12, backgroundColor: '#fff', minHeight: '100%' },
  h: { fontFamily: mono, fontWeight: '700', fontSize: 18, color: '#000', borderBottomWidth: 1, paddingBottom: 6 },
  t: { fontFamily: mono, fontSize: 14, color: '#000' },
  b: { fontFamily: mono, fontSize: 14, fontWeight: '700', color: '#000' },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  btn: { borderWidth: 1, borderColor: '#000', minHeight: 48, paddingHorizontal: 12, justifyContent: 'center' },
  inv: { backgroundColor: '#000' },
  invText: { color: '#fff' },
  box: { borderWidth: 1, borderColor: '#000', padding: 8, gap: 4 },
});
