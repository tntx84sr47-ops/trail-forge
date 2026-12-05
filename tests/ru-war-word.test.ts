/**
 * Owner decision (Viktor, 2026-12-05): the relation "war" is «война» in every Russian text, never «вражда».
 * («враждебен» for a hostile native mood is a different word and stays.)
 */
import { describe, expect, it } from 'vitest';
import ru from '../client/src/i18n/ru.json';

describe('RU: war is «война»', () => {
  const t = ru as Record<string, string>;
  it('stance.war says «война»', () => {
    expect(t['stance.war']).toBe('война');
  });
  it('no Russian text uses «вражда» (any case form)', () => {
    const bad = Object.entries(t).filter(([, v]) => /вражд[аеуыо]й?(?![а-яё])|враждой/i.test(v));
    expect(bad).toEqual([]);
  });
  it('war dialog and toasts keep «войн…»', () => {
    for (const k of ['dialog.war', 'dialog.war_confirm', 'toast.dialog_war', 'toast.village_war']) expect(t[k], k).toMatch(/войн/i);
  });
});
