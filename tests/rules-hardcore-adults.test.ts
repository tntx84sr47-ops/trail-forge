/* L3 RULES AUDIT, rule 2 (CLAUDE.md, owner): killing only in Hardcore, and Hardcore is for ADULTS only (age >= 16).
   Pins the three gates: the age → profile kind split, the single-player gate (adult profile + PIN unlock, never Jacqueline),
   the room gate (shared validateForPlayer + the hub's create / join refusal). Behaviour of a real hub is in hub-v2.test.ts. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createGame } from '../shared/index.ts';
import { hardcoreGate, profileGate } from '../shared/combat/hardcore.ts';
import { validateForPlayer, type PlayerMeta } from '../shared/multi.ts';
import { ADULT_AGE, TODDLER_MAX_AGE, kindForAge } from '../client/src/start/profiles.ts';

const meta = (profile: 'adult' | 'child', extra: Partial<PlayerMeta> = {}): PlayerMeta => ({ profile, online: true, host: true, ...extra }) as PlayerMeta;

describe('rules: who counts as an adult', () => {
  it('the adult age is 16: 15 is a child, 16 is an adult', () => {
    expect(ADULT_AGE).toBe(16);
    expect(kindForAge(ADULT_AGE - 1)).toBe('child');
    expect(kindForAge(ADULT_AGE)).toBe('adult');
    expect(kindForAge(TODDLER_MAX_AGE)).toBe('toddler');
    expect(kindForAge(TODDLER_MAX_AGE + 1)).toBe('child');
    for (const age of [3, 9, 12, 15]) expect(kindForAge(age), `age ${age}`).not.toBe('adult');
  });
});

describe('rules: single-player Hardcore gate', () => {
  const adultUnlocked = () => {
    const g = createGame({ seed: 5 });
    g.command({ type: 'setFamily', on: true });
    g.command({ type: 'unlockPin', pin: '2468' } as never);
    g.command({ type: 'setProfile', profile: 'adult' });
    g.command({ type: 'unlockPin', pin: '2468', action: 'hardcore' } as never);
    return g;
  };

  it('a child profile never passes, even with the unlock flag forced on', () => {
    const g = createGame({ seed: 5 });
    g.state.parental.profile = 'child';
    g.state.parental.hardcoreUnlocked = true;
    expect(hardcoreGate(g.state)).toBe(false);
  });

  it('an adult without the PIN unlock does not pass; with it, passes', () => {
    const g = adultUnlocked();
    expect(g.state.parental.profile).toBe('adult');
    expect(hardcoreGate(g.state)).toBe(true);
    g.state.parental.hardcoreUnlocked = false;
    expect(hardcoreGate(g.state)).toBe(false);
  });

  it('Jacqueline (the companion) never plays Hardcore, whoever is logged in', () => {
    const g = adultUnlocked();
    g.state.player.id = 'jacqueline';
    expect(hardcoreGate(g.state)).toBe(false);
  });

  it('child → adult needs the PIN window; adult → child always works and drops the unlock', () => {
    const g = createGame({ seed: 5 });
    g.state.parental.profile = 'child';
    g.state.parental.pinOkUntil = 0;
    expect(profileGate(g.state, 'adult', 1000)).toBe(false);
    g.state.parental.pinOkUntil = 2000;
    expect(profileGate(g.state, 'adult', 1000)).toBe(true);
    g.state.parental.hardcoreUnlocked = true;
    expect(profileGate(g.state, 'child', 1000)).toBe(true);
    expect(g.state.parental.hardcoreUnlocked).toBe(false);
  });

  it('a child cannot switch Family off through the command either', () => {
    const g = createGame({ seed: 5 });
    g.command({ type: 'setFamily', on: true });
    g.command({ type: 'setFamily', on: false });
    expect(g.state.familyMode).toBe(true);
  });
});

describe('rules: room Hardcore gate', () => {
  it('validateForPlayer: a child may not turn Family off, nor act in a Hardcore world', () => {
    expect(validateForPlayer({ type: 'setFamily', on: false } as never, meta('child'), false)).toBe('hardcore_adults_only');
    expect(validateForPlayer({ type: 'jump' } as never, meta('child'), true)).toBe('hardcore_adults_only');
  });
  it('validateForPlayer: an adult is allowed in both', () => {
    expect(validateForPlayer({ type: 'setFamily', on: false } as never, meta('adult'), false)).toBeNull();
    expect(validateForPlayer({ type: 'jump' } as never, meta('adult'), true)).toBeNull();
  });
  it('the hub refuses a non-adult at BOTH doors: creating a Hardcore room and joining one', () => {
    const src = readFileSync(new URL('../server/world/hub.ts', import.meta.url), 'utf8');
    const guards = src.match(/mode === 'hardcore' && p\.profile !== 'adult'\) return this\.send\(c, \{ t: 'error', k: 'hardcore_adults_only' \}\)/g) ?? [];
    expect(guards.length, 'create + join').toBeGreaterThanOrEqual(2);
  });
  it('the Cloudflare room server shares the same hub (no second, unguarded door)', () => {
    const cf = readFileSync(new URL('../server/cf/worker.ts', import.meta.url), 'utf8');
    expect(cf).toMatch(/new Hub\(/); // all room rules run in hub.ts
    expect(cf).not.toMatch(/createRoom|mode\s*===\s*'hardcore'/); // the worker adds no room-creation path of its own
  });
});
