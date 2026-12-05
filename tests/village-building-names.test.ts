import { describe, expect, it } from 'vitest';
import ru from '../client/src/i18n/ru.json';
import { VB_NAME_RU } from '../shared/villages/building-names.ts';

describe('village building names (journal lines in RU)', () => {
  it('equal the client ru.json vbt.* words', () => {
    for (const [type, name] of Object.entries(VB_NAME_RU)) expect((ru as Record<string, string>)[`vbt.${type}`], type).toBe(name);
  });
  it('the village sim writes no raw building id into Russian journal lines', async () => {
    const src = (await import('node:fs')).readFileSync('shared/villages/sim.ts', 'utf8');
    expect(src).not.toMatch(/`\$\{v\.name\.ru\}[^`]*\$\{(b\.)?type\}`/);
  });
});
