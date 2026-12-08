#!/usr/bin/env node
/* ==== LIVEOPS ==== S-4f65d99 "a red deploy = nothing reaches the phone".
   Run by .github/workflows/red-alarm.yml after a watched workflow finishes on main. One GitHub issue per red workflow:
   opened on the first red run, a comment on the next red ones, closed by itself on the first green run after.
   The owner gets the GitHub notification on his phone, and every lane sees an open "main is red" issue.
   A red run is skipped when a NEWER run of the same workflow on main is already green (two deploys overlapping gave
   false reds before: S-021239b / S-638d120). Cancelled / skipped runs never alarm (they were superseded). */

export const TITLE_PREFIX = '🔴 main is red: ';
export const titleFor = (workflow) => TITLE_PREFIX + workflow;

/** What to do with the alarm issue for one finished run. Pure. */
export function decide({ conclusion, newerGreen, openIssue }) {
  if (conclusion === 'failure' || conclusion === 'timed_out' || conclusion === 'startup_failure') {
    if (newerGreen) return 'none';
    return openIssue ? 'comment' : 'open';
  }
  if (conclusion === 'success') return openIssue ? 'close' : 'none';
  return 'none';
}

export function bodyFor(run) {
  const sha = String(run.head_sha || '').slice(0, 7);
  return [
    `**${run.name}** finished **${run.conclusion}** on \`main\` at \`${sha}\`: ${run.html_url}`,
    '',
    'RU: пока это красное, новая версия игры не доходит до телефона (или сервер не обновился). Чинится в первую очередь (CLAUDE.md, правило 3).',
    'EN: while this is red, the new game build does not reach the phone (or the server did not update). Fix it before anything else (CLAUDE.md rule 3).',
    '',
    '_This issue closes by itself on the next green run of the same workflow. (LIVEOPS red-alarm, S-4f65d99)_',
  ].join('\n');
}

/** Read the finished run, decide, act. `fetchFn` is injectable so tests (and a local dry run) need no real token. Returns the action. */
export async function alarm(env = process.env, fetchFn = fetch, log = console.log) {
  const repo = env.GITHUB_REPOSITORY;
  const token = env.GITHUB_TOKEN;
  const runId = env.RUN_ID;
  if (!repo || !token || !runId) throw new Error('GITHUB_REPOSITORY, GITHUB_TOKEN and RUN_ID are needed');
  const api = async (path, init = {}) => {
    const r = await fetchFn(`https://api.github.com/repos/${repo}${path}`, {
      ...init,
      headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'content-type': 'application/json', 'user-agent': 'tf-red-alarm' },
    });
    if (!r.ok) throw new Error(`${init.method || 'GET'} ${path}: ${r.status} ${await r.text()}`);
    return r.status === 204 ? null : r.json();
  };
  const run = await api(`/actions/runs/${runId}`);
  if (run.head_branch !== 'main') {
    log('not main, nothing to do');
    return 'none';
  }
  const runs = await api(`/actions/workflows/${run.workflow_id}/runs?branch=main&per_page=20`);
  const newerGreen = runs.workflow_runs.some((x) => x.run_number > run.run_number && x.conclusion === 'success');
  const title = titleFor(run.name);
  const open = (await api(`/issues?state=open&per_page=100`)).filter((i) => !i.pull_request && i.title === title);
  const issue = open[0] ?? null;
  const act = decide({ conclusion: run.conclusion, newerGreen, openIssue: !!issue });
  log(`${run.name} #${run.run_number} ${run.conclusion} newerGreen=${newerGreen} issue=${issue?.number ?? '-'} → ${act}`);
  if (env.DRY === '1') {
    log('DRY: no write');
    return act;
  }
  if (act === 'open') await api('/issues', { method: 'POST', body: JSON.stringify({ title, body: bodyFor(run) }) });
  if (act === 'comment') await api(`/issues/${issue.number}/comments`, { method: 'POST', body: JSON.stringify({ body: bodyFor(run) }) });
  if (act === 'close') {
    await api(`/issues/${issue.number}/comments`, { method: 'POST', body: JSON.stringify({ body: `🟢 green again: ${run.html_url} (\`${String(run.head_sha).slice(0, 7)}\`)` }) });
    await api(`/issues/${issue.number}`, { method: 'PATCH', body: JSON.stringify({ state: 'closed' }) });
  }
  return act;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  alarm().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
