import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { Button, ButtonRow, InkText, metrics, useTheme } from '@inkpager/ink';
import { usingEmulators } from '../data/web';
import { auth } from '../session/auth';

/** Email/password sign-in (D8). */
export function Login() {
  const t = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const run = (fn: typeof auth.signIn) => async () => {
    setError('');
    try { await fn(email.trim(), password); } catch (e) { setError((e as { code?: string }).code ?? String(e)); }
  };
  const input = { fontFamily: metrics.font, fontSize: metrics.size, color: t.fg, borderWidth: 1, borderColor: t.fg, minHeight: metrics.touch, paddingHorizontal: 8 } as const;
  return (
    <View style={{ flex: 1, backgroundColor: t.bg, padding: 16, gap: 12, maxWidth: 432, width: '100%', alignSelf: 'center' }}>
      <InkText bold>INKPAGER{usingEmulators ? ' · EMULATORS' : ''}</InkText>
      <InkText>SIGN IN</InkText>
      <TextInput accessibilityLabel="Email" placeholder="email" autoCapitalize="none" keyboardType="email-address" style={input} value={email} onChangeText={setEmail} />
      <TextInput accessibilityLabel="Password" placeholder="password" secureTextEntry style={input} value={password} onChangeText={setPassword} onSubmitEditing={run(auth.signIn)} />
      <ButtonRow>
        <Button label="SIGN IN" onPress={run(auth.signIn)} />
        <Button label="CREATE ACCOUNT" onPress={run(auth.signUp)} />
      </ButtonRow>
      {error ? <InkText inverse> {error} </InkText> : null}
    </View>
  );
}
