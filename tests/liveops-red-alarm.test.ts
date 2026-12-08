/* ==== LIVEOPS ==== S-4f65d99: the red-main alarm decides open / comment / close / nothing, and never alarms on a
   superseded (cancelled) run or when a newer run of the same workflow is already green. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
// @ts-expect-error plain .mjs script, no types
import { decide, bodyFor, titleFor, alarm } from '../scripts/red-alarm.mjs';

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
