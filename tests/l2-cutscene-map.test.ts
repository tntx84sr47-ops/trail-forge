import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { CUTSCENE_FOR_SCENE, CUTSCENE_IDS } from '../client/src/wire-model.ts';

interface Scene { id: string; lines: { ru: string; en: string }[]; note?: string }
const scenes: Scene[] = readdirSync('data/story')
  .filter((f) => /^act.*-dialog\.json$/.test(f))
  .flatMap((f) => (JSON.parse(readFileSync(`data/story/${f}`, 'utf8')) as { scenes: Scene[] }).scenes);

describe('L2 cutscene <-> story scene mapping', () => {
  it('every mapped scene exists and its cutscene file exists', () => {
    for (const [sid, cid] of Object.entries(CUTSCENE_FOR_SCENE)) {
      expect(scenes.some((s) => s.id === sid), `scene ${sid}`).toBe(true);
      expect(existsSync(`client/public/assets/g6/cutscenes/${cid}.json`), `cutscene ${cid}`).toBe(true);
    }
  });
  it('a scene whose note names a cutscene is mapped to exactly that cutscene (and no scene is mapped against its note)', () => {
    for (const s of scenes) {
      const m = /[Cc]utscene:? (\w+)/.exec(s.note ?? '');
      if (m && (CUTSCENE_IDS as readonly string[]).includes(m[1]!)) expect(CUTSCENE_FOR_SCENE[s.id], `scene ${s.id}`).toBe(m[1]);
      const mapped = CUTSCENE_FOR_SCENE[s.id];
      if (mapped && m) expect(m[1], `scene ${s.id}`).toBe(mapped);
    }
  });
  it('the two cutscenes that were declared in the story notes but never started now start from their own scene', () => {
    expect(CUTSCENE_FOR_SCENE['ch3_lantern_lit']).toBe('lake_lantern');
    expect(CUTSCENE_FOR_SCENE['epi_soot']).toBe('soot_gives_cargo');
    expect(CUTSCENE_FOR_SCENE['ch14_soot']).toBeUndefined(); // boss intro stays a subtitle
  });
});
