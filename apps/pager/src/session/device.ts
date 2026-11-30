import type { DeviceIdPort } from './types';

const KEY = 'inkpager.deviceId';

/** Web: stable per-browser id in localStorage. Native: device.native.ts (secure store). */
export const deviceId: DeviceIdPort = {
  async get() {
    let id = globalThis.localStorage?.getItem(KEY) ?? null;
    if (!id) {
      id = `web-${crypto.randomUUID()}`;
      globalThis.localStorage?.setItem(KEY, id);
    }
    return id;
  },
};
