import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import type { Feed } from '@inkpager/core';
import { Button, ButtonRow, InkText, ago, metrics, useMinute, useTheme } from '@inkpager/ink';
import { calls } from '../src/data/calls';
import { useData } from '../src/state/session';
import { Shell } from '../src/views/shell';

/** Feed management: Gmail (Apps Script token) and Google Calendar (secret iCal URL, write-only). */
export default function FeedsScreen() {
  const { feeds } = useData();
  const router = useRouter();
  const t = useTheme();
  const now = useMinute();
  const [token, setToken] = useState<string | null>(null);
  const [ical, setIcal] = useState('');
  const [msg, setMsg] = useState('');
  const run = (fn: () => Promise<unknown>, ok: string) => async () => {
    setMsg('…');
    try { await fn(); setMsg(ok); } catch (e) { setMsg((e as { message?: string }).message ?? String(e)); }
  };
  const gmail = feeds.filter((f) => f.kind === 'gmail_script' && f.status !== 'revoked');
  const cal = feeds.find((f) => f.kind === 'gcal_ical');
  const input = { fontFamily: metrics.font, fontSize: metrics.size, color: t.fg, borderWidth: 1, borderColor: t.fg, minHeight: 40, paddingHorizontal: 8 } as const;
  const status = (f: Feed) => `${f.status.toUpperCase()}${f.lastRunAt ? ` · ${ago(f.lastRunAt, now)} ago` : ' · never ran'}${f.lastError ? ` · ${f.lastError}` : ''}`;
  return (
    <Shell>
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <InkText bold>FEEDS</InkText>
          <Button small label="BACK" onPress={() => router.back()} />
        </View>

        <InkText bold>GMAIL (Apps Script)</InkText>
        {gmail.map((f) => (
          <View key={f.id} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <View style={{ flex: 1 }}><InkText line>{f.label} · {status(f)}</InkText></View>
            <Button small label="REVOKE" onPress={run(() => calls.revokeFeed(f.id), 'Revoked.')} />
          </View>
        ))}
        <Button label="NEW GMAIL FEED" onPress={run(async () => setToken((await calls.createFeedToken('Gmail')).token), 'Copy the token now: it is shown once.')} />
        {token ? (
          <View style={{ borderWidth: 1, borderColor: t.fg, padding: 8, gap: 4 }}>
            <InkText bold>TOKEN (shown once)</InkText>
            <InkText selectable>{token}</InkText>
            <InkText>Paste it as INKPAGER_TOKEN in the Apps Script (integrations/gmail/script/setup.md).</InkText>
          </View>
        ) : null}

        <InkText bold>CALENDAR (secret iCal address)</InkText>
        <InkText>{cal && cal.status !== 'revoked' ? `${cal.count ?? 0} connected · ${status(cal)}` : 'Not connected'}</InkText>
        <TextInput accessibilityLabel="iCal URL" autoCapitalize="none" placeholder="https://calendar.google.com/calendar/ical/…/basic.ics" style={input} value={ical} onChangeText={setIcal} />
        <ButtonRow>
          <Button label="CONNECT" disabled={!ical.trim()} onPress={run(async () => { await calls.setCalendarFeeds([ical.trim()]); setIcal(''); }, 'Saved. Syncs within 10 minutes.')} />
          <Button label="DISCONNECT" onPress={run(() => calls.setCalendarFeeds([]), 'Disconnected.')} />
        </ButtonRow>
        {msg ? <InkText>{msg}</InkText> : null}
        <InkText>The iCal address is stored server-side and never shown again. Email and calendar content is triaged on-device or by rules, never the cloud model.</InkText>
      </View>
    </Shell>
  );
}
