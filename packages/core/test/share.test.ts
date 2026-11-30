import { expect, it } from 'vitest';
import { formatShare, inferenceShare, triageSource, type Page } from '../src/index.js';

const t = (triage: Page['triage']) => ({ triage });

it('classifies where triage ran', () => {
  expect(triageSource(t({ by: 'ai', mode: 'on_device' }))).toBe('on_device');
  expect(triageSource(t({ by: 'ai', mode: 'cloud' }))).toBe('cloud');
  expect(triageSource(t({ by: 'ai' }))).toBe('cloud');
  expect(triageSource(t({ by: 'fallback' }))).toBe('deterministic');
  expect(triageSource(t({ by: 'rule', mode: 'cloud' }))).toBe('deterministic');
  expect(triageSource(t({ by: 'schedule' }))).toBe('deterministic');
});

it('tallies the on-device share and fits one pager line', () => {
  const pages = [
    ...Array.from({ length: 5 }, () => t({ by: 'ai', mode: 'on_device' })),
    ...Array.from({ length: 2 }, () => t({ by: 'ai', mode: 'cloud' })),
    t({ by: 'fallback' }),
  ];
  const share = inferenceShare(pages);
  expect(share).toEqual({ total: 8, on_device: 5, cloud: 2, deterministic: 1 });
  const line = formatShare(share);
  expect(line).toBe('ON-DEVICE 63% · CLOUD 25% · DET 13%');
  expect(formatShare({ total: 3, on_device: 3, cloud: 0, deterministic: 0 }).length).toBeLessThanOrEqual(40);
  expect(formatShare(inferenceShare([]))).toBe('NO TRIAGE YET');
});
