/**
 * WORLD M1c — web Golden capture mode: `?golden=1&cp=camp|river|market&preset=day|night|rain[&back=m][&turn=1]`.
 *
 * This sets up the Golden Scene (shared/world/golden-scene.ts, godot/docs/GOLDEN-SCENE.md) in the web game, so a web
 * capture can be matched with a native one:
 *  - world v2, seed 42 (main.ts picks v2 when `golden` is in the URL; the player's last-played world is not changed);
 *  - Lakeside's finished buildings and its stable are LOADED from the export godot/data/golden-v2-s42.json. Nothing is
 *    regrown: a regrow in the live game puts buildings at other positions, because the sim has already used its
 *    random numbers;
 *  - the preset's time of day and weather are pinned every frame;
 *  - the hero stands `back` metres behind the checkpoint (default 6; negative = in front), facing its heading
 *    (`turn=1`: facing back the other way, e.g. from beyond the Lakeside stable toward the market).
 * Like `?bench`, this is a capture session: no save is restored and nothing is autosaved (render/bench.ts
 * benchRequested), so a family world is never touched.
 */
import type { GameState } from '@shared/index.ts';
import type { VillageBuilding, VillageBuildingType } from '@shared/villages/types.ts';
import { stables } from '@shared/world/stables.ts';
import { STABLE_CAP_DEFAULT } from '@shared/world/horse-life.ts';
import { goldenBenchSpots } from '@shared/world/golden-scene.ts';

type CpId = 'camp' | 'river' | 'market';
type PresetId = 'day' | 'night' | 'rain';

interface GoldenFile {
  contract: { seed: number; worldV: number; villageId: string; presets: Record<PresetId, { timeOfDay: number; weather: GameState['weather'] }> };
  checkpoints: { id: CpId; x: number; z: number; heading: number }[];
  village: { id: string; buildings: { type: string; x: number; z: number; rot: number }[] };
  stable: { x: number; z: number; yaw: number };
}

interface GoldenGame {
  state: GameState;
  heightAt(x: number, z: number): number;
  command(c: { type: 'look'; yaw: number; pitch: number }): void;
}

export interface GoldenStatus {
  ready: boolean;
  cp: CpId;
  preset: PresetId;
  buildings: number;
  stable: boolean;
  error?: string;
}

let loaded: GoldenFile | null = null;

/** M1d: the Golden bench spots once the export is loaded and Lakeside is in place (null before; bench.ts waits). */
export function goldenSpots(): ReturnType<typeof goldenBenchSpots> | null {
  return loaded ? goldenBenchSpots(loaded.checkpoints) : null;
}

export function goldenRequested(search = location.search): boolean {
  return new URLSearchParams(search).has('golden');
}

/** URL → checkpoint, preset and stand-back distance (unknown values fall back to market / day / 6 m). */
export function goldenParams(search: string): { cp: CpId; preset: PresetId; back: number; turn: boolean } {
  const q = new URLSearchParams(search);
  const cp = q.get('cp');
  const preset = q.get('preset');
  const back = Number(q.get('back'));
  return {
    cp: cp === 'camp' || cp === 'river' || cp === 'market' ? cp : 'market',
    preset: preset === 'night' || preset === 'rain' ? preset : 'day',
    back: Number.isFinite(back) && q.has('back') ? Math.max(-40, Math.min(40, back)) : 6,
    turn: q.get('turn') === '1',
  };
}

/** Put the exported Lakeside (finished buildings + stable) into the state. Pure on the state: also used by tests. */
export function loadGoldenVillage(state: GameState, g: GoldenFile): number {
  const v = state.villages.find((q) => q.id === g.village.id);
  if (!v) return 0;
  const hpOf = (type: string) => v.buildings.find((b) => b.type === type) ?? null;
  v.buildings = g.village.buildings.map((b, i): VillageBuilding => {
    const like = hpOf(b.type);
    return {
      id: `golden${i}`,
      type: b.type as VillageBuildingType,
      level: 1,
      x: b.x,
      z: b.z,
      rot: b.rot,
      hp: like?.maxHp ?? 1000,
      maxHp: like?.maxHp ?? 1000,
      stage: 'done',
      progress: 1,
      ...(b.type === 'hearth' ? { landmark: true } : {}),
    };
  });
  v.project = null;
  const list = stables(state);
  if (!list.some((s) => s.villageId === v.id)) list.push({ id: `stable:${v.id}`, villageId: v.id, x: g.stable.x, z: g.stable.z, yaw: g.stable.yaw, cap: STABLE_CAP_DEFAULT, owed: 0 });
  return v.buildings.length;
}

/** Load the export, set the scene up and keep the preset pinned. Status in `window.__tfGolden`. */
export async function applyGolden(getGame: () => GoldenGame, search = location.search): Promise<GoldenStatus> {
  const p = goldenParams(search);
  const status: GoldenStatus = { ready: false, cp: p.cp, preset: p.preset, buildings: 0, stable: false };
  (window as unknown as { __tfGolden: GoldenStatus }).__tfGolden = status;
  try {
    const g = (await import('../../../../godot/data/golden-v2-s42.json')).default as unknown as GoldenFile;
    const game = getGame();
    const st = game.state;
    if (st.worldV !== g.contract.worldV || st.seed !== g.contract.seed) throw new Error(`world v${st.worldV} seed ${st.seed} is not the golden world`);
    status.buildings = loadGoldenVillage(st, g);
    status.stable = stables(st).some((s) => s.villageId === g.village.id);
    const cp = g.checkpoints.find((c) => c.id === p.cp)!;
    const x = cp.x - Math.sin(cp.heading) * p.back;
    const z = cp.z - Math.cos(cp.heading) * p.back;
    Object.assign(st.player.position, { x, y: game.heightAt(x, z) + 1, z });
    if (st.player.velocity) Object.assign(st.player.velocity, { x: 0, y: 0, z: 0 });
    game.command({ type: 'look', yaw: cp.heading + (p.turn ? Math.PI : 0), pitch: -0.05 });
    loaded = g;
    // with ?bench the bench pins its own light (noon, clear) and moves hero + camera itself
    if (new URLSearchParams(search).has('bench')) {
      status.ready = true;
      return status;
    }
    const preset = g.contract.presets[p.preset];
    const pin = () => {
      const s = getGame().state;
      s.timeOfDay = preset.timeOfDay;
      s.weather = preset.weather;
      requestAnimationFrame(pin);
    };
    pin();
    status.ready = true;
  } catch (e) {
    status.error = String((e as Error)?.message ?? e);
  }
  return status;
}
