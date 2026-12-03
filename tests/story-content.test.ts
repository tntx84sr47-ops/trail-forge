import { describe, it, expect } from 'vitest';
import journal from '../data/story/journal.json';
import act1 from '../data/story/act1-dialog.json';
import tips from '../data/story/tips.json';

const bothLangs = (o: { ru: string; en: string }) => {
  expect(o.ru.trim().length).toBeGreaterThan(0);
  expect(o.en.trim().length).toBeGreaterThan(0);
  expect(o.en).not.toMatch(/[А-Яа-яЁё]/);
};

describe('story content', () => {
  it('journal: 21 pages of Iva, numbered 1..21, ru+en', () => {
    expect(journal.pages).toHaveLength(21);
    journal.pages.forEach((p, i) => {
      expect(p.n).toBe(i + 1);
      expect(p.id).toBe(`iva_${String(i + 1).padStart(2, '0')}`);
      bothLangs({ ru: p.ru.title, en: p.en.title });
      bothLangs({ ru: p.ru.text, en: p.en.text });
      expect(p.ru.text.length).toBeLessThan(420);
    });
  });
  it('act I dialog: every speaker known, ru+en, unique scene ids, choices point to scenes', () => {
    const ids = new Set(act1.scenes.map(s => s.id));
    expect(ids.size).toBe(act1.scenes.length);
    for (const s of act1.scenes) {
      for (const l of s.lines) {
        expect(Object.keys(act1.speakers)).toContain(l.who);
        bothLangs(l);
        expect(l.ru.length).toBeLessThan(180);
      }
      for (const c of (s as { choices?: { next: string; ru: string; en: string }[] }).choices ?? []) {
        expect(ids.has(c.next)).toBe(true);
        bothLangs(c);
      }
    }
  });
  it('tips: 20 short tips', () => {
    expect(tips.tips).toHaveLength(20);
    for (const t of tips.tips) { bothLangs(t); expect(t.ru.length).toBeLessThan(110); }
  });
});
