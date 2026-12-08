import type { Rng } from '../rng.ts';
import type { NpcState } from '../types.ts';
import type { VillageProfession, VillageState, VillageStock } from './types.ts';
import { emptyStock } from './types.ts';
import { WORLD_MAP } from '../world/map-data.ts';

export interface VillageBlueprint {
  id: string;
  name: { ru: string; en: string };
  cx: number;
  cz: number;
  radius: number;
  pop: number;
  stock: Partial<VillageStock>;
  seedBuildings: { type: VillageState['buildings'][0]['type']; stage: VillageState['buildings'][0]['stage'] }[];
}

export function villageBlueprints(camp: { x: number; z: number }, lake: { x: number; z: number }, worldV: 1 | 2 = 1): VillageBlueprint[] {
  const list = baseBlueprints(camp, lake);
  if (worldV !== 2) return list;
  // World v2: village centres come from data/world-map.json (T-25/T-36 A3), same ids and layouts; the v2 model levels a plateau there.
  const at = new Map(WORLD_MAP.villages.map((v) => [v.id, v]));
  return list.map((b) => {
    const v = at.get(b.id);
    return v ? { ...b, cx: v.centre[0], cz: v.centre[1] } : b;
  });
}

function baseBlueprints(camp: { x: number; z: number }, lake: { x: number; z: number }): VillageBlueprint[] {
  return [
    {
      id: 'lakeside',
      name: { ru: 'Озёрная', en: 'Lakeside' },
      cx: lake.x - 75,
      cz: lake.z + 8,
      radius: 28,
      pop: 10,
      stock: { wood: 24, stone: 12, fiber: 10, food: 40, hide: 4, tools: 2, goods: 3, coins: 20 },
      seedBuildings: [
        { type: 'hearth', stage: 'done' },
        { type: 'house', stage: 'done' },
        { type: 'house', stage: 'done' },
        { type: 'warehouse', stage: 'frame' },
        { type: 'field', stage: 'done' },
      ],
    },
    {
      id: 'meadow',
      name: { ru: 'Луговая', en: 'Meadow' },
      cx: camp.x + 48,
      cz: camp.z - 36,
      radius: 24,
      pop: 8,
      stock: { wood: 22, stone: 10, fiber: 14, food: 40, hide: 6, tools: 1, goods: 2, coins: 12 },
      seedBuildings: [
        { type: 'hearth', stage: 'done' },
        { type: 'house', stage: 'done' },
        { type: 'house', stage: 'done' },
        { type: 'field', stage: 'done' },
        { type: 'warehouse', stage: 'foundation' },
      ],
    },
    {
      id: 'ridge',
      name: { ru: 'Хребет', en: 'Ridge' },
      cx: camp.x - 62,
      cz: camp.z + 44,
      radius: 22,
      pop: 7,
      stock: { wood: 36, stone: 20, fiber: 10, food: 36, hide: 8, tools: 1, goods: 1, coins: 8 },
      seedBuildings: [
        { type: 'hearth', stage: 'done' },
        { type: 'house', stage: 'done' },
        { type: 'field', stage: 'done' },
        { type: 'tower', stage: 'plan' },
        { type: 'palisade', stage: 'foundation' },
      ],
    },
    {
      id: 'forest',
      name: { ru: 'Лесная', en: 'Forest Edge' },
      cx: camp.x + 70,
      cz: camp.z + 55,
      radius: 24,
      pop: 8,
      stock: { wood: 44, stone: 10, fiber: 14, food: 32, hide: 3, tools: 1, goods: 4, coins: 10 },
      seedBuildings: [
        { type: 'hearth', stage: 'done' },
        { type: 'house', stage: 'done' },
        { type: 'field', stage: 'done' },
        { type: 'workshop', stage: 'frame' },
        { type: 'warehouse', stage: 'foundation' },
      ],
    },
  ];
}

const PROF_CYCLE: VillageProfession[] = [
  'lumberjack',
  'mason',
  'forager',
  'hunter',
  'farmer',
  'builder',
  'porter',
  'trader',
  'guard',
  'elder',
  'child',
  'fisher',
];

function roleFromProfession(p: VillageProfession): NpcState['role'] {
  if (p === 'child') return 'child';
  if (p === 'elder') return 'elder';
  if (p === 'hunter' || p === 'fisher') return 'hunter';
  if (p === 'trader') return 'trader';
  if (p === 'farmer' || p === 'builder' || p === 'porter') return 'rancher';
  return 'migrant';
}

/** The drawn lake: a disc of `radius` around the lake centre at `level` (terrain.ts HeightContext). */
export interface SeedWater {
  level: number;
  radius: number;
}

/** Ring the seed buildings stand on: centre + up to 8.8 m (see seedVillages), plus a step of margin. */
const SEED_RING = [0, 4, 6.4, 8.8, 11] as const;

/**
 * WORLD W21 (P0 S-0bb4166): in v1 the Lakeside blueprint sits 75 m from the lake centre, inside the 92 m water disc;
 * on ~13 % of seeds that ground is below the water plane and the whole village stood up to 4.6 m under the lake.
 * A NEW v1 world moves such a centre straight away from the lake, 2 m at a time, until the centre and the ring its
 * seed buildings stand on are dry (0.4 m above the water). Deterministic, no rng draw (NPC rolls stay the same).
 * Saved worlds keep their villages: positions come from the save (save v2+), this only runs when a world is seeded.
 */
export function dryVillageCentre(
  cx: number,
  cz: number,
  lake: { x: number; z: number },
  heightAt: (x: number, z: number) => number,
  water: SeedWater,
  spots: ReadonlyArray<{ dx: number; dz: number }> = [{ dx: 0, dz: 0 }],
): { x: number; z: number } {
  // the new place must be dry with a margin (0.4 m above the plane, the ring + 2 m) so a barely dry shore is not picked
  const wet = (x: number, z: number, margin: number, ring: readonly number[]) =>
    ring.some((r) =>
      [0, 1, 2, 3, 4, 5, 6, 7].some((k) => {
        if (r === 0 && k > 0) return false;
        const px = x + Math.cos((k * Math.PI) / 4) * r;
        const pz = z + Math.sin((k * Math.PI) / 4) * r;
        // the destination is above the water plane everywhere, not only inside the drawn disc (outside it a low dip
        // would sit below the lake right next to it)
        return margin > 0 ? heightAt(px, pz) < water.level + margin : Math.hypot(px - lake.x, pz - lake.z) < water.radius && heightAt(px, pz) < water.level;
      }),
    );
  const under = spots.some((p) => {
    const x = cx + p.dx;
    const z = cz + p.dz;
    return Math.hypot(x - lake.x, z - lake.z) < water.radius && heightAt(x, z) < water.level;
  });
  if (!under) return { x: cx, z: cz };
  // candidates round the lake (±90° from the blueprint's bearing) and further out; the closest dry one wins, so the
  // village stays a lakeside village and moves as little as the land allows
  const d0 = Math.hypot(cx - lake.x, cz - lake.z) || 1;
  const a0 = Math.atan2(cz - lake.z, cx - lake.x);
  let best: { x: number; z: number; cost: number } | null = null;
  for (let deg = -90; deg <= 90; deg += 6) {
    const a = a0 + (deg * Math.PI) / 180;
    for (let d = d0; d <= d0 + 100; d += 2) {
      const x = lake.x + Math.cos(a) * d;
      const z = lake.z + Math.sin(a) * d;
      const cost = Math.hypot(x - cx, z - cz);
      if (best && cost >= best.cost) break; // further out only costs more on this bearing
      if (!wet(x, z, 0.4, SEED_RING)) {
        best = { x, z, cost };
        break;
      }
    }
  }
  if (best) return { x: best.x, z: best.z };
  return { x: cx, z: cz };
}

/** Where seedVillages puts the i-th of n seed buildings, relative to the centre. */
function seedSpot(i: number, n: number): { dx: number; dz: number; ang: number } {
  const ang = (i / Math.max(1, n)) * Math.PI * 2;
  const r = 4 + (i % 3) * 2.4;
  return { dx: Math.cos(ang) * r, dz: Math.sin(ang) * r, ang };
}

export function seedVillages(
  camp: { x: number; z: number },
  lake: { x: number; z: number },
  heightAt: (x: number, z: number) => number,
  rng: Rng,
  worldV: 1 | 2 = 1,
  water?: SeedWater,
): { villages: VillageState[]; npcs: NpcState[] } {
  const bps = villageBlueprints(camp, lake, worldV).map((bp) => {
    if (worldV !== 1 || !water) return bp; // v2 levels a plateau under each village
    const spots = [{ dx: 0, dz: 0 }, ...bp.seedBuildings.map((_, i) => seedSpot(i, bp.seedBuildings.length))];
    const c = dryVillageCentre(bp.cx, bp.cz, lake, heightAt, water, spots);
    return c.x === bp.cx && c.z === bp.cz ? bp : { ...bp, cx: c.x, cz: c.z };
  });
  const villages: VillageState[] = [];
  const npcs: NpcState[] = [];
  let npcSeq = 0;
  let bSeq = 0;

  for (const bp of bps) {
    const popIds: string[] = [];
    const buildings = bp.seedBuildings.map((sb, i) => {
      const ang = (i / Math.max(1, bp.seedBuildings.length)) * Math.PI * 2;
      const r = 4 + (i % 3) * 2.4;
      const x = bp.cx + Math.cos(ang) * r;
      const z = bp.cz + Math.sin(ang) * r;
      const id = `vb${bSeq++}`;
      return {
        id,
        type: sb.type,
        level: 1,
        x,
        z,
        rot: ang,
        hp: sb.stage === 'done' ? 100 : 40 + i * 5,
        maxHp: 100,
        stage: sb.stage,
        progress: sb.stage === 'done' ? 1 : 0.2,
      };
    });

    const housingCap = buildings.filter((b) => b.type === 'house' && b.stage === 'done').length * 4 + 4;
    const stockCap =
      40 + buildings.filter((b) => b.type === 'warehouse' && b.stage === 'done').length * 80;

    for (let k = 0; k < bp.pop; k++) {
      const id = `n${npcSeq++}`;
      popIds.push(id);
      const prof = PROF_CYCLE[k % PROF_CYCLE.length]!;
      const ang = (k / bp.pop) * Math.PI * 2;
      const rr = bp.radius * (0.35 + (k % 4) * 0.12);
      const x = bp.cx + Math.cos(ang) * rr;
      const z = bp.cz + Math.sin(ang) * rr;
      npcs.push({
        id,
        role: roleFromProfession(prof),
        mood: prof === 'trader' ? 'trade' : 'idle',
        gender: k % 2 === 0 ? 'f' : 'm',
        palette: k % 4,
        x,
        y: heightAt(x, z),
        z,
        yaw: rng.next() * Math.PI * 2,
        homeX: bp.cx,
        homeZ: bp.cz,
        villageId: bp.id,
        job: 'wander',
        jobT: 1 + rng.next() * 2,
        tx: x,
        tz: z,
        anim: 'idle',
        age: prof === 'child' ? 20 + k * 3 : 80 + k * 7,
        cool: 0,
        hp: prof === 'child' ? 28 : 55,
        maxHp: prof === 'child' ? 28 : 55,
        hostile: false,
        hiredT: 0,
        profession: prof,
        cargo: null,
        taskKind: 'idle',
        taskTargetId: null,
        knockedOutT: 0,
      });
    }

    // unfinished project = first incomplete building
    const unfinished = buildings.find((b) => b.stage !== 'done') ?? null;
    const project = unfinished
      ? {
          type: unfinished.type,
          buildingId: unfinished.id,
          need: unfinished.stage === 'plan'
            ? { wood: 2, stone: 8, fiber: 4 }
            : unfinished.stage === 'foundation'
              ? { wood: 14, stone: 4, fiber: 4 }
              : { wood: 10, fiber: 6 },
          delivered: { wood: 0, stone: 0, fiber: 0 },
        }
      : null;

    const stock = { ...emptyStock(), ...bp.stock };
    // Seeded jitter so different world seeds diverge economically
    stock.wood += Math.floor(rng.next() * 5);
    stock.food += Math.floor(rng.next() * 6);
    stock.coins += Math.floor(rng.next() * 4);
    villages.push({
      id: bp.id,
      name: bp.name,
      center: { x: bp.cx, z: bp.cz },
      radius: bp.radius,
      tier: 'camp',
      stock,
      stockCap,
      population: popIds,
      housingCap,
      morale: 62,
      foodDays: stock.food / Math.max(1, popIds.length * 0.35),
      threat: bp.id === 'ridge' ? 35 : 12,
      buildings,
      project,
      relations: {
        player: 10,
        lakeside: bp.id === 'lakeside' ? 100 : bp.id === 'meadow' ? 25 : -15,
        meadow: bp.id === 'meadow' ? 100 : bp.id === 'lakeside' ? 25 : -5,
        ridge: bp.id === 'ridge' ? 100 : -20,
      },
      guards: buildings.filter((b) => b.type === 'tower' || b.type === 'palisade').length,
      events: [
        {
          t: 0,
          kind: 'found',
          textRu: `${bp.name.ru} основана`,
          textEn: `${bp.name.en} founded`,
        },
      ],
      councilT: 0,
      aggregateT: 0,
    });
  }

  // camp-edge greeters (not a full economy village)
  for (let i = 0; i < 2; i++) {
    const x = camp.x + 16 + i * 3;
    const z = camp.z - 8 - i * 2;
    npcs.push({
      id: `n${npcSeq++}`,
      role: i === 0 ? 'trader' : 'hunter',
      mood: 'trade',
      gender: i === 0 ? 'f' : 'm',
      palette: i,
      x,
      y: heightAt(x, z),
      z,
      yaw: 0,
      homeX: x,
      homeZ: z,
      villageId: 'camp-edge',
      job: 'wander',
      jobT: 2,
      tx: x,
      tz: z,
      anim: 'idle',
      age: 100,
      cool: 0,
      hp: 55,
      maxHp: 55,
      hostile: false,
      hiredT: 0,
      profession: i === 0 ? 'trader' : 'hunter',
      cargo: null,
      taskKind: 'idle',
      taskTargetId: null,
      knockedOutT: 0,
    });
  }

  return { villages, npcs };
}
