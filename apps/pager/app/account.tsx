import { useState } from 'react';
import { Platform, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, ButtonRow, InkText } from '@inkpager/ink';
import { calls } from '../src/data/calls';
import { auth } from '../src/session/auth';
import { Field } from '../src/views/fields';
import { Shell } from '../src/views/shell';

/** Your data: export everything (JSON) or delete the account and all data. */
export default function AccountScreen() {
  const router = useRouter();
  const [msg, setMsg] = useState('');
  const [confirm, setConfirm] = useState('');
  const exportData = async () => {
    setMsg('Exporting…');
    try {
      const data = await calls.exportMyData();
      const n = Object.values(data).reduce((sum, c) => sum + Object.keys(c).length, 0);
      if (Platform.OS === 'web') {
        const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
        const a = document.createElement('a');
        a.href = url; a.download = `inkpager-export-${new Date().toISOString().slice(0, 10)}.json`; a.click();
        URL.revokeObjectURL(url);
      }
      setMsg(`Exported ${n} documents.`);
    } catch (e) { setMsg((e as Error).message); }
  };
  const remove = async () => {
    setMsg('Deleting…');
    try { await calls.deleteMyAccount(); await auth.signOut().catch(() => {}); } catch (e) { setMsg((e as Error).message); }
  };
  return (
    <Shell>
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <InkText bold>YOUR DATA</InkText>
          <Button small label="BACK" onPress={() => router.back()} />
        </View>
        <InkText>Export downloads everything you own as JSON (secret calendar links excluded).</InkText>
        <ButtonRow><Button label="EXPORT DATA" onPress={() => void exportData()} /></ButtonRow>
        <InkText bold>DELETE ACCOUNT</InkText>
        <InkText>Deletes all entries, pages, feeds, devices and your sign-in. This cannot be undone.</InkText>
        <Field label="Type DELETE to confirm" value={confirm} onChange={setConfirm} />
        <ButtonRow><Button label="DELETE ACCOUNT" disabled={confirm !== 'DELETE'} onPress={() => void remove()} /></ButtonRow>
        {msg ? <InkText>{msg}</InkText> : null}
      </View>
    </Shell>
  );
}
