/**
 * PERF-AUTO-1 — «Send to the studio» for a finished WD bench run. Open the bench link with `&send=1` and put the phone
 * down: when the run ends the report goes to the QA inbox by itself and the screen shows the code (QA-XXXX-XXXX). Without
 * the flag a «Send» button does the same on one tap. Nothing but the bench report (device numbers, no names) is sent.
 * Reuses the QA inbox (client/src/ui/qa-send.ts, server /qa/submit); agents read it with `npm run qa:pull -- <code>`.
 */
import { benchSubmit } from '@shared/bench-submit.ts';
import { getLocale } from '../i18n';
import { qaDeviceKey, sendQaReport } from '../ui/qa-send.ts';

declare const __TF_BUILD_SHA__: string;

export const benchAutoSend = (): boolean => /[?&]send=1\b/.test(location.search);

export async function sendBench(r: { rows?: string[]; matched?: string[] }, matchedHeader: string, json: string): Promise<string> {
  const built = benchSubmit({
    device: qaDeviceKey(),
    sha: typeof __TF_BUILD_SHA__ === 'string' ? __TF_BUILD_SHA__ : 'dev',
    ver: 'bench',
    lang: getLocale() === 'ru' ? 'ru' : 'en',
    screen: `${window.innerWidth}x${window.innerHeight}@${(window.devicePixelRatio || 1).toFixed(1)}`,
    rows: r.rows ?? [],
    matched: r.matched ?? [],
    matchedHeader,
    json,
    url: location.href.slice(0, 300),
  });
  if ('err' in built) return `not sent (${built.err})`;
  const res = await sendQaReport((built as { body: Parameters<typeof sendQaReport>[0] }).body);
  if ('code' in res) return `Sent ✓ ${res.code}`;
  return res.queued ? 'No network: saved, will go out on the next start' : `not sent (${res.err})`;
}
