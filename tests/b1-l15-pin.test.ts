/* L15 (owner queue, K7 rules) — a child cannot become an adult without the PIN; switching to child drops Hardcore;
   a PIN, once set, can only be changed after typing it. Classic stays gentle and nothing is lost (b1-hardcore covers). */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';

const toasts = (g: ReturnType<typeof createGame>) => g.drainEvents().filter((e) => e.type === 'toast').map((e) => (e as { key: string }).key);

describe('L15: child → adult needs the PIN', () => {
  it('without an unlock the switch is refused (toast); after unlockPin it works', () => {
    const g = createGame({ seed: 3 });
    g.command({ type: 'setProfile', profile: 'child' });
    g.command({ type: 'setPin', pin: '1357' });
    g.drainEvents();
    g.command({ type: 'setProfile', profile: 'adult' });
    expect(g.state.parental.profile).toBe('child');
    expect(toasts(g)).toContain('toast.pin_need');
    g.command({ type: 'unlockPin', pin: '0000', action: 'settings' });
    g.command({ type: 'setProfile', profile: 'adult' });
    expect(g.state.parental.profile).toBe('child'); // wrong PIN: still a child
    g.command({ type: 'unlockPin', pin: '1357', action: 'settings' });
    g.command({ type: 'setProfile', profile: 'adult' });
    expect(g.state.parental.profile).toBe('adult');
  });

  it('switching to child is always allowed and drops the Hardcore unlock (back to gentle rules)', () => {
    const g = createGame({ seed: 3 });
    g.command({ type: 'unlockPin', pin: '2468', action: 'settings' });
    g.command({ type: 'setProfile', profile: 'adult' });
    g.command({ type: 'unlockPin', pin: '2468', action: 'hardcore' });
    g.command({ type: 'setFamily', on: false });
    expect(g.state.parental.hardcoreUnlocked).toBe(true);
    g.command({ type: 'setProfile', profile: 'child' });
    expect(g.state.parental.profile).toBe('child');
    expect(g.state.parental.hardcoreUnlocked).toBe(false);
  });

  it('a set PIN cannot be overwritten without typing it; the first PIN is free', () => {
    const g = createGame({ seed: 3 });
    g.command({ type: 'setProfile', profile: 'child' });
    g.command({ type: 'setPin', pin: '1111' });
    const h = g.state.parental.pinHash;
    expect(h).not.toBe('');
    g.state.parental.pinOkUntil = 0;
    g.drainEvents();
    g.command({ type: 'setPin', pin: '9999' });
    expect(g.state.parental.pinHash).toBe(h);
    expect(toasts(g)).toContain('toast.pin_need');
    g.command({ type: 'unlockPin', pin: '1111', action: 'settings' });
    g.command({ type: 'setPin', pin: '9999' });
    expect(g.state.parental.pinHash).not.toBe(h);
  });
});
