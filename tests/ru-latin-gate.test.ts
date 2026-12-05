import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * RU gate (data side of tests/e2e/world-ru-sweep): Russian text must not contain English words. Checks every "ru"
 * string in data/**\/*.json and every value of client/src/i18n/ru.json (placeholders {x} and @canon refs skipped).
 * Allowed: short tech tokens, and keys whose text names keyboard keys (desktop hint).
 */
const ALLOWED = /^(PIN|HP|OK|FPS|PvP|III|II|IV)$/;
const KEY_HINTS = new Set(['hint.desktop']);
const latin = (s: string) => (s.replace(/\{[^}]*\}/g, '').match(/\b[A-Za-z]{3,}\b/g) ?? []).filter((w) => !ALLOWED.test(w));

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : p.endsWith('.json') ? [p] : [];
  });
}

describe('RU text has no English words', () => {
  it('client/src/i18n/ru.json values', () => {
    const ru = JSON.parse(readFileSync('client/src/i18n/ru.json', 'utf8')) as Record<string, string>;
    const bad = Object.entries(ru).filter(([k, v]) => typeof v === 'string' && !v.startsWith('@canon') && !KEY_HINTS.has(k) && latin(v).length);
    expect(bad).toEqual([]);
  });

  it('every "ru" string in data/**/*.json', () => {
    const bad: string[] = [];
    const walk = (o: unknown, path: string) => {
      if (Array.isArray(o)) o.forEach((v, i) => walk(v, `${path}[${i}]`));
      else if (o && typeof o === 'object')
        for (const [k, v] of Object.entries(o)) {
          if (k === 'ru' && typeof v === 'string' && latin(v).length) bad.push(`${path}.ru: ${v.slice(0, 80)}`);
          else walk(v, `${path}.${k}`);
        }
    };
    let n = 0;
    for (const f of files('data')) {
      walk(JSON.parse(readFileSync(f, 'utf8')), f);
      n++;
    }
    expect(n).toBeGreaterThan(5);
    expect(bad).toEqual([]);
  });
});
