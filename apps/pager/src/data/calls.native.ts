import { getApp } from '@react-native-firebase/app';
import { getFunctions, httpsCallable } from '@react-native-firebase/functions';
import type { Calls } from './types';

const call = async <I, O>(name: string, data: I): Promise<O> =>
  (await httpsCallable<I, O>(getFunctions(getApp(), 'us-central1'), name)(data)).data;

/** iOS/Android: React Native Firebase callables (same Functions as web). */
export const calls: Calls = {
  createFeedToken: (label) => call('createFeedToken', { kind: 'gmail_script', label }),
  revokeFeed: (feedId) => call('revokeFeed', { feedId }),
  setCalendarFeeds: (urls) => call('setCalendarFeeds', { urls }),
  exportMyData: () => call('exportMyData', {}),
  deleteMyAccount: () => call('deleteMyAccount', { confirm: 'DELETE' }),
};
