/**
 * GX3: first-hour route contract — checkpoints, soft-pin after tutorial, campfire-first cycle.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createGame, defaultGoalId, goalMarkers } from '../shared/index.ts';

describe('GX3 first-hour route', () => {
  it('ships the checkpoint inventory doc', () => {
    const doc = readFileSync('docs/qa/GX3-FIRST-HOUR.md', 'utf8');
    expect(doc).toMatch(/Checkpoint map/);
    expect(doc).toMatch(/C0/);
    expect(doc).toMatch(/C14/);
    expect(doc).toMatch(/No `__tf` as the action under test|No `__tf` as the action/);
    expect(doc).toMatch(/Family/);
    expect(doc).toMatch(/RU\/EN/);
  });

  it('pins campfire on first cycleCraftGoal from a fresh null goal', () => {
    const g = createGame({ seed: 42 });
    expect(g.state.craftGoalId).toBeNull();
    expect(defaultGoalId(g.state)).toBe('campfire');
    g.command({ type: 'cycleCraftGoal' });
    expect(g.state.craftGoalId).toBe('campfire');
    g.state.inventory.length = 0;
    const m = goalMarkers(g.state);
    expect(m.some((x) => x.kind === 'resource')).toBe(true);
  });

  it('HUD dismissTutorial soft-pins campfire for world markers', () => {
    const hud = readFileSync('client/src/ui/hud.ts', 'utf8');
    expect(hud).toMatch(/function dismissTutorial\(\)[\s\S]*setCraftGoal[\s\S]*campfire/);
  });

  it('route script refuses __tf.command as the action under test', () => {
    const script = readFileSync('scripts/gx3-first-hour-route.mjs', 'utf8');
    expect(script).toMatch(/GX3/);
    expect(script).toMatch(/ACTION UNDER TEST/);
    expect(script).toMatch(/real (CDP )?tap|dispatchTouchEvent|tap\(/);
    // Setup may read __tf / goCamp; must not open panels via command in the action path
    expect(script).not.toMatch(/ACTION UNDER TEST[\s\S]*command\(\{\s*type:\s*'openPanel'/);
  });

  it('keeps first-hour HUD selectors discoverable in the shell', () => {
    const hud = readFileSync('client/src/ui/hud.ts', 'utf8');
    expect(hud).toMatch(/id="tutorial"/);
    expect(hud).toMatch(/id="tutSkip"/);
    expect(hud).toMatch(/data-btn="action"/);
    expect(hud).toMatch(/data-act="bag"/);
    expect(hud).toMatch(/data-act="craft"/);
    expect(hud).toMatch(/id="gatherBar"/);
    expect(hud).toMatch(/id="worldPrompt"/);
    const start = readFileSync('client/src/start/start-ui.ts', 'utf8');
    expect(start).toMatch(/st-new/);
    expect(start).toMatch(/st-continue/);
    expect(start).toMatch(/wd-offline/);
  });
});
