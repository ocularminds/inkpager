import type { Entry } from '@inkpager/core';

/** Web: no OS scheduling (the in-app timer in state/reminders.ts covers an open tab). Native: os.native.ts. */
export async function syncOsReminders(_entries: Entry[]): Promise<void> {}
