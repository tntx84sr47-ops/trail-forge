import { describe, it, expect } from 'vitest';
import {
  createGame,
  seasonFor,
  SEASON_DAYS,
  photoTarget,
  ambiencePlan,
  surfaceAt,
  stepInterval,
  DAY_SEC,
} from '../shared/index.ts';

describe('Q4 Florida', () => {
  it('seasons alternate wet and dry every SEASON_DAYS game days, only in Florida', () => {
    expect(seasonFor('florida', 0)).toBe('wet');
    expect(seasonFor('florida', DAY_SEC * SEASON_DAYS + 1)).toBe('dry');
    expect(seasonFor('florida', DAY_SEC * SEASON_DAYS * 2 + 1)).toBe('wet');
    expect(seasonFor('moontrail', DAY_SEC * 3)).toBe('dry');
  });

  it('the game follows the calendar and announces a new season', () => {
    const g = createGame({ seed: 4, mapId: 'florida' });
    expect(g.state.season).toBe('wet');
    g.state.simTime = DAY_SEC * SEASON_DAYS - 1;
    for (let i = 0; i < 4; i++) g.tick(1);
    expect(g.state.season).toBe('dry');
    expect(g.drainEvents().some((e) => e.type === 'toast' && e.key === 'toast.season_dry')).toBe(true);
  });

  it('storms throw lightning events around the player', () => {
    const g = createGame({ seed: 4, mapId: 'florida' });
    g.state.weather = 'storm';
    let n = 0;
    for (let i = 0; i < 60; i++) {
      g.state.weather = 'storm';
      g.tick(1);
      n += g.drainEvents().filter((e) => e.type === 'fx' && e.name === 'lightning').length;
    }
    expect(n).toBeGreaterThanOrEqual(3);
  });

  it('photo-only animals: a dart only adds an album card, no meat, the animal stays', () => {
    const g = createGame({ seed: 4, mapId: 'florida' });
    const m = g.state.animals.find((a) => a.kind === 'manatee')!;
    expect(m).toBeTruthy();
    const before = { x: m.x, z: m.z };
    const meat = g.state.inventory.find((i) => i.id === 'meat')?.qty ?? 0;
    g.state.projectiles.push({ x: m.x, y: m.y + 0.6, z: m.z, vx: 0, vy: 0, vz: 0, life: 2, kind: 'dart' } as never);
    g.tick(0.05);
    expect(g.state.album).toContain('manatee');
    expect(g.state.inventory.find((i) => i.id === 'meat')?.qty ?? 0).toBe(meat);
    expect(Math.abs(m.x - before.x)).toBeLessThan(2);
    expect(Math.abs(m.z - before.z)).toBeLessThan(2);
  });

  it('a photo of an animal in frame adds its album card; an empty frame does not', () => {
    const g = createGame({ seed: 4, mapId: 'florida' });
    const a = g.state.animals.find((x) => x.kind === 'heron' || x.kind === 'ibis' || x.kind === 'deer') ?? g.state.animals[0]!;
    g.state.album.length = 0;
    g.state.player.position.x = a.x - 8;
    g.state.player.position.z = a.z;
    g.state.player.yaw = Math.PI / 2;
    g.command({ type: 'snapAnimal' });
    expect(g.state.album.length).toBe(1);
    g.state.player.yaw = -Math.PI / 2;
    g.state.album.length = 0;
    expect(photoTarget([{ x: a.x, z: a.z }], a.x - 8, a.z, -Math.PI / 2)).toBeNull();
  });
});

describe('Q5 sound plan', () => {
  it('ambience follows weather, daylight, map and season', () => {
    const day = ambiencePlan('moontrail', 'clear', 0.5, 'dry', false);
    expect(day.beds.birds).toBeGreaterThan(0);
    expect(day.beds.night).toBe(0);
    const night = ambiencePlan('moontrail', 'clear', 0.95, 'dry', false);
    expect(night.beds.night).toBeGreaterThan(0);
    expect(night.beds.birds).toBe(0);
    const storm = ambiencePlan('moontrail', 'storm', 0.5, 'dry', false);
    expect(storm.beds.rain).toBeGreaterThan(ambiencePlan('moontrail', 'rain', 0.5, 'dry', false).beds.rain);
    expect(storm.beds.birds).toBe(0);
    expect(ambiencePlan('florida', 'clear', 0.95, 'wet', false).beds.frogs).toBeGreaterThan(0);
    expect(ambiencePlan('moontrail', 'clear', 0.95, 'wet', false).beds.frogs).toBe(0);
    expect(ambiencePlan('florida', 'clear', 0.5, 'dry', false).beds.cicadas).toBeGreaterThan(0);
    expect(ambiencePlan('moontrail', 'clear', 0.5, 'dry', true).beds.water).toBeGreaterThan(day.beds.water);
  });

  it('three different quiet tracks for day, night and rain', () => {
    const tracks = new Set([
      ambiencePlan('moontrail', 'clear', 0.5, 'dry', false).track,
      ambiencePlan('moontrail', 'clear', 0.95, 'dry', false).track,
      ambiencePlan('moontrail', 'rain', 0.5, 'dry', false).track,
    ]);
    expect(tracks.size).toBe(3);
  });

  it('surface under the feet: water, wood, stone floor, sand, rock, grass', () => {
    const base = { x: 0, z: 0, inWater: false, height: 10, waterLevel: 2, slope: 0.1, builds: [] as never[] };
    expect(surfaceAt(base)).toBe('grass');
    expect(surfaceAt({ ...base, inWater: true })).toBe('water');
    expect(surfaceAt({ ...base, height: 2.5 })).toBe('sand');
    expect(surfaceAt({ ...base, slope: 0.9 })).toBe('stone');
    expect(surfaceAt({ ...base, builds: [{ id: 'foundation', mat: 'wood', x: 0.5, z: 0 }] })).toBe('wood');
    expect(surfaceAt({ ...base, builds: [{ id: 'foundation', mat: 'stone', x: 0, z: 0.5 }] })).toBe('stone');
  });

  it('steps are faster when running and silent when standing', () => {
    expect(stepInterval(0, false)).toBeNull();
    expect(stepInterval(7, false)!).toBeLessThan(stepInterval(4, false)!);
    expect(stepInterval(4, false)!).toBeLessThan(stepInterval(1.5, false)!);
    expect(stepInterval(4, true)!).toBeGreaterThan(stepInterval(4, false)!);
  });
});
