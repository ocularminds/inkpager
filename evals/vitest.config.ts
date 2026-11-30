import { defineConfig } from 'vitest/config';
// Not part of `pnpm test`: real model calls (cost + quota). Run with `pnpm --filter @inkpager/evals run`.
export default defineConfig({ test: { include: ['run.test.ts'], testTimeout: 900_000, fileParallelism: false } });
