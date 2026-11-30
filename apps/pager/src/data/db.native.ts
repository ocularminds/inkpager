import { getFirestore } from '@react-native-firebase/firestore';
import type { Db } from '@inkpager/core/store';
import { nativeKit } from './kit';

/** iOS/Android: native Firebase SDKs configured from config/ (GoogleService-Info.plist, google-services.json). */
export function createDb(): Db {
  return { kit: nativeKit, fs: getFirestore() };
}
