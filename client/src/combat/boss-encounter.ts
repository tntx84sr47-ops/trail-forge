/**
 * B1 K11 — boss encounter rules (pure: no three.js, no DOM, no audio; the root vitest imports it).
 *
 * - Boss music: which boss's phase music should play for this phone. It starts within MUSIC_ON_R of an active boss,
 *   keeps playing to MUSIC_OFF_R (hysteresis, so walking at the edge does not flicker), follows the phase and stops
 *   when the boss is calmed / defeated / gone. The tracks are the existing A3 `boss_<id>_music_1..3`, played through
 *   client/src/audio/a3-music.ts `BossMusic` (written for B1, never called before K11).
 * - Name card: the first time this phone meets a boss (per boss id, per session), a RU/EN title line.
 * - Entrance roar: the first time a met boss turns to approach, it rears up (the motion's phase pose) for ROAR_SEC.
 */
export const MUSIC_ON_R = 35;
export const MUSIC_OFF_R = 50;
export const ROAR_SEC = 0.9;

/** For tests / e2e (`__tfB1.encounter`). */
export const encounterStats = { cards: 0, lastCard: '', roars: 0, music: '', musicChanges: 0, dizzyCalls: 0, lastDizzy: '', intros: 0, lastIntro: '', hitStars: 0 };

export interface EncounterBoss {
  uid: string;
  id: string;
  x: number;
  z: number;
  mode: string;
  phase: number;
}

/** Bosses that are no longer a fight: their music stops (the victory / calm sound plays instead). */
export const quiet = (mode: string): boolean => mode === 'calmed' || mode === 'defeated';

export interface MusicPick {
  uid: string;
  id: string;
  phase: 1 | 2 | 3;
}

/** The boss whose music should play now (null: none). `current` is the uid playing so far. */
export function pickMusic(bosses: readonly EncounterBoss[], me: { x: number; z: number }, current: string | null): MusicPick | null {
  const pick = (b: EncounterBoss): MusicPick => ({ uid: b.uid, id: b.id, phase: (b.phase >= 3 ? 3 : b.phase >= 2 ? 2 : 1) as 1 | 2 | 3 });
  if (current) {
    const b = bosses.find((x) => x.uid === current);
    if (b && !quiet(b.mode) && Math.hypot(b.x - me.x, b.z - me.z) <= MUSIC_OFF_R) return pick(b);
  }
  let best: EncounterBoss | null = null;
  let bd = MUSIC_ON_R;
  for (const b of bosses) {
    if (quiet(b.mode)) continue;
    const d = Math.hypot(b.x - me.x, b.z - me.z);
    if (d <= bd) {
      bd = d;
      best = b;
    }
  }
  return best ? pick(best) : null;
}

/** Title-card names (RU / EN), from the story canon (journal, q1 names). */
export const BOSS_TITLES: Readonly<Record<string, readonly [string, string]>> = {
  boss_il: ['Ил, старый сом', 'Il, the old catfish'],
  boss_tinnik: ['Тинник, хозяин тины', 'Tinnik, keeper of the mud'],
  boss_breakwood: ['Дух Бурелома', 'The Breakwood spirit'],
  boss_thorn_queen: ['Королева Шипов', 'The Thorn Queen'],
  boss_murk_guardian: ['Страж Хмари', 'The Murk Guardian'],
  boss_artel_golem: ['Голем Артели', 'The Crew golem'],
  boss_python_king: ['Король питонов', 'The Python King'],
  boss_hermit_crab: ['Краб-отшельник', 'The hermit crab'],
  boss_captain_soot: ['Капитан Сажа', 'Captain Soot'],
  boss_soot_murk: ['Сажа и Морок', 'Soot and the Murk'],
  boss_dark_deer: ['Тёмный олень', 'The dark deer'],
  boss_squall: ['Шквал', 'Squall'],
  boss_white_elk: ['Белый олень', 'The White Elk'],
  boss_mirror_keeper: ['Хранитель Зеркал', 'The Mirror Keeper'],
  boss_lost_lights_turtle: ['Черепаха потерянных огней', 'The Lost Lights Turtle'],
};

/**
 * The title line for a first meeting. Family / Classic say what to do (calm), Hardcore only names the boss —
 * the game never asks a child to fight.
 */
export function titleLine(id: string, ru: boolean, gentle: boolean, tier = 0): string {
  const t = BOSS_TITLES[id];
  // S-73dcffc: a rematch says its tier, so a longer fight is expected ("Tinnik · rematch 2")
  const name = (t ? (ru ? t[0] : t[1]) : id) + (tier > 0 ? (ru ? ` · реванш ${tier}` : ` · rematch ${tier}`) : '');
  if (!gentle) return name;
  return ru ? `${name} — успокой его вместе` : `${name} — calm it together`;
}

/**
 * Per-phone encounter memory: which bosses this phone has met (name card shown) and which still owe their entrance
 * roar. `step` returns what to show this frame; pure apart from its own sets.
 */
export class Encounters {
  private readonly met = new Set<string>();
  private readonly roared = new Set<string>();
  private readonly roar = new Map<string, number>();
  private readonly starts = new Set<string>();

  /** Call once per boss per frame. Returns the boss id to announce now (name card), else null. */
  meet(b: EncounterBoss, me: { x: number; z: number }): string | null {
    if (this.met.has(b.id) || quiet(b.mode)) return null;
    if (Math.hypot(b.x - me.x, b.z - me.z) > MUSIC_ON_R) return null;
    this.met.add(b.id);
    return b.id;
  }

  /** The mode the body motion should play: 'phase' (rear-up roar) during the entrance, else the boss's own mode. */
  motionMode(b: EncounterBoss, dt: number): string {
    let left = this.roar.get(b.uid);
    if (left === undefined && this.met.has(b.id) && !this.roared.has(b.uid) && b.mode === 'approach') {
      this.roared.add(b.uid);
      this.starts.add(b.uid);
      left = ROAR_SEC;
    }
    if (left === undefined) return b.mode;
    left -= dt;
    if (left <= 0 || b.mode !== 'approach') {
      this.roar.delete(b.uid);
      return b.mode;
    }
    this.roar.set(b.uid, left);
    return 'phase';
  }

  /** True once, on the frame the entrance roar starts (to play the boss's existing phase-change sound). */
  takeRoarStart(uid: string): boolean {
    return this.starts.delete(uid);
  }

  /** Forget bosses that left (their uid can come back as a new spawn). */
  keep(alive: ReadonlySet<string>): void {
    for (const uid of this.roar.keys()) if (!alive.has(uid)) this.roar.delete(uid);
  }
}

/** S-42f44e9: seconds between two «dizzy — now!» calls for one boss. */
export const DIZZY_GAP = 6;

/**
 * S-42f44e9 — Family / Classic: when a boss turns dizzy the top line says «Тинник: голова кружится — давай, сейчас!» /
 * "Tinnik: dizzy — now!" (the short name, before the comma; the "name: …" form needs no RU gender agreement).
 */
export function dizzyLine(id: string, ru: boolean): string {
  const t = BOSS_TITLES[id];
  const name = (t ? (ru ? t[0] : t[1]) : id).split(',')[0]!;
  return ru ? `${name}: голова кружится — давай, сейчас!` : `${name}: dizzy — now!`;
}

/** S-42f44e9: says it on the step into dizzy, at most once per DIZZY_GAP s per boss. */
export class DizzyCalls {
  private now = 0;
  private readonly last = new Map<string, number>();
  private readonly was = new Set<string>();

  /** Once per frame. */
  tick(dt: number): void {
    this.now += dt;
  }

  /** Per boss per frame: true when the call should be said now. `blocked` (the top line is busy) defers it while it lasts. */
  call(uid: string, dizzy: boolean, blocked = false): boolean {
    if (!dizzy) {
      this.was.delete(uid);
      return false;
    }
    if (this.was.has(uid) || blocked) return false;
    this.was.add(uid);
    const l = this.last.get(uid);
    if (l !== undefined && this.now - l < DIZZY_GAP) return false;
    this.last.set(uid, this.now);
    return true;
  }

  keep(alive: ReadonlySet<string>): void {
    for (const uid of this.last.keys()) if (!alive.has(uid)) this.last.delete(uid);
    for (const uid of this.was) if (!alive.has(uid)) this.was.delete(uid);
  }
}

/**
 * S-317cbf1 — a second line after the name card for bosses whose rule is not guessable. The Murk Guardian
 * (shared/combat/boss-murk-guardian.ts) is shielded by its mist unless two lights are on it: a solo Hardcore player
 * used to chip at ×0.5 for minutes. Same line in every mode (Family is shielded harder, ×0.1).
 */
export const INTRO_HINTS: Readonly<Record<string, readonly [string, string]>> = {
  boss_murk_guardian: [
    'Страж боится света: нужно два огня — твой фонарь рядом и зажжённая жаровня (постой у неё 2 с) или фонарь друга',
    "It fears light: two lights are needed — your lantern close by plus a lit brazier (stand by it 2 s) or a friend's lantern",
  ],
  // S-d037c76: the two puzzle bosses (no attacks; tools do nothing) — boss-mirror-keeper.ts / boss-lost-lights-turtle.ts
  boss_mirror_keeper: [
    'Оружие не нужно: постой у каждого из трёх зеркал 2 с — свет успокоит Хранителя, все три сразу вдвое быстрее',
    'No weapons needed: stand 2 s at each of the three mirrors — all three lit calm the Keeper twice as fast',
  ],
  boss_lost_lights_turtle: [
    'Оружие не нужно: найди пять потерянных огоньков (постой на огоньке 1 с) и принеси каждый поближе к Черепахе',
    'No weapons needed: find the five lost lights (stand on one for 1 s) and bring each close to the Turtle',
  ],
};

export function introHint(id: string, ru: boolean): string | null {
  const h = INTRO_HINTS[id];
  return h ? (ru ? h[0] : h[1]) : null;
}

/**
 * S-13a1ddc — the finish banner counts the hits the team landed while the boss was dizzy (Family / Classic: a boss is
 * dizzy only there): «Успокоили: Тинник · попаданий, пока кружилась голова: 7» / "Calmed: Tinnik · hits while dizzy: 7".
 * Nothing when there were none.
 */
export class DizzyHits {
  private readonly n = new Map<string, number>();
  private readonly dizzy = new Set<string>();

  /** S-a94c516: hits in the current dizzy spell (a small star each over the boss), from 0 at each new spell. */
  private readonly spellN = new Map<string, number>();

  setDizzy(uid: string, on: boolean): void {
    if (on && !this.dizzy.has(uid)) this.spellN.set(uid, 0);
    if (!on) this.spellN.delete(uid);
    if (on) this.dizzy.add(uid);
    else this.dizzy.delete(uid);
  }

  /** A `boss hit` event. */
  hit(uid: string): void {
    if (!this.dizzy.has(uid)) return;
    this.n.set(uid, (this.n.get(uid) ?? 0) + 1);
    this.spellN.set(uid, (this.spellN.get(uid) ?? 0) + 1);
    encounterStats.hitStars++;
  }

  /** S-a94c516: hits landed in this dizzy spell (0 when not dizzy). */
  spell(uid: string): number {
    return this.spellN.get(uid) ?? 0;
  }

  count(uid: string): number {
    return this.n.get(uid) ?? 0;
  }

  line(uid: string, ru: boolean): string {
    const k = this.count(uid);
    if (k <= 0) return '';
    return ru ? ` · попаданий, пока кружилась голова: ${k}` : ` · hits while dizzy: ${k}`;
  }

  keep(alive: ReadonlySet<string>): void {
    for (const uid of this.n.keys()) if (!alive.has(uid)) this.n.delete(uid);
    for (const uid of this.dizzy) if (!alive.has(uid)) this.dizzy.delete(uid);
    for (const uid of this.spellN.keys()) if (!alive.has(uid)) this.spellN.delete(uid);
  }
}

/** S-5ca9817: how far a boss is calmed, 0..1 (1 − bar / barMax), for the ring on its top-line card. */
export const calmShare = (b: { bar: number; barMax: number }): number => (b.barMax > 0 ? Math.min(1, Math.max(0, 1 - b.bar / b.barMax)) : 0);

/** S-79ec6c1: how many rematch pips in the boss meter ring (tier 0 = none; at most the shared max tier, 3). */
export const tierPips = (tier: number | undefined): number => Math.max(0, Math.min(3, Math.floor(tier ?? 0)));
