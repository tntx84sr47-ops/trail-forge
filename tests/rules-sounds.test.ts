/* L3 RULES AUDIT, rule 8 (CLAUDE.md, owner): "Existing sounds stay; any NEW sound must be realistic."
   (1) EXISTING STAY: every sound id in tests/fixtures/rules-sound-ids.json (the 107 ids of 2026-12-10) must still exist.
   (2) NEW ARE LISTED: an id that is not in the baseline must be written down in docs/RULES-AUDIT.md under "Sound register"
       as `- <id> | realistic: yes | <who/when, what real sound it imitates>` (the owner asked to be consulted on new sounds).
       If this test fails for your new sound: add that line (and, once the owner approves it, move the id into the fixture).
   (3) nothing sounds like a firearm or explosion by name. A test cannot hear: "realistic" stays a human check, but it can
       no longer be skipped silently. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { SOUND_NAMES } from '../client/src/audio/bank.ts';

const baseline = JSON.parse(readFileSync(new URL('./fixtures/rules-sound-ids.json', import.meta.url), 'utf8')) as string[];
const audit = readFileSync(new URL('../docs/RULES-AUDIT.md', import.meta.url), 'utf8');
const register = audit.split(/^##\s+Sound register\s*$/m)[1]?.split(/^##\s/m)[0] ?? '';
const registered = new Map([...register.matchAll(/^-\s+([a-z0-9-]+)\s*\|\s*realistic:\s*(yes|no)\s*\|\s*(.+)$/gm)].map((m) => [m[1]!, { ok: m[2] === 'yes', note: m[3]! }]));

describe('rules: sounds', () => {
  it('the baseline is a real list', () => {
    expect(baseline.length).toBeGreaterThan(100);
  });
  it('(1) existing sounds stay: none of the baseline ids was removed or renamed', () => {
    const now = new Set<string>(SOUND_NAMES);
    expect(baseline.filter((id) => !now.has(id))).toEqual([]);
  });
  it('(2) every new sound is listed in docs/RULES-AUDIT.md "Sound register" and marked realistic', () => {
    const base = new Set(baseline);
    const added = [...SOUND_NAMES].filter((id) => !base.has(id));
    const unlisted = added.filter((id) => !registered.has(id));
    expect(unlisted, 'new sound(s) not in the Sound register (see this file header)').toEqual([]);
    expect(added.filter((id) => registered.get(id)?.ok !== true), 'registered as NOT realistic').toEqual([]);
  });
  it('(3) no sound id names a firearm, gunshot or explosion', () => {
    expect([...SOUND_NAMES].filter((id) => /gun|shot|rifle|pistol|musket|bang|explo|blast|bomb|cannon|firearm/i.test(id))).toEqual([]);
  });
});
