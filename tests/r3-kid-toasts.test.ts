import { describe, it, expect } from 'vitest';
import en from '../client/src/i18n/en.json';
import ru from '../client/src/i18n/ru.json';

const tables = { en, ru } as Record<string, Record<string, string>>;
const placeholders = (s: string) => (s.match(/\{[a-z]+\}/g) ?? []).sort().join(',');

describe('R3.5 child-mode toast texts', () => {
  const toastKeys = Object.keys(en).filter((k) => k.startsWith('toast.') && !k.endsWith('.kid'));

  it('every toast has a simplified .kid text in RU and EN', () => {
    expect(toastKeys.length).toBeGreaterThan(100);
    for (const loc of ['en', 'ru']) {
      const missing = toastKeys.filter((k) => !tables[loc]![`${k}.kid`]);
      expect(missing, `${loc} missing kid texts`).toEqual([]);
    }
  });

  it('kid texts keep the same placeholders and stay short', () => {
    for (const loc of ['en', 'ru']) {
      for (const k of toastKeys) {
        const kid = tables[loc]![`${k}.kid`]!;
        const plain = tables[loc]![k]!;
        const need = placeholders(kid);
        // a kid text may drop placeholders (e.g. numbers) but never invent new ones
        for (const ph of need.split(',').filter(Boolean)) expect(plain, `${loc} ${k}`).toContain(ph);
        expect(kid.length, `${loc} ${k} too long`).toBeLessThanOrEqual(48);
      }
    }
  });

  it('no Cyrillic in English kid texts', () => {
    for (const k of toastKeys) expect(en[`${k}.kid` as keyof typeof en], k).not.toMatch(/[А-Яа-яЁё]/);
  });

  it('RU and EN define the same set of keys', () => {
    expect(Object.keys(ru).sort()).toEqual(Object.keys(en).sort());
  });
});
