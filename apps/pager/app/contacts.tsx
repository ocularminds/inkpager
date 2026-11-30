import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, ButtonRow, InkText, PagedList } from '@inkpager/ink';
import { useData, useSession } from '../src/state/session';
import { Field } from '../src/views/fields';
import { Shell } from '../src/views/shell';
import { usePageKeys } from '../src/eink/keys';

/** Contacts and VIPs. VIP senders are raised to at least P4 by the policy (unless muted). */
export default function ContactsScreen() {
  const { contacts } = useData();
  const { actions } = useSession();
  const router = useRouter();
  const keys = usePageKeys();
  const [name, setName] = useState('');
  const [emails, setEmails] = useState('');
  const [vip, setVip] = useState(true);
  const sorted = [...contacts].sort((a, b) => Number(b.vip) - Number(a.vip) || a.name.localeCompare(b.name));
  const add = () => {
    if (!name.trim()) return;
    const email = emails.split(',').map((e) => e.trim()).filter(Boolean);
    actions.saveContact({ name: name.trim(), vip, handles: { email, phone: [], app: {} } });
    setName(''); setEmails('');
  };
  return (
    <Shell>
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <InkText bold>CONTACTS ({contacts.length})</InkText>
          <Button small label="BACK" onPress={() => router.back()} />
        </View>
        <PagedList keys={keys} items={sorted} perPage={6} keyOf={(c) => c.id} empty="No contacts yet." render={(c) => (
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <View style={{ flex: 1 }}><InkText line>{c.name}{c.handles.email.length ? ` · ${c.handles.email[0]}` : ''}</InkText></View>
            <Button small label="VIP" selected={c.vip} onPress={() => actions.saveContact({ name: c.name, vip: !c.vip }, c)} />
            <Button small label="DEL" accessibilityLabel={`Delete contact ${c.name}`} onPress={() => actions.deleteContact(c.id)} />
          </View>
        )} />
        <InkText bold>ADD CONTACT</InkText>
        <Field label="Name" value={name} onChange={setName} placeholder="Dana" />
        <Field label="Emails (comma separated)" value={emails} onChange={setEmails} placeholder="dana@example.com" />
        <ButtonRow>
          <Button label="VIP" selected={vip} onPress={() => setVip(!vip)} />
          <Button label="ADD CONTACT" disabled={!name.trim()} onPress={add} />
        </ButtonRow>
      </View>
    </Shell>
  );
}
