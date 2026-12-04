import { describe, expect, it } from 'vitest';
import en from '../client/src/i18n/en.json';
import ru from '../client/src/i18n/ru.json';
import { MOB_TOAST_RANGE, mobToast } from '../client/src/wire-model';
import { createGame } from '../shared/index.ts';
import type { GameEvent } from '../shared/types.ts';
import { spawnMob, tickMobs } from '../shared/combat/mobs.ts';

const nm = (id: string) => `<${id}>`;
const beat = (o: Record<string, unknown>) => ({ type: 'mob', x: 10, z: 0, ...o }) as never;

describe('B1 thief/digger toasts', () => {
  it('steal: only the owner is told', () => {
    expect(mobToast(beat({ name: 'steal', how: 'wood', pid: 'hero' }), 'hero', 500, 500, nm)).toEqual({ key: 'toast.b1_steal', args: { item: '<wood>' } });
    expect(mobToast(beat({ name: 'steal', how: 'wood', pid: 'other' }), 'hero', 10, 0, nm)).toBeNull();
  });
  it('crate raid (no owner): near only', () => {
    expect(mobToast(beat({ name: 'steal', how: 'meat' }), 'hero', 0, 0, nm)?.key).toBe('toast.b1_steal_crate');
    expect(mobToast(beat({ name: 'steal', how: 'meat' }), 'hero', MOB_TOAST_RANGE.steal + 11, 0, nm)).toBeNull();
  });
  it('drop and dig respect their range; other beats are ignored', () => {
    expect(mobToast(beat({ name: 'drop', how: 'rope' }), 'hero', 0, 0, nm)?.key).toBe('toast.b1_drop');
    expect(mobToast(beat({ name: 'drop', how: 'rope' }), 'hero', MOB_TOAST_RANGE.drop + 20, 0, nm)).toBeNull();
    expect(mobToast(beat({ name: 'dig', how: 'uid1' }), 'hero', 0, 0, nm)).toEqual({ key: 'toast.b1_dig' });
    expect(mobToast(beat({ name: 'notice' }), 'hero', 0, 0, nm)).toBeNull();
    expect(mobToast({ type: 'toast' } as never, 'hero', 0, 0, nm)).toBeNull();
  });
  it('keys exist in RU and EN, with kid variants and the {item} slot', () => {
    for (const k of ['toast.b1_steal', 'toast.b1_steal.kid', 'toast.b1_steal_crate', 'toast.b1_drop', 'toast.b1_dig', 'toast.b1_dig.kid']) {
      expect((en as Record<string, string>)[k], k).toBeTruthy();
      expect((ru as Record<string, string>)[k], k).toBeTruthy();
    }
    for (const k of ['toast.b1_steal', 'toast.b1_steal.kid', 'toast.b1_steal_crate', 'toast.b1_drop']) {
      expect((en as Record<string, string>)[k]).toContain('{item}');
      expect((ru as Record<string, string>)[k]).toContain('{item}');
    }
  });
});

describe('with real B1 events', () => {
  it('a raven steal and its drop produce both toasts for the owner', () => {
    const g = createGame({ seed: 103 });
    g.state.familyMode = true;
    g.state.timeOfDay = 0.5;
    const p = g.state.player.position;
    Object.assign(p, { x: 150, z: 300 });
    Object.assign(g.state.camp, { x: 9999, z: 9999 });
    g.state.villages = [];
    g.state.builds = [];
    g.state.inventory.length = 0;
    g.state.inventory.push({ id: 'wood', qty: 5 } as never);
    const e = { events: [] as GameEvent[], heightAt: g.heightAt };
    const r = spawnMob(g.state, 'touched_raven', p.x + 1, p.z, e)!;
    r.target = g.state.activeId;
    r.mode = 'approach';
    const keys: string[] = [];
    for (let i = 0; i < 20 * 20 && !keys.includes('toast.b1_drop'); i++) {
      tickMobs(g.state, 0.05, e);
      Object.assign(p, { x: 150, z: 300 });
      for (const ev of e.events.splice(0)) {
        const t = mobToast(ev, g.state.activeId, p.x, p.z, nm);
        if (t) keys.push(t.key);
      }
    }
    expect(keys).toEqual(['toast.b1_steal', 'toast.b1_drop']);
  });
});
