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

const RED = new Set(['failure', 'timed_out', 'startup_failure']);

/** S-a4e5b26: the FIRST red run of this streak — the oldest red run on main after the last green one, up to `run`.
 *  Cancelled / skipped / still running runs are ignored. `sure` false = no green run in the window (it is at least that old). */
export function firstRed(runs, run) {
  const done = runs
    .filter((x) => x.run_number <= run.run_number && (RED.has(x.conclusion) || x.conclusion === 'success'))
    .sort((a, b) => a.run_number - b.run_number);
  let first = null;
  let sure = false;
  for (const x of done) {
    if (x.conclusion === 'success') {
      first = null;
      sure = true;
    } else if (!first) first = x;
  }
  if (!first && RED.has(run.conclusion)) first = run;
  return first ? { run: first, sure } : null;
}

/** S-3297d20: the lane of a PR from its title prefix (the team's own convention: «LIVEOPS S-…», «ITEMS W2-07 …», «COMBAT …»,
 *  «FIN-4: …» = LEAD's FINISH packages, «ChatGPT …»). Unknown prefix → null (no guess). */
export function laneOf(title) {
  const t = String(title || '').trim();
  const m = /^(LIVEOPS|ITEMS|COMBAT|WORLD|LEAD|ChatGPT|Grok|Cursor)\b/i.exec(t);
  if (m) {
    const w = m[1].toUpperCase();
    return w === 'CHATGPT' ? 'ChatGPT/art' : w === 'GROK' || w === 'CURSOR' ? 'Grok/Cursor' : w;
  }
  if (/^(FIN-\d|lead[-\s])/i.test(t)) return 'LEAD';
  return null;
}

export function bodyFor(run, first = null) {
  const sha = String(run.head_sha || '').slice(0, 7);
  const f = first?.run;
  const firstLine = f
    ? `**First red${first.sure ? '' : ' (or older — no green run in the last runs)'}:** \`${String(f.head_sha || '').slice(0, 7)}\` ${f.display_title ? `«${String(f.display_title).slice(0, 100)}» ` : ''}${f.html_url}${f.run_number === run.run_number ? ' (this run)' : ''}`
    : null;
  return [
    `**${run.name}** finished **${run.conclusion}** on \`main\` at \`${sha}\`: ${run.html_url}`,
    ...(firstLine ? ['', firstLine] : []),
    ...(f && laneOf(f.display_title) ? [`**Lane (from the PR title):** ${laneOf(f.display_title)} — please look first.`] : []),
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
  const runs = await api(`/actions/workflows/${run.workflow_id}/runs?branch=main&per_page=50`);
  const newerGreen = runs.workflow_runs.some((x) => x.run_number > run.run_number && x.conclusion === 'success');
  const title = titleFor(run.name);
  const open = (await api(`/issues?state=open&per_page=100`)).filter((i) => !i.pull_request && i.title === title);
  const issue = open[0] ?? null;
  const act = decide({ conclusion: run.conclusion, newerGreen, openIssue: !!issue });
  log(`${run.name} #${run.run_number} ${run.conclusion} newerGreen=${newerGreen} issue=${issue?.number ?? '-'} → ${act}`);
  const first = firstRed(runs.workflow_runs, run); // S-a4e5b26
  if (first) log(`first red: ${String(first.run.head_sha).slice(0, 7)} #${first.run.run_number}${first.sure ? '' : ' (or older)'}`);
  if (env.DRY === '1') {
    log('DRY: no write');
    return act;
  }
  if (act === 'open') await api('/issues', { method: 'POST', body: JSON.stringify({ title, body: bodyFor(run, first) }) });
  if (act === 'comment') await api(`/issues/${issue.number}/comments`, { method: 'POST', body: JSON.stringify({ body: bodyFor(run, first) }) });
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
