/* PERF-AUTO (LEAD, owner 2026-12-09): one command on the MacBook, no links to open and no report to copy.
 *
 *   npm run bench:mac                                  production build, Chrome (real GPU), 3 scenes x 60 s, dynamic resolution on
 *   npm run bench:mac -- --browser webkit              Playwright WebKit (same engine as Safari, not Safari itself)
 *   npm run bench:mac -- --url http://localhost:4851/ --secs 20     a local build (vite dev is NOT comparable: unbundled)
 *   options: --browser chrome|chromium|webkit  --secs N  --tier high|medium|low  --spots camp,village,forest  --headless  --strict
 *
 * Opens <url>?bench=1&secs=..&tier=..&spots=..&dyn=1, waits for window.__tfBench.done, saves the raw report to
 * docs/perf/runs/<date>-<browser>.json, prints the verdict (scripts/bench-eval.mjs) and the change against the previous run of
 * the same browser. Exit code 1 with --strict when a scene misses the targets (a CI / pre-merge gate). Plug the Mac in and close
 * other apps first (docs/perf/WD-1-HOWTO.md). Safari itself cannot be driven from here: use the iPhone "Send to studio" button. */
import { chromium, webkit } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { evaluate, formatVerdict, trend } from './bench-eval.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d; };
const flag = (n) => args.includes(`--${n}`);

const GAME = 'https://tntx84sr47-ops.github.io/trail-forge/game/';
const url = opt('url', GAME);
const browserName = opt('browser', 'chrome');
const secs = Math.max(5, Math.min(600, Number(opt('secs', '60')) || 60));
const tier = opt('tier', 'high');
const spots = opt('spots', 'camp,village,forest');
const outDir = path.resolve('docs/perf/runs');
fs.mkdirSync(outDir, { recursive: true });

const launchOpts = { headless: flag('headless') };
const browser = browserName === 'webkit' ? await webkit.launch(launchOpts)
  : browserName === 'chromium' ? await chromium.launch({ ...launchOpts, args: ['--ignore-gpu-blocklist'] })
  : await chromium.launch({ ...launchOpts, channel: 'chrome', args: ['--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1470, height: 835 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const target = `${url}${url.includes('?') ? '&' : '?'}bench=1&secs=${secs}&tier=${tier}&spots=${spots}&dyn=1`;
console.log(`bench: ${browserName} -> ${target}`);
await page.goto(target, { waitUntil: 'domcontentloaded' });
const budgetMs = (secs * spots.split(',').length * tier.split(',').length + 180) * 1000;
await page.waitForFunction(() => window.__tfBench?.done === true, null, { timeout: budgetMs, polling: 2000 });
const report = await page.evaluate(() => window.__tfBench);
await browser.close();

const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const file = path.join(outDir, `${stamp}-${browserName}.json`);
const verdict = evaluate(report);
fs.writeFileSync(file, JSON.stringify({ host: os.hostname().replace(/\.local$/, ''), platform: `${os.platform()} ${os.arch()}`, browser: browserName, url: target, report, verdict }, null, 2));

const prevFile = fs.readdirSync(outDir).filter((f) => f.endsWith(`-${browserName}.json`) && f !== path.basename(file)).sort().pop();
const prev = prevFile ? JSON.parse(fs.readFileSync(path.join(outDir, prevFile), 'utf8')) : null;
console.log(formatVerdict(verdict, prev ? trend(prev.verdict?.rows, verdict.rows) : []));
console.log(`saved ${path.relative(process.cwd(), file)}${prev ? `  (compared with ${prevFile})` : ''}`);
if (flag('strict') && !verdict.ok) process.exit(1);
