/**
 * C-B1f — a creature waiting its turn (rules flag `wt`, C-B1e) now and then makes a soft sound from its OWN existing
 * voice set (no new sound): a wolf breathes heavily (Family) or growls low (Hardcore; the growl is a restricted voice,
 * so the A3 player never lets it play in Family anyway), a boar snorts, an artel thug rattles his gear.
 * Pure scheduling (no three, no audio): mob-render calls `tick` every frame and plays what it returns, softly.
 * Anti-spam: the first sound comes 0.6–1.6 s after a creature starts waiting, then every 4–7 s; across the whole
 * pack at most one waiting sound per GAP seconds.
 */
export const WAIT_VOICE: Record<string, { family: string; hardcore: string }> = {
  touched_wolf: { family: 'touched_wolf_breath', hardcore: 'touched_wolf_growl' },
  touched_boar: { family: 'touched_boar_snort', hardcore: 'touched_boar_snort' },
  artel_thug: { family: 'artel_thug_gear', hardcore: 'artel_thug_gear' },
  // C-B1i: the melee pack mobs, each with its own existing sound
  mist_wisp: { family: 'mist_wisp_breath', hardcore: 'mist_wisp_breath' },
  murk_slug: { family: 'murk_slug_slurp', hardcore: 'murk_slug_slurp' },
  touched_raven: { family: 'touched_raven_caw', hardcore: 'touched_raven_caw' },
  touched_raccoon: { family: 'touched_raccoon_chitter', hardcore: 'touched_raccoon_chitter' },
  cave_bat: { family: 'cave_bat_click', hardcore: 'cave_bat_click' },
  ore_beetle: { family: 'ore_beetle_chirrup', hardcore: 'ore_beetle_chirrup' },
  harvestman_spider: { family: 'harvestman_spider_feet', hardcore: 'harvestman_spider_feet' },
  artel_scout: { family: 'artel_scout_gear', hardcore: 'artel_scout_gear' },
};
/** Volume of a waiting sound relative to the voice's own gain. */
export const WAIT_GAIN = 0.55;
/** Seconds between any two waiting sounds of the whole pack. */
export const GAP = 1.4;
export const FIRST = [0.6, 1.6] as const;
export const AGAIN = [4, 7] as const;

export const waitVoiceStats = { played: 0, waiting: 0 };

export interface WaitMob {
  uid: string;
  id: string;
  x: number;
  z: number;
  wt?: 1;
}

export interface WaitCue {
  uid: string;
  id: string;
  x: number;
  z: number;
}

export class WaitVoices {
  private readonly due = new Map<string, number>();
  private gap = 0;

  private readonly rnd: () => number;

  constructor(rnd: () => number = Math.random) {
    this.rnd = rnd;
  }

  /** One frame: which waiting creatures make their sound now (0 or 1 cue). */
  tick(mobs: readonly WaitMob[], dt: number, gentle: boolean): WaitCue[] {
    this.gap = Math.max(0, this.gap - dt);
    const seen = new Set<string>();
    const out: WaitCue[] = [];
    for (const m of mobs) {
      const voice = WAIT_VOICE[m.id];
      if (!m.wt || !voice) continue;
      seen.add(m.uid);
      let t = this.due.get(m.uid);
      if (t === undefined) t = FIRST[0] + this.rnd() * (FIRST[1] - FIRST[0]);
      t -= dt;
      if (t <= 0 && this.gap <= 0 && !out.length) {
        out.push({ uid: m.uid, id: gentle ? voice.family : voice.hardcore, x: m.x, z: m.z });
        this.gap = GAP;
        t = AGAIN[0] + this.rnd() * (AGAIN[1] - AGAIN[0]);
        waitVoiceStats.played++;
      }
      this.due.set(m.uid, Math.max(t, -1)); // a blocked cue stays due (fires when the pack gap allows)
    }
    for (const uid of this.due.keys()) if (!seen.has(uid)) this.due.delete(uid);
    waitVoiceStats.waiting = seen.size;
    return out;
  }
}
