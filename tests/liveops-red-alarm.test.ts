/* ==== LIVEOPS ==== S-4f65d99: the red-main alarm decides open / comment / close / nothing, and never alarms on a
   superseded (cancelled) run or when a newer run of the same workflow is already green. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
// @ts-expect-error plain .mjs script, no types
import { decide, bodyFor, titleFor, alarm, firstRed, laneOf } from '../scripts/red-alarm.mjs';

describe('S-4f65d99 red-main alarm', () => {
  it('decides per run', () => {
    expect(decide({ conclusion: 'failure', newerGreen: false, openIssue: false })).toBe('open');
    expect(decide({ conclusion: 'failure', newerGreen: false, openIssue: true })).toBe('comment');
    expect(decide({ conclusion: 'timed_out', newerGreen: false, openIssue: false })).toBe('open');
    expect(decide({ conclusion: 'failure', newerGreen: true, openIssue: false })).toBe('none'); // overlapping deploys: a newer one is green
    expect(decide({ conclusion: 'success', newerGreen: false, openIssue: true })).toBe('close');
    expect(decide({ conclusion: 'success', newerGreen: false, openIssue: false })).toBe('none');
    expect(decide({ conclusion: 'cancelled', newerGreen: false, openIssue: false })).toBe('none');
    expect(decide({ conclusion: 'skipped', newerGreen: false, openIssue: true })).toBe('none');
  });

  it('the issue says what it means for the phone in RU and EN and links the run', () => {
    const b: string = bodyFor({ name: 'Deploy game to GitHub Pages', conclusion: 'failure', head_sha: 'abcdef1234', html_url: 'https://github.com/x/y/actions/runs/1' });
    expect(b).toContain('abcdef1');
    expect(b).toContain('https://github.com/x/y/actions/runs/1');
    expect(b).toMatch(/телефон/);
    expect(b).toMatch(/phone/);
    expect(titleFor('Tests')).toBe('🔴 main is red: Tests');
  });

  it('the workflow watches exactly the workflows that exist, on main, with the least permissions', () => {
    const wf = readFileSync('.github/workflows/red-alarm.yml', 'utf8');
    const names = ['pages.yml', 'deploy-server.yml', 'tests.yml', 'nightly.yml'].map((f) => /^name:\s*(.+)$/m.exec(readFileSync('.github/workflows/' + f, 'utf8'))![1]!.trim());
    for (const n of names) expect(wf).toContain(`'${n}'`);
    expect(wf).toMatch(/branches: \[main\]/);
    expect(wf).toMatch(/issues: write/);
    expect(wf).not.toMatch(/contents: write/);
  });

  it('against a fake GitHub: red opens one issue, red again comments, green closes it; DRY writes nothing', async () => {
    const issues: { number: number; title: string; state: string; comments: string[] }[] = [];
    const runs: Record<string, { id: number; name: string; workflow_id: number; run_number: number; conclusion: string; head_branch: string; head_sha: string; html_url: string }> = {};
    const add = (id: number, n: number, conclusion: string) => (runs[id] = { id, name: 'Deploy game to GitHub Pages', workflow_id: 7, run_number: n, conclusion, head_branch: 'main', head_sha: 'abc' + n, html_url: 'u/' + id });
    const writes: string[] = [];
    const gh = async (url: string, init: { method?: string; body?: string } = {}) => {
      const path = url.replace('https://api.github.com/repos/o/r', '');
      const m = init.method ?? 'GET';
      const body = init.body ? JSON.parse(init.body) : null;
      let out: unknown = null;
      if (m !== 'GET') writes.push(`${m} ${path}`);
      if (m === 'GET' && path.startsWith('/actions/runs/')) out = runs[path.split('/').pop()!];
      else if (m === 'GET' && path.startsWith('/actions/workflows/7/runs')) out = { workflow_runs: Object.values(runs) };
      else if (m === 'GET' && path.startsWith('/issues?')) out = issues.filter((i) => i.state === 'open');
      else if (m === 'POST' && path === '/issues') issues.push({ number: issues.length + 1, title: body.title, state: 'open', comments: [] });
      else if (m === 'POST' && path.endsWith('/comments')) issues[Number(path.split('/')[2]) - 1]!.comments.push(body.body);
      else if (m === 'PATCH') issues[Number(path.split('/')[2]) - 1]!.state = body.state;
      return { ok: true, status: 200, json: async () => out, text: async () => '' };
    };
    const env = (id: number, dry = false) => ({ GITHUB_REPOSITORY: 'o/r', GITHUB_TOKEN: 't', RUN_ID: String(id), ...(dry ? { DRY: '1' } : {}) });
    const quiet = () => {};
    add(1, 10, 'failure');
    expect(await alarm(env(1, true), gh, quiet)).toBe('open');
    expect(writes).toEqual([]); // dry run
    expect(await alarm(env(1), gh, quiet)).toBe('open');
    expect(issues).toHaveLength(1);
    expect(issues[0]!.title).toBe(titleFor('Deploy game to GitHub Pages'));
    add(2, 11, 'failure');
    expect(await alarm(env(2), gh, quiet)).toBe('comment');
    expect(issues).toHaveLength(1); // one issue per workflow, not one per run
    add(3, 12, 'success');
    expect(await alarm(env(3), gh, quiet)).toBe('close');
    expect(issues[0]!.state).toBe('closed');
    expect(issues[0]!.comments.at(-1)).toContain('green again');
    expect(await alarm(env(2), gh, quiet)).toBe('none'); // a late alarm for an older red run: a newer run is green
  });
});

// S-a4e5b26: the issue names the first red commit of the streak
describe('S-a4e5b26: first red run of the streak', () => {
  const r = (n: number, conclusion: string | null, sha = 'c' + n) => ({ run_number: n, conclusion, head_sha: sha + '0000000', html_url: `https://x/runs/${n}`, display_title: `PR ${n}` });
  it('the oldest red after the last green, ignoring cancelled ones', () => {
    const runs = [r(10, 'success'), r(11, 'failure'), r(12, 'cancelled'), r(13, 'failure'), r(14, 'failure')];
    expect(firstRed(runs, runs[4]!)).toEqual({ run: runs[1], sure: true });
  });
  it('green in between restarts the streak; newer runs than this one do not count', () => {
    const runs = [r(1, 'failure'), r(2, 'success'), r(3, 'timed_out'), r(4, 'failure'), r(5, 'success'), r(6, 'failure')];
    expect(firstRed(runs, runs[3]!)!.run.run_number).toBe(3);
    expect(firstRed(runs, runs[5]!)!.run.run_number).toBe(6);
  });
  it('no green in the window → the oldest red, marked not sure; a green run → nothing', () => {
    const runs = [r(7, 'failure'), r(8, 'failure')];
    expect(firstRed(runs, runs[1]!)).toEqual({ run: runs[0], sure: false });
    expect(firstRed([r(9, 'success')], r(9, 'success'))).toBeNull();
  });
  it('the issue body names it (sha, PR title, link), or says «this run»', () => {
    const runs = [r(20, 'success'), r(21, 'failure', 'abcdef1'), r(22, 'failure')];
    const run = { ...runs[2]!, name: 'Tests' };
    const body = bodyFor(run, firstRed(runs, run));
    expect(body).toContain('**First red:** `abcdef1` «PR 21» https://x/runs/21');
    const solo = { ...r(30, 'failure'), name: 'Tests' };
    expect(bodyFor(solo, firstRed([r(29, 'success'), solo], solo))).toContain('(this run)');
    expect(bodyFor(solo)).not.toContain('First red'); // older callers unchanged
  });
});

describe('S-3297d20: the alarm names the lane of the first red PR', () => {
  it('from the title prefix, as the team writes them', () => {
    expect(laneOf('LIVEOPS S-a4e5b26: the red-main alarm names the first red commit (#1333)')).toBe('LIVEOPS');
    expect(laneOf('ITEMS W2-07 stage 5: harvest festival market loop closed (#1302)')).toBe('ITEMS');
    expect(laneOf('COMBAT S-9c30e9f: PC bow/sling hold-release (#1299)')).toBe('COMBAT');
    expect(laneOf('WORLD S-fbcf548: village straw targets (#1232)')).toBe('WORLD');
    expect(laneOf('FIN-4: saves of older builds load into the current build (#1294)')).toBe('LEAD');
    expect(laneOf('lead-craft-lean: measure the real boom distance (#1301)')).toBe('LEAD');
    expect(laneOf('ChatGPT Agent01 skin atlas (#1293)')).toBe('ChatGPT/art');
  });
  it('no guess for an unknown prefix', () => {
    expect(laneOf('release checklist: acceptance sheet done (#1308)')).toBeNull();
    expect(laneOf('coord: LIVEOPS claims S-1 (#1)')).toBeNull();
    expect(laneOf(undefined)).toBeNull();
  });
  it('in the issue body under «First red», only when known', () => {
    const run = { run_number: 2, conclusion: 'failure', head_sha: 'b'.repeat(40), html_url: 'u2', display_title: 'x', name: 'Tests' };
    const red = { run_number: 1, conclusion: 'failure', head_sha: 'a'.repeat(40), html_url: 'u1', display_title: 'FIN-4: saves (#1294)' };
    expect(bodyFor(run, { run: red, sure: true })).toContain('**Lane (from the PR title):** LEAD');
    expect(bodyFor(run, { run: { ...red, display_title: 'release checklist' }, sure: true })).not.toContain('Lane (from');
  });
});
