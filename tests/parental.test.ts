import { describe, it, expect } from 'vitest';
import {
  createGame,
  validateChatMessage,
  validateNickname,
  hashPin,
  verifyPin,
  needsPinFor,
  shouldRemindBreak,
  inQuietHours,
  defaultParental,
  addItem,
} from '../shared/index.ts';

describe('P9 parental + safe chat', () => {
  it('rejects free text and links', () => {
    expect(validateChatMessage('hello world hack', 'en').ok).toBe(false);
    expect(validateChatMessage('https://evil.test', 'en').ok).toBe(false);
    expect(validateChatMessage('look at www.spam.com', 'ru').ok).toBe(false);
  });

  it('allows catalog phrases and emoji', () => {
    expect(validateChatMessage('Hi!', 'en')).toEqual({ ok: true, text: 'Hi!' });
    expect(validateChatMessage('Привет!', 'ru')).toEqual({ ok: true, text: 'Привет!' });
    expect(validateChatMessage('🌲', 'en')).toEqual({ ok: true, text: '🌲' });
  });

  it('nicknames only from list', () => {
    expect(validateNickname('Luna', 'en')).toBe(true);
    expect(validateNickname('HackerKid', 'en')).toBe(false);
    expect(validateNickname('Луна', 'ru')).toBe(true);
  });

  it('PIN gates child settings / hardcore', () => {
    const p = defaultParental();
    p.profile = 'child';
    p.pinHash = hashPin('1234');
    expect(verifyPin(p, '1234')).toBe(true);
    expect(verifyPin(p, '9999')).toBe(false);
    expect(needsPinFor(p, 'settings')).toBe(true);
    expect(needsPinFor(p, 'hardcore')).toBe(true);
    p.profile = 'adult';
    expect(needsPinFor(p, 'settings')).toBe(false);
    expect(needsPinFor(p, 'hardcore')).toBe(true);
  });

  it('break reminder after configured minutes', () => {
    const p = defaultParental();
    p.breakMinutes = 45;
    p.playStartedAt = Date.now() - 46 * 60_000;
    p.lastBreakRemindAt = 0;
    expect(shouldRemindBreak(p)).toBe(true);
  });

  it('quiet hours wrap midnight', () => {
    const p = defaultParental();
    p.quietStartHour = 21;
    p.quietEndHour = 7;
    expect(inQuietHours(p, new Date('2026-12-01T22:00:00'))).toBe(true);
    expect(inQuietHours(p, new Date('2026-12-01T10:00:00'))).toBe(false);
  });

  it('game commands reject free chat and require PIN for break change', () => {
    const g = createGame({ seed: 1 });
    g.command({ type: 'chatSend', text: 'free form spam' });
    expect(g.state.chatLog.length).toBe(0);
    g.command({ type: 'chatSend', text: 'Hi!' });
    expect(g.state.chatLog.at(-1)?.text).toBe('Hi!');

    g.command({ type: 'setProfile', profile: 'child' });
    g.command({ type: 'setPin', pin: '4242' });
    g.command({ type: 'setBreakMinutes', minutes: 30 });
    expect(g.state.parental.breakMinutes).toBe(45); // blocked without unlock
    g.command({ type: 'unlockPin', pin: '4242', action: 'settings' });
    g.command({ type: 'setBreakMinutes', minutes: 30 });
    expect(g.state.parental.breakMinutes).toBe(30);
  });

  it('pet feed + helper gift touch shared storage', () => {
    const g = createGame({ seed: 2 });
    addItem(g.state.inventory, 'meat', 1);
    g.command({ type: 'petCommand', act: 'feed' });
    expect(g.state.pet.hunger).toBeGreaterThan(80);
    g.command({ type: 'helperSend', kind: 'gift', payload: 'fiber' });
    expect(g.state.coop.sharedStorage.some((i) => i.id === 'fiber' && i.qty >= 2)).toBe(true);
  });
});

describe('P9.5 photo CI script', () => {
  it('check-no-photos exits 0 on clean tree', async () => {
    const { spawnSync } = await import('node:child_process');
    const r = spawnSync('node', ['scripts/check-no-photos.mjs'], { encoding: 'utf8' });
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('P9.5 photo check OK');
  });
});
