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

describe('RU / EN text gate', () => {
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

  it('EN side: no Cyrillic in en.json or data "en" strings; every data ru/en pair is complete', () => {
    const cyr = /[А-Яа-яЁё]/;
    const en = JSON.parse(readFileSync('client/src/i18n/en.json', 'utf8')) as Record<string, string>;
    expect(Object.entries(en).filter(([, v]) => typeof v === 'string' && cyr.test(v))).toEqual([]);
    const bad: string[] = [];
    const walk = (o: unknown, path: string) => {
      if (Array.isArray(o)) o.forEach((v, i) => walk(v, `${path}[${i}]`));
      else if (o && typeof o === 'object') {
        const r = o as Record<string, unknown>;
        if ('en' in r !== 'ru' in r) bad.push(`${path}: only ${'en' in r ? 'en' : 'ru'}`);
        if (typeof r.ru === 'string' && !r.ru.trim()) bad.push(`${path}: empty ru`);
        if (typeof r.en === 'string' && cyr.test(r.en)) bad.push(`${path}.en: ${r.en.slice(0, 80)}`);
        for (const [k, v] of Object.entries(r)) walk(v, `${path}.${k}`);
      }
    };
    for (const f of files('data')) walk(JSON.parse(readFileSync(f, 'utf8')), f);
    expect(bad).toEqual([]);
  });
});
