import { describe, it, expect } from 'vitest';
import { createGame, type Game } from '../shared/index.ts';

const SIM_SECONDS = 600;
const TICK_CHUNK = 10;

function fnv1a(parts: string[]): string {
  let h = 0x811c9dc5;
  for (const part of parts) {
    for (let i = 0; i < part.length; i++) {
      h ^= part.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    h ^= 0x7c;
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function worldHash(game: Game): string {
  const s = game.state;
  const invTotal = s.inventory.reduce((n, row) => n + row.qty, 0);
  const resourceHpTotal = s.resources.reduce((n, r) => n + r.hp, 0);
  return fnv1a([
    s.player.position.x.toFixed(5),
    s.player.position.y.toFixed(5),
    s.player.position.z.toFixed(5),
    String(invTotal),
    s.weather,
    s.season,
    game.villageHash(),
    String(resourceHpTotal),
    String(s.npcs.length),
    s.simTime.toFixed(3),
  ]);
}

function simulateGameTime(game: Game, seconds: number): void {
  let left = seconds;
  while (left > 0) {
    const dt = Math.min(TICK_CHUNK, left);
    game.tick(dt);
    left -= dt;
  }
}

describe('F8 seeded world RNG', () => {
  it('same seed → same world hash after 10 in-game minutes', () => {
    const a = createGame({ seed: 8088, mapId: 'moontrail' });
    const b = createGame({ seed: 8088, mapId: 'moontrail' });
    simulateGameTime(a, SIM_SECONDS);
    simulateGameTime(b, SIM_SECONDS);
    expect(worldHash(a)).toBe(worldHash(b));
  });

  it('different seeds → different world hash after 10 in-game minutes', () => {
    const a = createGame({ seed: 100, mapId: 'moontrail' });
    const b = createGame({ seed: 101, mapId: 'moontrail' });
    simulateGameTime(a, SIM_SECONDS);
    simulateGameTime(b, SIM_SECONDS);
    expect(worldHash(a)).not.toBe(worldHash(b));
  });
});