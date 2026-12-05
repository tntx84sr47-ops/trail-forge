/* B1 audit A — no combat code path uses Math.random or a clock: a source scan of shared/combat/** and the room's combat
   wire, plus a run check (two identical worlds fighting the same boss and mobs for 60 s end byte-identical). The room
   server pins Date.now to the simulation tick while it advances (room-sim.ts) — that is the one allowed use. */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createGame } from '../shared/index.ts';
import type { GameEvent } from '../shared/types.ts';
import { spawnMob } from '../shared/combat/mobs.ts';
import { spawnBoss } from '../shared/combat/bosses.ts';
import { hashJson } from '../shared/multi.ts';

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : p.endsWith('.ts') ? [p] : [];
  });
/** Code without comments (a comment may say "no Math.random"). */
const code = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

describe('B1 audit A: no randomness or clocks in combat code', () => {
  it('shared/combat/** and server/world/wire.ts never call Math.random, Date.now, performance.now or new Date', () => {
    const bad: string[] = [];
    for (const f of [...files('shared/combat'), 'server/world/wire.ts']) {
      const c = code(readFileSync(f, 'utf8'));
      for (const re of [/Math\.random\s*\(/, /Date\.now\s*\(/, /performance\.now\s*\(/, /new Date\s*\(/]) if (re.test(c)) bad.push(`${f}: ${re.source}`);
    }
    expect(bad).toEqual([]);
  });
  it('room-sim.ts only reads the real clock to pin Date.now to the tick (recording) — no other clock use', () => {
    const c = code(readFileSync('server/world/room-sim.ts', 'utf8'));
    expect(/Math\.random\s*\(/.test(c)).toBe(false);
    const uses = c.match(/Date\.now/g) ?? [];
    expect(uses.length).toBeLessThanOrEqual(4); // clock0 for recordings, save/patch/restore of Date.now
  });
});

describe('B1 audit A: same input, same fight', () => {
  async function fight(family: boolean): Promise<string> {
    const g = createGame({ seed: 77 });
    g.command({ type: 'setFamily', on: family });
    if (!family) g.state.parental.hardcoreUnlocked = true;
    g.state.timeOfDay = 0.5;
    const p = g.state.player.position;
    const env = { events: [] as GameEvent[], heightAt: g.heightAt };
    for (let i = 0; i < 6; i++) spawnMob(g.state, ['touched_wolf', 'touched_boar', 'artel_thug'][i % 3]!, p.x + 8 + i * 2, p.z + (i % 2) * 3, env);
    spawnBoss(g.state, 'boss_breakwood', p.x + 14, p.z + 4, env);
    for (let k = 0; k < 60 * 20; k++) {
      if (k % 100 === 0) await new Promise<void>((r) => setImmediate(r)); // keep vitest's worker RPC alive on 2-core CI
      if (k % 20 === 0) g.command({ type: 'strike' } as never);
      g.tick(0.05);
      g.drainEvents();
    }
    return hashJson(JSON.parse(JSON.stringify({ combat: g.state.combat, vitals: g.state.vitals, pos: g.state.player.position })));
  }
  it.each([true, false])('family=%s: two runs end with the same combat state hash', async (fam) => {
    expect(await fight(fam)).toBe(await fight(fam));
  });
});
