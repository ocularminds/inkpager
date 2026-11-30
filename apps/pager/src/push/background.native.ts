import { getMessaging, setBackgroundMessageHandler } from '@react-native-firebase/messaging';
import { runHeadlessWork } from '../state/headless';
import { handlePush } from './handler';

/**
 * Registered before React mounts (index.ts entry). On Android this runs as headless JS when the app is in the
 * background or killed: pages buzz via channels, ACKs dismiss, and `work` runs the on-device-first AI worker
 * for a short window (fleet on-device first, ADR 0003).
 */
setBackgroundMessageHandler(getMessaging(), (msg) => handlePush(msg.data, () => runHeadlessWork(20_000)));
