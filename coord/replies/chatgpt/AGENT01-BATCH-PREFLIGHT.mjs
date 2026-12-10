#!/usr/bin/env node
// Agent01: selective integration preflight only. No fetch, checkout, merge,
// commit, branch mutation, workflow, deploy, runtime test or owner approval.
import { readFileSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, delimiter } from 'node:path';
import { spawnSync } from 'node:child_process';

const manifest = JSON.parse(readFileSync(new URL('./AGENT01-BATCH-QUEUE.json', import.meta.url), 'utf8'));
const ids = process.argv.slice(2);
if (!ids.length || new Set(ids).size !== ids.length || ids.some(id => !manifest.groups.some(g => g.id === id))) {
  console.error('Select explicit unique groups: ' + manifest.groups.map(g => g.id).join(' '));
  process.exit(2);
}
function git(args, opts = {}) {
  const r = spawnSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts });
  if (r.error || r.status !== 0) throw Error('git ' + args.join(' ') + ': ' + (r.error?.message ?? r.stderr.trim()));
  return r.stdout;
}
const hex = s => /^[0-9a-f]{40}$/.test(s);
const safePath = s => typeof s === 'string' && !s.startsWith('/') && !s.startsWith('-') && !s.split('/').includes('..') && !/[\r\n\t]/.test(s);
function need(ok, msg) { if (!ok) throw Error(msg); }
let scratch;
try {
  const root = git(['rev-parse', '--show-toplevel']).trim();
  const objects = git(['rev-parse', '--path-format=absolute', '--git-path', 'objects'], { cwd: root }).trim();
  need(hex(manifest.base), 'Invalid base');
  scratch = mkdtempSync(join(tmpdir(), 'tf-batch-preflight-'));
  const isolatedObjects = join(scratch, 'objects');
  mkdirSync(isolatedObjects);
  const env = { ...process.env, GIT_INDEX_FILE: join(scratch, 'index'), GIT_OBJECT_DIRECTORY: isolatedObjects,
    GIT_ALTERNATE_OBJECT_DIRECTORIES: [objects, process.env.GIT_ALTERNATE_OBJECT_DIRECTORIES].filter(Boolean).join(delimiter) };
  const run = (args, input) => git(args, { cwd: root, env, input });
  const object = (ref, path) => {
    need(hex(ref) && safePath(path), 'Invalid ref/path: ' + ref + ':' + path);
    return run(['rev-parse', '--verify', ref + ':' + path]).trim();
  };
  run(['cat-file', '-e', manifest.base + '^{commit}']);
  const original = run(['rev-parse', manifest.base + '^{tree}']).trim();
  for (const [path, sha] of Object.entries(manifest.sourcePins)) {
    need(hex(sha) && object(manifest.base, path) === sha, 'Base pin drift: ' + path);
  }
  run(['read-tree', manifest.base]);
  need(run(['write-tree']).trim() === original, 'Initial index mismatch');
  const undo = [], receipts = [];
  function apply(patch, reverse = false) {
    const args = ['apply', '--cached', ...(reverse ? ['-R'] : [])];
    run([...args, '--check', '-'], patch);
    run([...args, '-'], patch);
  }
  function indexEntry(path, allowAbsent = false) {
    need(safePath(path), 'Invalid index path');
    const row = run(['ls-files', '--stage', '--', path]).trim();
    if (allowAbsent && !row) return null;
    const match = /^(100644|100755) ([a-f0-9]{40}) 0\t([^\r\n]+)$/.exec(row);
    need(match && match[3] === path, 'Expected one regular index entry: ' + path);
    return { mode: match[1], blob: match[2] };
  }
  for (const id of ids) {
    const group = manifest.groups.find(g => g.id === id);
    console.error('Checking ' + id + ' (' + group.status + '), NOT approving it.');
    for (const step of group.steps) {
      need(hex(step.head), 'Invalid head');
      run(['cat-file', '-e', step.head + '^{commit}']);
      if (step.kind === 'patch' || step.kind === 'diff') {
        let patch;
        if (step.kind === 'patch') {
          need(object(step.head, step.path) === step.blob, 'Patch pin drift: ' + step.path);
          patch = run(['show', step.head + ':' + step.path]);
        } else {
          need(hex(step.base) && step.paths.length && step.paths.every(safePath), 'Invalid diff scope');
          patch = run(['diff', '--no-ext-diff', '--no-textconv', '--no-color', '--binary', '--full-index', step.base, step.head, '--', ...step.paths]);
        }
        need(patch.startsWith('diff --git '), 'Missing patch text');
        apply(patch);
        undo.push(() => apply(patch, true));
      } else if (step.kind === 'blob') {
        need((step.old === null || hex(step.old)) && hex(step.blob) && safePath(step.path), 'Invalid blob step');
        need(object(step.head, step.from) === step.blob, 'Candidate blob pin drift');
        const old = indexEntry(step.path, step.old === null);
        need((old?.blob ?? null) === step.old, 'Current index blob differs: ' + step.path);
        const mode = old?.mode ?? '100644';
        need(run(['cat-file', '-t', step.blob]).trim() === 'blob', 'Candidate is not a blob');
        run(['update-index', '--add', '--cacheinfo', mode + ',' + step.blob + ',' + step.path]);
        need(indexEntry(step.path).blob === step.blob, 'Blob update mismatch');
        undo.push(() => old ? run(['update-index', '--cacheinfo', old.mode + ',' + old.blob + ',' + step.path]) : run(['update-index', '--force-remove', '--', step.path]));
      } else throw Error('Unknown step kind: ' + step.kind);
      receipts.push({ group: id, pr: step.pr, kind: step.kind, tree: run(['write-tree']).trim() });
    }
  }
  const candidate = run(['write-tree']).trim();
  const expected = manifest.expectedTrees?.[ids.slice().sort().join(',')];
  if (expected) need(candidate === expected, 'Staged tree does not match pinned receipt: ' + candidate + ' expected ' + expected);
  const changed = run(['diff', '--cached', '--name-status', manifest.base]).trim();
  for (const reverse of undo.reverse()) reverse();
  need(run(['write-tree']).trim() === original, 'Reverse tree differs from exact base');
  console.log(JSON.stringify({ result: 'PASS_GIT_PREFLIGHT_ONLY', base: manifest.base, groups: ids,
    original, candidate, expectedTree: expected ?? null, reverseExact: true, changed, receipts,
    fullGameExecuted: false, ownerApproved: false, deployment: false }, null, 2));
} catch (e) {
  console.error('BLOCKED: ' + e.message + '\nNo automatic fetch or fallback; verify local objects and current pins with LEAD.');
  process.exitCode = 3;
} finally {
  if (scratch) rmSync(scratch, { recursive: true, force: true });
}
