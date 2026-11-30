import { randomUUID } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { DeviceIdPort } from './types';

const KEY = 'inkpager.deviceId';

/** iOS/Android: stable install id in the secure store (survives app updates). */
export const deviceId: DeviceIdPort = {
  async get() {
    let id = await SecureStore.getItemAsync(KEY);
    if (!id) {
      id = `${Platform.OS}-${randomUUID()}`;
      await SecureStore.setItemAsync(KEY, id);
    }
    return id;
  },
};
