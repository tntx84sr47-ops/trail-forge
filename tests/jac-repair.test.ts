import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { serializeState } from '../shared/save.ts';

describe('accidental Jacqueline claim repair (owner report)', () => {
  it('old save where the owner pressed the Team→Jacqueline button is restored on load', () => {
    const g = createGame({ seed: 7, mapId: 'moontrail' } as never);
    const s = g.state as any;
    // Simulate the old trap: player became Jacqueline, profile forced to child, no claimedBy marker
    s.companions.jacqueline.controller = 'player';
    s.companions.jacqueline.firstLoginAt = Date.now();
    delete s.companions.jacqueline.claimedBy;
    s.player.id = 'jacqueline';
    s.parental.profile = 'child';
    const code = serializeState(s);
    const g2 = createGame({ seed: 7, mapId: 'moontrail', save: code } as never);
    const s2 = g2.state as any;
    expect(s2.player.id).toBe('hero');
    expect(s2.companions.jacqueline.controller).toBe('ai');
    expect(s2.companions.jacqueline.mode).toBe('follow');
    expect(s2.parental.profile).toBe('adult');
  });

  it('a real child first login (claimedBy) is kept', () => {
    const g = createGame({ seed: 7, mapId: 'moontrail' } as never);
    g.command({ type: 'claimJacqueline' } as never);
    g.tick(0.05);
    const code = serializeState(g.state as never);
    const g2 = createGame({ seed: 7, mapId: 'moontrail', save: code } as never);
    expect((g2.state as any).companions.jacqueline.controller).toBe('player');
    expect((g2.state as any).companions.jacqueline.claimedBy).toBe('child-login');
  });

  it('a quick character switch no longer claims Jacqueline', () => {
    const g = createGame({ seed: 7, mapId: 'moontrail' } as never);
    g.command({ type: 'setCharacter', id: 'jacqueline' } as never);
    g.tick(0.05);
    expect((g.state as any).companions.jacqueline.controller).toBe('ai');
    expect((g.state as any).player.id).toBe('hero');
  });
});
