import type { ReactNode } from 'react';
import { useRouter } from 'expo-router';
import { Screen, StatusLine, Ticker } from '@inkpager/ink';
import { useData, usePages, useSession, useStatus } from '../state/session';

/** Pager chrome for every screen: status line (sync + where AI runs), body, live ticker. */
export function Shell({ children, wide }: { children: ReactNode; wide?: boolean }) {
  const { actions } = useSession();
  const router = useRouter();
  return (
    <Screen wide={wide} status={<Status />} ticker={
      <TickerSlot onAck={actions.ack} onSnooze={(id) => actions.snooze(id, 15)} onWhy={(id) => router.push({ pathname: '/page/[id]', params: { id } })} />
    }>
      {children}
    </Screen>
  );
}

function Status() {
  const { settings, pendingWrites } = useData();
  const st = useStatus();
  const sync = !st.online ? 'OFFLINE' : pendingWrites ? 'SYNC' : '';
  const ai = st.ai || (st.onDevice === null ? '' : st.onDevice ? 'LOCAL' : 'CLOUD');
  return <StatusLine tz={settings.tz} sync={sync} ai={ai} />;
}

/** Separate subscription: only this subtree re-renders when pages change. */
function TickerSlot(p: { onAck(id: string): void; onSnooze(id: string): void; onWhy(id: string): void }) {
  const pages = usePages();
  return <Ticker pages={pages} {...p} />;
}
