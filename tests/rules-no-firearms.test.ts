/* L3 RULES AUDIT, rule 3 (CLAUDE.md, owner): no gunpowder or firearms anywhere — melee, bows, crossbows, slings, blowpipe,
   nets only. tests/b1-no-firearms.test.ts already scans the player-read i18n texts; this file widens it to everything else:
   every string and key in data (all .json files), every shipped file name, the audio event names, and the icon pictures.
   The only allowed leftovers are the two LEGACY ids `dart_rifle` (reads "Sleep-dart blowpipe") and `net_gun` ("Throwing net"),
   kept so old saves load. Their old painted PNGs showed a rifle and a pistol: they are now renders of the blowpipe / net SVGs and the test pins that the old pictures never return. */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, basename } from 'node:path';
import { createHash } from 'node:crypto';

const ROOT = join(__dirname, '..');
const GUN_EN = /\b(rifles?|guns?|pistols?|muskets?|shotguns?|revolvers?|gunpowder|gunshots?|firearms?|bullets?|blunderbuss|arquebus|flintlock|grenades?|handguns?)\b|(?:^|[_\-/.])(?:rifle|gun|pistol|musket|shotgun|revolver|gunpowder|firearm|bullet|grenade)(?:[_\-/.]|$)/i;
const GUN_RU = /(ружь|ружей|пистолет|винтовк|мушкет|револьвер|порох|пул[яиюе]\b|огнестрел|гранат|дробовик|автомат\b)/i;
const isGun = (s: string) => GUN_EN.test(s) || GUN_RU.test(s);
const LEGACY = /^(dart_rifle|net_gun)$/;
/** Keys whose text is developer commentary (a rule statement such as "no gunpowder" is allowed there). */
const COMMENT_KEYS = new Set(['_doc', 'doc', 'notes', 'note', 'comment', '_comment', 'license', 'source', 'blob']);
/** A rule statement ("No quest reward is ... gunpowder") is not a gun. */
const NEGATED = /\b(no|not|never|without|nor|none)\b/i;

function walk(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    if (['node_modules', '.git', 'dist', 'test-results', 'legacy', 'handoff'].includes(n)) continue;
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

function strings(v: unknown, key: string, path: string, out: { path: string; text: string }[]): void {
  if (typeof v === 'string') {
    if (!COMMENT_KEYS.has(key)) out.push({ path, text: v });
  } else if (Array.isArray(v)) v.forEach((x, i) => strings(x, key, `${path}[${i}]`, out));
  else if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
      out.push({ path: `${path}.${k} (key)`, text: k });
      strings(x, k, `${path}.${k}`, out);
    }
  }
}

describe('rules: no firearms in the data', () => {
  const files = walk(join(ROOT, 'data')).filter((f) => f.endsWith('.json'));
  it('scans a real amount of data', () => {
    expect(files.length).toBeGreaterThan(20);
  });
  it('no string or key in the data .json files names a firearm (except the two legacy ids and negated rule lines)', () => {
    const bad: string[] = [];
    for (const f of files) {
      const out: { path: string; text: string }[] = [];
      let json: unknown;
      try {
        json = JSON.parse(readFileSync(f, 'utf8'));
      } catch {
        continue; // not valid JSON (none today); a broken file fails elsewhere
      }
      strings(json, '', '', out);
      for (const { path, text } of out) {
        if (!isGun(text)) continue;
        const last = path.replace(/ \(key\)$/, '').split('.').pop()!.replace(/\[\d+\]$/, '');
        if (LEGACY.test(text) || LEGACY.test(last)) continue;
        if (NEGATED.test(text)) continue;
        bad.push(`${relative(ROOT, f)} ${path}: ${text.slice(0, 80)}`);
      }
    }
    expect(bad).toEqual([]);
  });
  it('no recipe or item uses gunpowder / powder as an ingredient or product', () => {
    const items = JSON.parse(readFileSync(join(ROOT, 'data/items.json'), 'utf8')) as { items: Record<string, unknown> };
    const recipes = JSON.parse(readFileSync(join(ROOT, 'data/recipes.json'), 'utf8'));
    expect(Object.keys(items.items).filter((id) => /powder|saltpet|nitre|niter|ammo_|bullet|cartridge/i.test(id))).toEqual([]);
    expect(JSON.stringify(recipes)).not.toMatch(/powder|saltpet|nitre|niter|cartridge|bullet/i);
  });
});

describe('rules: no firearms in shipped file names', () => {
  it("only the four legacy icon files carry a gun word", () => {
    const roots = ['client/public', 'client/src', 'shared', 'server', 'public', 'data', 'scripts', 'tests'].map((d) => join(ROOT, d)).filter(existsSync);
    const bad = roots
      .flatMap((r) => walk(r))
      .map((p) => relative(ROOT, p))
      .filter((p) => isGun(basename(p)) && !/^tests\/rules-no-firearms|^tests\/b1-no-firearms/.test(p))
      .filter((p) => !/^client\/public\/icons\/(dart_rifle|net_gun)\.(png|svg)$/.test(p));
    expect(bad).toEqual([]);
  });
});

describe('rules: no firearms in the sound events', () => {
  it('no audio module names a gunshot, bang or firearm sound', () => {
    const dir = join(ROOT, 'client/src/audio');
    const bad: string[] = [];
    for (const f of walk(dir).filter((p) => /\.(ts|json)$/.test(p))) {
      const lines = readFileSync(f, 'utf8').split('\n');
      lines.forEach((l, i) => {
        const code = l.replace(/\bdart_rifle\b|\bnet_gun\b/g, '');
        if (/\b(gunshot|gun_?shot|rifle_?shot|pistol|musket|firearm|gunfire|cannon_?fire|explosion)\b/i.test(code)) bad.push(`${relative(ROOT, f)}:${i + 1}: ${l.trim().slice(0, 100)}`);
      });
    }
    expect(bad).toEqual([]);
  });
});

describe('rules: the two legacy gun-looking pictures are never shown', () => {
  const gicon = readFileSync(join(ROOT, 'client/src/ui/gicon.ts'), 'utf8');
  const pngList = /const PNG = new Set\(\s*\(([\s\S]*?)\)\.split\(' '\)/.exec(gicon)?.[1] ?? '';
  const pngIds = new Set([...pngList.matchAll(/'([^']*)'/g)].flatMap((m) => m[1]!.trim().split(/\s+/)));

  it('gicon.ts could be parsed and lists painted PNG ids', () => {
    expect(pngIds.size).toBeGreaterThan(20);
    expect(pngIds.has('axe')).toBe(true);
  });
  it('dart_rifle and net_gun are NOT in the painted-PNG set (the SVG blowpipe / net is used)', () => {
    expect(pngIds.has('dart_rifle')).toBe(false);
    expect(pngIds.has('net_gun')).toBe(false);
  });
  it('no code loads icons/dart_rifle.png or icons/net_gun.png directly', () => {
    const bad = walk(join(ROOT, 'client/src'))
      .filter((p) => /\.(ts|css|html)$/.test(p))
      .filter((p) => /(dart_rifle|net_gun)\.png/.test(readFileSync(p, 'utf8')))
      .map((p) => relative(ROOT, p));
    expect(bad).toEqual([]);
  });
  it('the painted rifle / pistol pictures (found 2026-12-10, replaced by blowpipe / net renders) never come back', () => {
    const GUN_ART = new Set([
      'f596abec2008ffbf314bfb65c1f252251e622ccb271209f8ffc5c9f244d04218', // old icons/dart_rifle.png: a wooden rifle with a scope
      'c627e02db514715ef35d6006c9065d0b344c349fd5ee79208f8b9d93660eb146', // old icons/net_gun.png: a pistol with a net funnel
    ]);
    const bad = walk(join(ROOT, 'client/public'))
      .filter((p) => /\.png$/i.test(p))
      .filter((p) => GUN_ART.has(createHash('sha256').update(readFileSync(p)).digest('hex')))
      .map((p) => relative(ROOT, p));
    expect(bad).toEqual([]);
  });
  it('the SVG fallbacks exist for both', () => {
    for (const id of ['dart_rifle', 'net_gun']) expect(existsSync(join(ROOT, `client/public/icons/${id}.svg`)), id).toBe(true);
  });
});
