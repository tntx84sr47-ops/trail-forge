/**
 * PERF-AUTO-1 — a finished WD bench run as a QA-inbox submission, so the owner taps once (or opens a `&send=1` link and
 * walks away) and gets a short code (QA-XXXX-XXXX) instead of copy-pasting a wall of text. Pure: builds and validates the
 * body with the inbox's own checkQaSubmit; the client sends it (client/src/render/bench-send.ts).
 */
import { QA_LIMITS, QA_VERSION, checkQaSubmit, type QaSubmit } from './qa-inbox.ts';

export interface BenchSubmitCtx {
  device: string;
  sha: string;
  ver: string;
  lang: 'ru' | 'en';
  screen: string;
  /** Table rows (WD-1) and matched rows (WD v1 contract), as the Copy button gives them. */
  rows: string[];
  matched: string[];
  matchedHeader: string;
  /** The full JSON report; cut so the whole text fits the inbox limit. */
  json: string;
  /** Link the run was started from (shows the tier / spots / dyn flags). */
  url: string;
}

/** The report text: rows first (what people read), then the contract rows, then as much JSON as still fits. */
export function benchText(c: BenchSubmitCtx): string {
  const head = `WD BENCH · build ${c.sha} · ${c.screen}\n${c.url}\n\n${c.rows.join('\n')}\n\n${c.matchedHeader}\n${c.matched.join('\n')}\n\n`;
  const room = Math.max(0, QA_LIMITS.textMax - head.length - 20);
  return head + (c.json.length <= room ? c.json : `${c.json.slice(0, room)} …[cut]`);
}

/** The body for POST /qa/submit, or the reason the inbox would refuse it. */
export function benchSubmit(c: BenchSubmitCtx): { ok: true; body: QaSubmit } | { ok: false; err: string } {
  const body: QaSubmit = {
    v: QA_VERSION,
    device: c.device,
    sha: c.sha,
    ver: c.ver,
    lang: c.lang,
    cats: ['gfx'],
    note: 'WD bench run (automatic)',
    text: benchText(c),
    tf: '',
    screen: c.screen,
  };
  const chk = checkQaSubmit(body);
  return 'err' in chk ? { ok: false, err: String(chk.err) } : { ok: true, body };
}
