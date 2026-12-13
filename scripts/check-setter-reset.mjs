#!/usr/bin/env node
/* LIVEOPS SETTER-GUARD: a test that flips a module-level switch (setEarthworksFeature(true), setSpawnProvider(fn), ...) inside
   one test and never puts it back leaks that switch into the tests that run after it in the same file. Vitest isolates
   files, not tests, so with `--sequence.shuffle` (nightly) the next test may see the leaked value: the two order bugs fixed in
   #1453 were exactly this. This script finds such calls.

   1. Global setters: an exported `function set[A-Z]…` in shared/, server/, client/src/ whose body assigns a top-level `let`
      of the same file, or a field of a top-level let/const object (`cfg.on = v`); not a write through a parameter.
   2. In every tests/**\/*.test.ts, a call of such a setter (imported by name) is OK when it is
      - outside any test body (top level, describe body, beforeAll/afterAll): the whole file shares one value, or
      - inside beforeEach/afterEach: that IS the reset, or
      - the file resets the same setter in beforeEach/afterEach (any describe), or
      - inside a `try` whose `finally` calls the same setter.
      Otherwise it is reported as `file:line setter`.
   Usage: node scripts/check-setter-reset.mjs [--all] [--json]  (exit 1 on a leak; --all also lists the hand-written restores) */
import ts from 'typescript';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const walk = (dir, out = []) => {
  for (const n of readdirSync(dir)) {
    if (n === 'node_modules' || n.startsWith('.')) continue;
    const p = join(dir, n);
    const s = statSync(p);
    if (s.isDirectory()) walk(p, out);
    else if (/\.ts$/.test(n) && !/\.d\.ts$/.test(n)) out.push(p);
  }
  return out;
};
const parse = (p) => ts.createSourceFile(p, readFileSync(p, 'utf8'), ts.ScriptTarget.Latest, true);

/** setter name -> list of source files (relative) that export it as a global setter */
export function findGlobalSetters(root = ROOT) {
  const out = new Map();
  for (const dir of ['shared', 'server', 'client/src']) {
    let files = [];
    try { files = walk(join(root, dir)); } catch { continue; }
    for (const f of files) {
      const src = readFileSync(f, 'utf8');
      if (!/export function set[A-Z]/.test(src)) continue;
      const sf = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true);
      const lets = new Set();
      const tops = new Set(); // every top-level let/const: a write to one of its fields is module state too
      for (const st of sf.statements) {
        if (!ts.isVariableStatement(st)) continue;
        for (const d of st.declarationList.declarations) {
          if (!ts.isIdentifier(d.name)) continue;
          tops.add(d.name.text);
          if (st.declarationList.flags & ts.NodeFlags.Let) lets.add(d.name.text);
        }
      }
      if (!tops.size) continue;
      for (const st of sf.statements) {
        if (!ts.isFunctionDeclaration(st) || !st.name || !/^set[A-Z]/.test(st.name.text) || !st.body) continue;
        if (!st.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) continue;
        const shadow = new Set(st.parameters.map((p) => (ts.isIdentifier(p.name) ? p.name.text : '')));
        let hit = false;
        const rootOf = (e) => { while (ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e)) e = e.expression; return e; };
        const isTopField = (e) => (ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e)) &&
          ts.isIdentifier(rootOf(e)) && tops.has(rootOf(e).text) && !shadow.has(rootOf(e).text);
        const visit = (n) => {
          if (hit) return;
          if (ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
            n.operatorToken.kind <= ts.SyntaxKind.LastAssignment && ts.isIdentifier(n.left) &&
            lets.has(n.left.text) && !shadow.has(n.left.text)) hit = true;
          else if (ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
            n.operatorToken.kind <= ts.SyntaxKind.LastAssignment && isTopField(n.left)) hit = true;
          else if ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && ts.isIdentifier(n.operand) &&
            (n.operator === ts.SyntaxKind.PlusPlusToken || n.operator === ts.SyntaxKind.MinusMinusToken) &&
            lets.has(n.operand.text)) hit = true;
          ts.forEachChild(n, visit);
        };
        visit(st.body);
        if (hit) {
          const rel = relative(root, f).replace(/\\/g, '/');
          out.set(st.name.text, [...(out.get(st.name.text) || []), rel]);
        }
      }
    }
  }
  return out;
}

const calleeName = (n) => (ts.isCallExpression(n) && ts.isIdentifier(n.expression) ? n.expression.text : '');
const TESTS = new Set(['it', 'test']);
const EACH = new Set(['beforeEach', 'afterEach']);

/** findings for one test file: [{ line, setter, kind: 'leak' | 'manual' }]
    leak   — set inside a test and never set again in it: the next test (shuffled) inherits the value. Fails.
    manual — set again later in the same test body (a hand-written restore): safe while the test passes, leaks after a failed
             assertion and hides the real failure behind cascades. Reported, does not fail. */
export function checkTestFile(path, setters) {
  const sf = parse(path);
  const local = new Map(); // local name -> global setter name
  const imported = new Set(); // every imported value binding: `Imp.field = v` in a test is module state too
  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st) || !st.importClause || st.importClause.isTypeOnly) continue;
    const ic = st.importClause;
    if (ic.name) imported.add(ic.name.text);
    if (ic.namedBindings && ts.isNamespaceImport(ic.namedBindings)) imported.add(ic.namedBindings.name.text);
    if (!ic.namedBindings || !ts.isNamedImports(ic.namedBindings)) continue;
    for (const el of ic.namedBindings.elements) {
      if (el.isTypeOnly) continue;
      const orig = (el.propertyName || el.name).text;
      imported.add(el.name.text);
      if (setters.has(orig)) local.set(el.name.text, orig);
    }
  }
  if (!imported.size) return [];
  const importedField = (e) => {
    if (!ts.isPropertyAccessExpression(e) && !ts.isElementAccessExpression(e)) return '';
    let r = e;
    while (ts.isPropertyAccessExpression(r) || ts.isElementAccessExpression(r)) r = r.expression;
    return ts.isIdentifier(r) && imported.has(r.text) && !local.has(r.text) ? e.getText(sf) : '';
  };
  /** the module state a node changes, by name: `setX()` or `Imp.field` (assigned or deleted); '' for none.
      `arr.length = 0` is a clear, i.e. a reset by itself, not a change to restore. */
  const nameOf = (n) => {
    const c = calleeName(n);
    if (local.has(c)) return local.get(c) + '()';
    if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
      if (ts.isPropertyAccessExpression(n.left) && n.left.name.text === 'length' && n.right.getText(sf) === '0') return '';
      return importedField(n.left);
    }
    if (ts.isDeleteExpression(n)) return importedField(n.expression);
    return '';
  };
  const namesIn = (node) => {
    const out = new Set();
    const scan = (m) => { const x = nameOf(m); if (x) out.add(x); ts.forEachChild(m, scan); };
    if (node) scan(node);
    return out;
  };
  const testBody = (call) => {
    const fn = [...call.arguments].reverse().find((a) => ts.isArrowFunction(a) || ts.isFunctionExpression(a));
    return fn && ts.isBlock(fn.body) ? fn.body : null;
  };
  const resetInEach = new Set();
  const calls = []; // { name, line, test, body, ok, top }
  const visit = (n, ctx, test, guards) => {
    let nextCtx = ctx;
    let nextTest = test;
    if (ts.isCallExpression(n)) {
      let e = n.expression;
      while (ts.isCallExpression(e) || ts.isPropertyAccessExpression(e)) e = e.expression;
      const base = ts.isIdentifier(e) ? e.text : '';
      if (EACH.has(base) && ctx === 'file') nextCtx = 'each';
      else if (TESTS.has(base) && ctx === 'file') { nextCtx = 'test'; nextTest = n; }
    }
    const name = nameOf(n);
    if (name) {
      if (ctx === 'each') resetInEach.add(name);
      if (ctx === 'test') {
        // the statement that holds the change, to see whether it sits right in the test body
        let st = n;
        while (st.parent && !ts.isExpressionStatement(st)) st = st.parent; // `if (x) setX()` is not in the body itself
        calls.push({ name, line: sf.getLineAndCharacterOfPosition(n.getStart()).line + 1, test, ok: guards.some((g) => g.has(name)),
          top: st.parent === testBody(test) });
      }
    }
    if (ts.isTryStatement(n) && n.finallyBlock) {
      const g = namesIn(n.finallyBlock);
      visit(n.tryBlock, nextCtx, nextTest, [...guards, g]);
      if (n.catchClause) visit(n.catchClause, nextCtx, nextTest, guards);
      visit(n.finallyBlock, nextCtx, nextTest, [...guards, g]); // the finally IS the restore
      return;
    }
    // `x = on; try { … } finally { x = off; }`: the change right before a try that restores it is guarded too
    if (ts.isBlock(n) || ts.isSourceFile(n)) {
      const sts = n.statements;
      sts.forEach((s, i) => {
        const next = sts[i + 1];
        const g = next && ts.isTryStatement(next) && next.finallyBlock ? [...guards, namesIn(next.finallyBlock)] : guards;
        visit(s, nextCtx, nextTest, g);
      });
      return;
    }
    ts.forEachChild(n, (c) => visit(c, nextCtx, nextTest, guards));
  };
  visit(sf, 'file', null, []);
  const out = [];
  for (const c of calls) {
    if (c.ok || resetInEach.has(c.name)) continue;
    const same = calls.filter((x) => x.test === c.test && x.name === c.name);
    const last = same[same.length - 1];
    const kind = same.length >= 2 && last.top ? 'manual' : 'leak';
    out.push({ line: c.line, setter: c.name, kind });
  }
  return out;
}

export function scan(root = ROOT) {
  const setters = findGlobalSetters(root);
  const findings = [];
  for (const f of walk(join(root, 'tests')).filter((p) => /\.test\.ts$/.test(p))) {
    for (const x of checkTestFile(f, setters)) findings.push({ file: relative(root, f).replace(/\\/g, '/'), ...x });
  }
  return { setters, findings };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { setters, findings } = scan();
  const leaks = findings.filter((x) => x.kind === 'leak');
  if (process.argv.includes('--json')) console.log(JSON.stringify({ setters: [...setters.keys()].sort(), findings }, null, 1));
  else {
    console.log(`setter guard: ${setters.size} global setters; ${leaks.length} leaks, ${findings.length - leaks.length} hand-written restores`);
    for (const x of findings) {
      if (x.kind === 'manual' && !process.argv.includes('--all')) continue; // the vitest guard keeps them to a reviewed list
      console.log(`  ${x.kind === 'leak' ? 'LEAK  ' : 'manual'} ${x.file}:${x.line} ${x.setter} — reset it in beforeEach/afterEach or try/finally`);
    }
  }
  process.exit(leaks.length ? 1 : 0);
}
