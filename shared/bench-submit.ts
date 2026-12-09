/**
 * PERF-AUTO (LEAD, owner 2026-12-09): the bench report as a QA-inbox submission, so the iPhone sends it with ONE tap
 * ("Send to studio" on the bench result screen) instead of copy -> switch app -> paste into a chat.
 * Pure: no DOM, no storage. The client supplies the device key / language; consent is the tap itself (same rules as the QA
 * window, shared/qa-inbox.ts: no names, bounded size, per-device rate limit).
 * The text starts with the marker line `WD-1 BENCH` so a puller can pick bench reports out of the inbox; it holds the table
 * rows and the matched rows first and the raw JSON only if it still fits.
 */
import { QA_LIMITS, QA_VERSION, type QaSubmit } from './qa-inbox.ts';
import { MATCHED_HEADER } from './world/bench-contract.ts';

export const BENCH_MARK = 'WD-1 BENCH';

export type BenchLike = {
  done?: boolean;
  build?: string;
  renderer?: string;
  viewport?: string;
  dpr?: number;
  rows?: string[];
  matched?: string[];
  setup?: { screen?: string };
};

/** The plain text of the report, never longer than QA_LIMITS.textMax. */
export function benchText(report: BenchLike): string {
  const head = `${BENCH_MARK} ${report.done ? 'done' : 'PARTIAL'} · ${report.renderer ?? '?'} · ${report.viewport ?? '?'} @${report.dpr ?? '?'}x · build ${report.build ?? '?'}`;
  const core = `${head}\n\n${(report.rows ?? []).join('\n')}\n\n${MATCHED_HEADER}\n${(report.matched ?? []).join('\n')}`;
  const json = JSON.stringify(report);
  const full = `${core}\n\n${json}`;
  return (full.length <= QA_LIMITS.textMax ? full : core).slice(0, QA_LIMITS.textMax);
}

export function benchQaPayload(report: BenchLike, env: { device: string; lang: 'ru' | 'en'; sha?: string; ver?: string }): QaSubmit {
  return {
    v: QA_VERSION,
    device: env.device,
    sha: env.sha ?? report.build ?? 'unknown',
    ver: env.ver ?? '',
    lang: env.lang,
    cats: [],
    note: BENCH_MARK,
    text: benchText(report),
    tf: '',
    screen: report.setup?.screen ?? report.viewport ?? '',
  };
}
