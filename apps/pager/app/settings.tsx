import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import type { Priority, SignalSource } from '@inkpager/core';
import { Button, ButtonRow, InkText, metrics, useTheme } from '@inkpager/ink';
import { mirror } from '@inkpager/mirror';
import { auth } from '../src/session/auth';
import { requestWebNotifications } from '../src/push/register';
import { Platform } from 'react-native';
import { useData, useSession, useStatus } from '../src/state/session';
import { Shell } from '../src/views/shell';
import { NanoDownload } from '../src/web/nano';

/** Device buzz threshold, quiet hours, digest, AI status, dev test signal. */
export default function SettingsScreen() {
  const data = useData();
  const status = useStatus();
  const { actions, deviceId } = useSession();
  const router = useRouter();
  const t = useTheme();
  const me = data.devices.find((d) => d.id === deviceId);
  const [s, setS] = useState(data.settings);
  const [sig, setSig] = useState({ source: 'capture' as SignalSource, sender: 'Dana', title: 'Prod is down', text: 'Can you join the incident call now?' });
  const input = { fontFamily: metrics.font, fontSize: metrics.size, color: t.fg, borderWidth: 1, borderColor: t.fg, minHeight: 40, paddingHorizontal: 8 } as const;
  return (
    <Shell>
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <InkText bold>SETTINGS</InkText>
          <Button small label="BACK" onPress={() => router.back()} />
        </View>
        <InkText>AI on this device: {status.onDevice ? 'ON-DEVICE MODEL' : 'NO LOCAL MODEL (cloud for own notes only)'}</InkText>
        {status.onDevice ? null : <NanoDownload />}
        <InkText>Buzz this device at</InkText>
        <ButtonRow>{([3, 4, 5, null] as (Priority | null)[]).map((p) => (
          <Button small key={String(p)} label={p ? `P${p}+` : 'NEVER'} selected={(me?.buzzAt ?? null) === p} onPress={() => actions.setBuzzAt(p)} />
        ))}</ButtonRow>
        <InkText>Quiet hours (P5 still pages)</InkText>
        <ButtonRow>
          <TextInput accessibilityLabel="Quiet start" style={[input, { width: 80 }]} value={s.quietHours.start} onChangeText={(v) => setS({ ...s, quietHours: { ...s.quietHours, start: v } })} />
          <InkText>→</InkText>
          <TextInput accessibilityLabel="Quiet end" style={[input, { width: 80 }]} value={s.quietHours.end} onChangeText={(v) => setS({ ...s, quietHours: { ...s.quietHours, end: v } })} />
          <Button small label={s.quietHours.enabled ? 'ON' : 'OFF'} selected={s.quietHours.enabled} onPress={() => setS({ ...s, quietHours: { ...s.quietHours, enabled: !s.quietHours.enabled } })} />
        </ButtonRow>
        <ButtonRow>
          <Button label="SAVE SETTINGS" onPress={() => actions.saveSettings(s)} />
          <Button label="RULES" onPress={() => router.push('/rules')} />
          <Button label="CONTACTS" onPress={() => router.push('/contacts')} />
          <Button label="LOG" onPress={() => router.push('/log')} />
          <Button label="FEEDS" onPress={() => router.push('/feeds')} />
          {mirror.supported ? <Button label="MIRROR" onPress={() => router.push('/mirror')} /> : null}
          <Button label="AI SPIKE" onPress={() => router.push('/spike')} />
          <Button label="YOUR DATA" onPress={() => router.push('/account')} />
          {Platform.OS === 'web' ? <Button label="NOTIFICATIONS" onPress={() => void requestWebNotifications()} /> : null}
          <Button label="SIGN OUT" onPress={() => void auth.signOut()} />
        </ButtonRow>
        <InkText bold>TEST SIGNAL (DEV)</InkText>
        <ButtonRow>{(['capture', 'mirror', 'email'] as SignalSource[]).map((x) => (
          <Button small key={x} label={x} selected={sig.source === x} onPress={() => setSig({ ...sig, source: x })} />
        ))}</ButtonRow>
        <TextInput accessibilityLabel="Signal title" style={input} value={sig.title} onChangeText={(v) => setSig({ ...sig, title: v })} />
        <TextInput accessibilityLabel="Signal text" style={input} value={sig.text} onChangeText={(v) => setSig({ ...sig, text: v })} />
        <Button label="SEND TEST SIGNAL" onPress={() => actions.testSignal(sig)} />
        <InkText>Device {deviceId.slice(0, 12)} · tz {data.settings.tz}</InkText>
      </View>
    </Shell>
  );
}
