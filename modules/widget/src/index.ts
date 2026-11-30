import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import type { WidgetSnapshot } from '@inkpager/core';

interface Native { update(json: string): void }
const native = Platform.OS === 'web' ? null : requireOptionalNativeModule<Native>('InkWidget');

/** Push the latest pager snapshot to the home-screen widget (no-op on web). */
export function updateWidget(snapshot: WidgetSnapshot): void {
  native?.update(JSON.stringify(snapshot));
}
