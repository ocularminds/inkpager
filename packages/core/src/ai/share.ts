import type { AiSource } from '../model/ai.js';
import type { Page } from '../model/page.js';

/** How many triage decisions ran on-device, in the cloud or deterministically (the dogfood "on-device share"). */
export interface InferenceShare { total: number; on_device: number; cloud: number; deterministic: number }

/** Where a page's triage ran. Fallback, rule and schedule pages are deterministic; AI pages with no recorded mode count as cloud. */
export function triageSource(page: Pick<Page, 'triage'>): AiSource {
  if (page.triage.by !== 'ai') return 'deterministic';
  return page.triage.mode ?? 'cloud';
}

export function inferenceShare(pages: ReadonlyArray<Pick<Page, 'triage'>>): InferenceShare {
  const share: InferenceShare = { total: pages.length, on_device: 0, cloud: 0, deterministic: 0 };
  for (const p of pages) share[triageSource(p)] += 1;
  return share;
}

const pct = (n: number, total: number) => `${Math.round((n / total) * 100)}%`;

/** One pager line (≤ 40 chars), e.g. "ON-DEVICE 62% · CLOUD 30% · DET 8%". */
export function formatShare(share: InferenceShare): string {
  if (share.total === 0) return 'NO TRIAGE YET';
  return `ON-DEVICE ${pct(share.on_device, share.total)} · CLOUD ${pct(share.cloud, share.total)} · DET ${pct(share.deterministic, share.total)}`;
}
