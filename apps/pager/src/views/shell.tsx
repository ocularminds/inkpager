import type { ReactNode } from 'react';
import { useWindowDimensions } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { visiblePages } from '@inkpager/core';
import { FlashRefresh, Screen, StatusLine, Ticker } from '@inkpager/ink';
import { useData, usePages, useSession, useStatus } from '../state/session';

/** Pager chrome for every screen: status line (sync + where AI runs), body, live ticker. */
export function Shell({ children, wide }: { children: ReactNode; wide?: boolean }) {
  const { actions, eink } = useSession();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const desktop = wide || (!eink && width > 900); // desktop pager: wider column, same 1-bit rules
  return (
    <>
    <Screen wide={desktop} status={<Status />} ticker={
      <TickerSlot onAck={actions.ack} onSnooze={(id) => actions.snooze(id, 15)} onWhy={(id) => router.push({ pathname: '/page/[id]', params: { id } })} />
    }>
      {children}
    </Screen>
    <EinkRefresh enabled={eink} />
    </>
  );
}

/** Full e-ink refresh on screen changes and when a new P5 page reaches the ticker. */
function EinkRefresh({ enabled }: { enabled: boolean }) {
  const path = usePathname();
  const pages = usePages();
  const p5 = visiblePages(pages, Date.now()).find((p) => p.priority === 5)?.id ?? '';
  return <FlashRefresh enabled={enabled} trigger={`${path}|${p5}`} />;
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
