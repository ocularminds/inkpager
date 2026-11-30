import type { Page } from '@inkpager/core';

/** Web/iOS: no ongoing status notification (iOS could use a Live Activity later). Android: ongoing.native.ts. */
export async function showStatus(_pages: Page[]): Promise<void> {}
export async function clearStatus(): Promise<void> {}
