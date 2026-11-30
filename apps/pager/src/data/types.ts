/** Server operations (Cloud Functions callables) used by the app, platform-neutral. */
export interface Calls {
  /** Returns the feed token once; only its hash is stored server-side. */
  createFeedToken(label: string): Promise<{ feedId: string; token: string }>;
  revokeFeed(feedId: string): Promise<void>;
  /** Secret iCal URLs are write-only for the app. */
  setCalendarFeeds(urls: string[]): Promise<{ count: number }>;
}
