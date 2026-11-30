import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { InkText, ThemeCtx, themeOf } from '@inkpager/ink';
import { Platform, View } from 'react-native';
import { SessionProvider, useAuthState, useMaybeSession } from '../src/state/session';
import { Login } from '../src/views/login';
import { useOpenPageFromNotification } from '../src/push/taps';
import { useHotkeys } from '../src/web/hotkeys';
import { installPwa } from '../src/web/pwa';

installPwa();

/** Root: theme, session wiring, auth gate. No animations anywhere (e-ink rule). */
export default function Layout() {
  useEffect(() => {
    if (!__DEV__ && Platform.OS === 'web' && 'serviceWorker' in navigator) {
      void navigator.serviceWorker.register('/sw.js').catch((error) => console.warn('[inkpager] offline startup', error));
    }
  }, []);

  return (
    <ThemeCtx.Provider value={themeOf('ink')}>
      <SessionProvider>
        <Gate />
      </SessionProvider>
    </ThemeCtx.Provider>
  );
}

function Gate() {
  const user = useAuthState();
  const session = useMaybeSession();
  if (user === undefined) return null;
  if (user === null) return <Login />;
  if (!session) return <View style={{ flex: 1, padding: 16, backgroundColor: '#fff' }}><InkText>CONNECTING…</InkText></View>;
  return <Signed />;
}

function Signed() {
  useOpenPageFromNotification();
  useHotkeys();
  return <Stack screenOptions={{ headerShown: false, animation: 'none', contentStyle: { backgroundColor: '#fff' } }} />;
}
