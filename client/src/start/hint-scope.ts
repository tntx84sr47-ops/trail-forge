/**
 * LEAD S-e17e9e9 + S-052cb51 — one-time hints belong to a person, not to the phone.
 *
 * Every one-time hint (first fight, amber reticle, where is the sling, take-turns tip, dusk hint, bolder danger zones,
 * seen cutscenes) keeps its own device key in localStorage, written by its own module. When Dad and the daughter share one
 * phone, the hint the father already saw was never shown to her. Rather than change every hint module, the keys are swapped
 * when a device profile starts: the current values are filed under the profile that owned them (`tf.p.<id>.hints`), then the
 * new profile's own values are put back (or the keys cleared for a person who saw nothing yet).
 *
 * The same small map travels inside the profile export code (TFP1, field `h`), so a profile moved to a new phone does not
 * repeat what it already learned. Pure except for the store passed in (localStorage in the game, a Map in tests).
 */
import type { StorageLike } from './profiles.ts';

/** Every device key that only says "this person has already seen that". Not settings, not saves. */
export const HINT_KEYS: readonly string[] = [
  'tf.b1.firstFightHint',
  'tf.b1.amberHint',
  'tf.b1.slingWhere',
  'tf.tip.turn.n',
  'tf.b1.duskHint.n',
  'tf.b1.boldZones',
  'tf.b1.firstFightAid', // ==== COMBAT ==== S-a9f217c bold danger zones in the first fight
  'tf.b1.firstFightAid.hc', // ==== COMBAT ==== S-f4b6f34 the first Hardcore fight is bold again
  'tf.b1.firstFightHint.hc', // ==== COMBAT ==== S-1f4a94a the Hardcore controls card once per person
  'tf.b1.jacCheer', // ==== COMBAT ==== S-cefbbfb Jacqueline cheers on a person's first big calm
  'tf.b1.ringTapped', // ==== COMBAT ==== S-53cbdc9 the boss ring stops pulsing once a person has tapped it
  'tf.cutscenes.seen',
  'tf.ride.hint', // ==== GROK ==== one-time "tap Dismount to get off"
  'tf.ride.bigOff', // ==== GROK ==== the big Dismount has been used
  'tf.controls.seen', // ==== GROK ==== the controls card after the tutorial
  'tf.ride.toddlerOff', // ==== GROK ==== a toddler has gotten off the horse once
  'tf.cam.pinch', // ==== GROK ==== the first pinch has been explained
  'tf.cine.mount', // ==== GROK ==== the first-mount fly has played
  'tf.cine.camp', // ==== GROK ==== the camp-arrival fly has played
  'tf.cine.sunset', // ==== GROK ==== the sunset fly has played
  'tf.b1.lastTry', // S-fb5ceb8: «vs your last try» compares with THIS person's time, and the parent reset clears it for a new child
];
const OWNER_KEY = 'tf.hints.owner';
const boxKey = (id: string): string => `tf.p.${id}.hints`;

export type HintMap = Record<string, string>;

function readBox(store: StorageLike, id: string): HintMap {
  try {
    const j = JSON.parse(store.getItem(boxKey(id)) ?? '{}') as unknown;
    return cleanHints(j);
  } catch {
    return {};
  }
}

/** Only known keys with short string values (an imported code is untrusted). */
export function cleanHints(j: unknown): HintMap {
  const out: HintMap = {};
  if (!j || typeof j !== 'object') return out;
  for (const k of HINT_KEYS) {
    const v = (j as Record<string, unknown>)[k];
    if (typeof v === 'string' && v.length <= 4000) out[k] = v;
  }
  return out;
}

/** The hint values currently on the device keys. */
export function liveHints(store: StorageLike): HintMap {
  const out: HintMap = {};
  for (const k of HINT_KEYS) {
    const v = store.getItem(k);
    if (v !== null) out[k] = v;
  }
  return out;
}

/**
 * Make the device hint keys belong to `id`. The first profile ever started on a phone inherits what is on the keys
 * (it is almost always the person who used the phone before profiles existed). Returns true when the keys changed hands.
 */
export function useHintsOf(store: StorageLike, id: string | null | undefined): boolean {
  if (!id) return false;
  try {
    const owner = store.getItem(OWNER_KEY);
    if (owner === id) return false;
    if (owner) store.setItem(boxKey(owner), JSON.stringify(liveHints(store)));
    const mine = owner ? readBox(store, id) : { ...liveHints(store), ...readBox(store, id) };
    for (const k of HINT_KEYS) {
      if (mine[k] !== undefined) store.setItem(k, mine[k]!);
      else store.removeItem(k);
    }
    store.setItem(OWNER_KEY, id);
    return true;
  } catch {
    return false; // blocked storage: hints stay per device, as before
  }
}

/** What `id` has seen: the live keys when it owns them, its box otherwise (for the export code). */
export function hintsOf(store: StorageLike, id: string): HintMap {
  try {
    return store.getItem(OWNER_KEY) === id ? liveHints(store) : readBox(store, id);
  } catch {
    return {};
  }
}

/** An imported profile brings what it has seen: file it in its box (applied when it starts). */
export function adoptHints(store: StorageLike, id: string, h: unknown): void {
  const clean = cleanHints(h);
  if (!Object.keys(clean).length) return;
  try {
    store.setItem(boxKey(id), JSON.stringify({ ...readBox(store, id), ...clean }));
  } catch {
    /* blocked storage */
  }
}
