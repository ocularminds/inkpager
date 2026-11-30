import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { eink } from '@inkpager/eink';
import type { Db } from '@inkpager/core/store';
import { createTransport } from '../ai/transport';
import { createDb } from '../data/db';
import { auth } from '../session/auth';
import { deviceId as deviceIdPort } from '../session/device';
import type { SessionUser } from '../session/types';
import { createActions, type Actions } from './actions';
import { registerDevice } from './device';
import { startLive } from './live';
import { startNetwork } from './network';
import { startPush } from '../push/register';
import { startStatus } from './status';
import { startWidget } from './widget';
import { startDiagnostics } from './diagnostics';
import { createStores, patchStore, type Stores } from './model';
import { startReminders } from './reminders';
import { useStore } from './store';
import { startWorker } from './worker';

export interface Session { user: SessionUser; deviceId: string; stores: Stores; actions: Actions; eink: boolean; db: Db }

const SessionCtx = createContext<Session | null>(null);
const AuthCtx = createContext<{ user: SessionUser | null | undefined }>({ user: undefined });

const detectEink = (): boolean => eink.isEink(); // Boox/Bigme etc. on Android; ?eink=1 on web

/** Auth gate + per-user session wiring (live data, device registration, AI worker, reminders). */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null | undefined>(undefined);
  const [session, setSession] = useState<Session | null>(null);
  useEffect(() => auth.onUser(setUser), []);

  useEffect(() => {
    if (!user) { setSession(null); return; }
    let stopped = false;
    const stops: Array<() => void> = [];
    const db = createDb();
    const stores = createStores();
    const transport = createTransport();
    const eink = detectEink();
    void (async () => {
      const id = await deviceIdPort.get();
      const onDeviceAi = await transport.onDeviceAvailable().catch(() => false);
      if (stopped) return;
      patchStore(stores.status, { onDevice: onDeviceAi });
      stops.push(startDiagnostics(db, user.uid));
      stops.push(startNetwork(stores));
      stops.push(startLive(db, user.uid, stores));
      stops.push(registerDevice(db, user.uid, { id, onDeviceAi, eink }));
      stops.push(startWorker(db, user.uid, id, stores, transport));
      stops.push(startReminders(db, user.uid, stores));
      stops.push(startPush(db, user.uid, id, stores));
      stops.push(startStatus(stores));
      stops.push(startWidget(stores));
      setSession({ user, deviceId: id, stores, actions: createActions(db, user.uid, id, stores), eink, db });
    })();
    return () => { stopped = true; stops.forEach((s) => s()); };
  }, [user?.uid]);

  const authValue = useMemo(() => ({ user }), [user]);
  return (
    <AuthCtx.Provider value={authValue}>
      <SessionCtx.Provider value={session}>{children}</SessionCtx.Provider>
    </AuthCtx.Provider>
  );
}

export const useAuthState = () => useContext(AuthCtx).user;
export function useSession(): Session {
  const s = useContext(SessionCtx);
  if (!s) throw new Error('useSession outside a signed-in session');
  return s;
}
export const useMaybeSession = () => useContext(SessionCtx);
export const useData = () => useStore(useSession().stores.data);
export const usePages = () => useStore(useSession().stores.pages);
export const useStatus = () => useStore(useSession().stores.status);
