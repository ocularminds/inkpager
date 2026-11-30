import { connectFunctionsEmulator, getFunctions, httpsCallable, type Functions } from 'firebase/functions';
import { usingEmulators, web } from './web';
import type { Calls } from './types';

let fns: Functions | null = null;
function functions(): Functions {
  if (!fns) {
    fns = getFunctions(web().app, 'us-central1');
    if (usingEmulators) connectFunctionsEmulator(fns, '127.0.0.1', 5001);
  }
  return fns;
}
const call = async <I, O>(name: string, data: I): Promise<O> => (await httpsCallable<I, O>(functions(), name)(data)).data;

/** Web: Firebase JS SDK callables. Native: calls.native.ts. */
export const calls: Calls = {
  createFeedToken: (label) => call('createFeedToken', { kind: 'gmail_script', label }),
  revokeFeed: (feedId) => call('revokeFeed', { feedId }),
  setCalendarFeeds: (urls) => call('setCalendarFeeds', { urls }),
  exportMyData: () => call('exportMyData', {}),
  deleteMyAccount: () => call('deleteMyAccount', { confirm: 'DELETE' }),
};
