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

  it('runs in the server deploy after the commit check and in the nightly live job', () => {
    const deploy = readFileSync('.github/workflows/deploy-server.yml', 'utf8');
    expect(deploy.indexOf('scripts/health-soak.mjs')).toBeGreaterThan(deploy.indexOf('did not report commit'));
    expect(readFileSync('.github/workflows/nightly-live.yml', 'utf8')).toContain('scripts/health-soak.mjs http://127.0.0.1:8791');
    // the nightly job runs Node 20 (no built-in WebSocket): the script falls back to the server's `ws` package
    expect(readFileSync('scripts/health-soak.mjs', 'utf8')).toContain("globalThis.WebSocket ?? (await import('ws')).default");
  });
});
