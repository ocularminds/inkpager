/** Pure scoring for eval runs (kept separate from the runner so it is easy to read and reuse). */
export interface TriageRow { id: string; ok: boolean; source?: string; expected: number; got?: number; headlineLen?: number; error?: string }
export interface CaptureRow { id: string; ok: boolean; source?: string; kindOk?: boolean; timeOk?: boolean | null; error?: string }

const pct = (n: number, d: number) => (d ? Math.round((n / d) * 1000) / 10 : 0);

export function scoreTriage(rows: TriageRow[]) {
  const ok = rows.filter((r) => r.ok);
  return {
    n: rows.length,
    schemaValid: pct(ok.length, rows.length),
    headlineFits: pct(ok.filter((r) => (r.headlineLen ?? 99) <= 40).length, ok.length),
    exact: pct(ok.filter((r) => r.got === r.expected).length, ok.length),
    withinOne: pct(ok.filter((r) => Math.abs((r.got ?? 0) - r.expected) <= 1).length, ok.length),
    sources: countBy(ok.map((r) => r.source ?? '?')),
  };
}

export function scoreCapture(rows: CaptureRow[]) {
  const ok = rows.filter((r) => r.ok);
  const timed = ok.filter((r) => r.timeOk !== null);
  return {
    n: rows.length,
    schemaValid: pct(ok.length, rows.length),
    kind: pct(ok.filter((r) => r.kindOk).length, ok.length),
    time: pct(timed.filter((r) => r.timeOk).length, timed.length),
    sources: countBy(ok.map((r) => r.source ?? '?')),
  };
}

function countBy(xs: string[]): Record<string, number> {
  return xs.reduce<Record<string, number>>((m, x) => ({ ...m, [x]: (m[x] ?? 0) + 1 }), {});
}
