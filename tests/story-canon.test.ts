import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import act1 from '../data/story/act1-dialog.json';
import journal from '../data/story/journal.json';
import en from '../client/src/i18n/en.json';
import ru from '../client/src/i18n/ru.json';
import { canonText, canonWho, canonSpeakerName, isCanonRef } from '../client/src/i18n/canon.ts';
import { CANON_SCENES, CANON_PAGES } from '../shared/story.ts';

const scenes = new Map((act1.scenes as { id: string; lines: unknown[] }[]).map((s) => [s.id, s]));

describe('O1 reads the story canon, it does not copy it', () => {
  it('every canon scene the story uses exists and is long enough', () => {
    for (const [id, n] of Object.entries(CANON_SCENES)) {
      expect(scenes.has(id), id).toBe(true);
      expect(scenes.get(id)!.lines.length, id).toBeGreaterThanOrEqual(n);
    }
    for (const id of CANON_PAGES) expect(journal.pages.some((p) => p.id === id), id).toBe(true);
  });

  it('every @canon reference in story.ts resolves in RU and EN with a known speaker', () => {
    const src = fs.readFileSync(new URL('../shared/story.ts', import.meta.url), 'utf8');
    const used = [...src.matchAll(/ln\('([a-z0-9_]+)', (\d+), (\d+)\)/g)];
    expect(used.length).toBeGreaterThan(15);
    for (const [, scene, from, to] of used) {
      expect(CANON_SCENES[scene!], scene).toBeDefined();
      for (let i = Number(from); i < Number(to); i++) {
        const ref = `@canon:line:${scene}:${i}`;
        expect(canonText(ref, 'ru'), ref).toBeTruthy();
        expect(canonText(ref, 'en'), ref).toBeTruthy();
        expect(canonSpeakerName(canonWho(ref)!, 'en'), ref).toBeTruthy();
        expect(Number(to), `${scene} uses more lines than CANON_SCENES says`).toBeLessThanOrEqual(CANON_SCENES[scene!]!);
      }
    }
    for (const m of src.matchAll(/'(@canon:[^']+)'/g)) expect(canonText(m[1]!, 'en'), m[1]).toBeTruthy();
    for (const m of src.matchAll(/cn\('([a-z0-9_]+)', '([a-z]+)'/g)) {
      expect(canonText(`@canon:choice:${m[1]}:${m[2]}`, 'ru'), m[0]).toBeTruthy();
    }
  });

  it('table values that point at the canon resolve; Iva pages 1 and 4 are the canon texts', () => {
    for (const t of [en, ru] as Record<string, string>[]) {
      for (const [k, v] of Object.entries(t)) if (isCanonRef(v)) expect(canonText(v, 'en'), k).toBeTruthy();
    }
    expect((en as Record<string, string>)['journal.story_iva_page']).toBe('@canon:page:iva_01');
    expect((en as Record<string, string>)['journal.story_lantern_deep']).toBe('@canon:page:iva_04');
    const p1 = journal.pages[0]!;
    expect(canonText('@canon:page:iva_01', 'ru')).toContain(p1.ru.text);
    expect(canonText('@canon:page:iva_01', 'en')).toContain(p1.en.title);
    expect(canonText('@canon:page:iva_04', 'ru')).toContain(journal.pages[3]!.ru.text);
  });

  it('speaker names are the canon ones: Dad, Marta, Timothy the fisher, the ferryman', () => {
    expect(canonSpeakerName('hero', 'en')).toBe('Dad');
    expect(canonSpeakerName('hero', 'ru')).toBe('Папа');
    expect(canonSpeakerName('fisher', 'ru')).toBe('Рыбак Тимофей');
    expect(canonSpeakerName('ferryman', 'en')).toBe('The ferryman');
    expect(canonSpeakerName('iva_page', 'en')).toBe("Iva's page");
  });
});
