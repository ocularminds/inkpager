import { Platform } from 'react-native';
import { getOne, merge, type Db } from '@inkpager/core/store';
import { mirror } from '@inkpager/mirror';

export interface DeviceInfo { id: string; onDeviceAi: boolean; eink: boolean }

/**
 * Register this device in users/{uid}/devices (one write; defaults like buzzAt only on first
 * registration so user choices survive) and heartbeat every 5 minutes. Returns a stop function.
 */
export function registerDevice(db: Db, uid: string, d: DeviceInfo): () => void {
  const platform = Platform.OS === 'web' ? 'web' : Platform.OS === 'ios' ? 'ios' : 'android';
  const base = () => ({
    label: d.eink ? 'E-ink pager' : platform === 'web' ? 'Chrome' : platform === 'ios' ? 'iPhone' : 'Android',
    roles: [...(d.eink ? ['pocket'] : platform === 'web' ? ['ticker', 'capture'] : ['pocket', 'capture']), ...(mirror.getConfig().enabled ? ['mirror'] : [])],
    platform, aiWorker: true,
    capabilities: { onDeviceAi: d.onDeviceAi, eink: d.eink, background: platform !== 'web' },
    lastSeen: Date.now(), updatedAt: Date.now(), rev: 0,
  });
  void getOne(db, uid, 'devices', d.id)
    .catch(() => null)
    .then((existing) => merge(db, uid, 'devices', d.id, {
      ...base(), ...(existing ? {} : { createdAt: Date.now(), buzzAt: platform === 'web' ? 5 : 4 }),
    }))
    .catch((e) => console.warn('[inkpager] device registration', e));
  const t = setInterval(() => void merge(db, uid, 'devices', d.id, base()).catch(() => {}), 5 * 60_000);
  return () => clearInterval(t);
}
