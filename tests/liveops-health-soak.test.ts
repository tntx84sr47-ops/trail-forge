/* ==== LIVEOPS ==== S-2ba4ab4: the deploy health soak fails only when pumpGapMs is over the line on every read,
   never on an idle pump, and really drives a hub's pump through one open WebSocket. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
// @ts-expect-error plain .mjs script, no types
import { judge, wsUrl, MAX_GAP_MS } from '../scripts/health-soak.mjs';

describe('S-2ba4ab4: deploy health soak', () => {
  it('slow only when every read is over the line; 0 = idle, never slow', () => {
    expect(judge([50.2, 49.8])).toBe('ok');
    expect(judge([180, 140])).toBe('slow');
    expect(judge([180, 60])).toBe('ok'); // one late read is a hiccup, not a red deploy
    expect(judge([MAX_GAP_MS, MAX_GAP_MS])).toBe('ok'); // exactly at the line passes
    expect(judge([0, 0])).toBe('idle');
    expect(judge([])).toBe('idle');
    expect(judge([undefined, null])).toBe('idle');
    expect(judge([130, 130], 150)).toBe('ok');
  });

  it('builds the game socket address from the server address', () => {
    expect(wsUrl('https://tf.example.workers.dev')).toBe('wss://tf.example.workers.dev/tf-ws');
    expect(wsUrl('http://127.0.0.1:8791/health?x=1')).toBe('ws://127.0.0.1:8791/tf-ws');
  });

  it('S-cf268a5: Nightly live also runs on the real worker code (wrangler dev, local) with d1-live and the soak', () => {
    const y = readFileSync('.github/workflows/nightly-live.yml', 'utf8');
    expect(y).toContain('npx wrangler dev --config server/cf/wrangler.toml --port 8792');
    expect(y).toContain('TF_SERVER: ws://127.0.0.1:8792/tf-ws');
    expect(y).toContain('scripts/health-soak.mjs http://127.0.0.1:8792');
    expect(y).not.toMatch(/wrangler (deploy|publish)/); // never ships anything from the nightly job
    expect(y).toContain('npm run -s qa:smoke -- http://127.0.0.1:8791'); // S-6db7044: the Node inbox
    expect(y).toContain('npm run -s qa:smoke -- http://127.0.0.1:8792'); // and the Durable Object inbox
    expect(y).toMatch(/node-version: 22\b/); // wrangler needs Node >= 22.12 (the first run on 20 could not start it)
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { devDependencies?: Record<string, string> };
    expect(pkg.devDependencies?.wrangler).toBeTruthy(); // installed by npm ci, no global install
  });

  it('runs in the server deploy after the commit check and in the nightly live job', () => {
    const deploy = readFileSync('.github/workflows/deploy-server.yml', 'utf8');
    expect(deploy.indexOf('scripts/health-soak.mjs')).toBeGreaterThan(deploy.indexOf('did not report commit'));
    expect(readFileSync('.github/workflows/nightly-live.yml', 'utf8')).toContain('scripts/health-soak.mjs http://127.0.0.1:8791');
    // a Node without a built-in WebSocket (the nightly ran Node 20 at first): the script falls back to the server's `ws` package
    expect(readFileSync('scripts/health-soak.mjs', 'utf8')).toContain("globalThis.WebSocket ?? (await import('ws')).default");
  });
});
