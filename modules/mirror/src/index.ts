import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

export interface SeenApp { pkg: string; label: string }
export interface MirrorConfig { enabled: boolean; allowlist: string[]; seen: SeenApp[] }

interface Native {
  hasAccess(): boolean;
  openAccessSettings(): void;
  configure(enabled: boolean, allowlist: string[], deviceId: string): void;
  getConfig(): MirrorConfig;
}

const native = Platform.OS === 'android' ? requireOptionalNativeModule<Native>('InkMirror') : null;

/** Android-only notification mirror. iOS has no API to read other apps' notifications (OS limit). */
export const mirror = {
  supported: native !== null,
  hasAccess: () => native?.hasAccess() ?? false,
  openAccessSettings: () => native?.openAccessSettings(),
  configure: (enabled: boolean, allowlist: string[], deviceId: string) => native?.configure(enabled, allowlist, deviceId),
  getConfig: (): MirrorConfig => native?.getConfig() ?? { enabled: false, allowlist: [], seen: [] },
};
