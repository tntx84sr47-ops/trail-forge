import type { Rng } from '../rng.ts';
import type { NpcState } from '../types.ts';
import type { VillageProfession, VillageState, VillageStock } from './types.ts';
import { emptyStock } from './types.ts';
import t2 from '../../data/terrain-v2.json';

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
  // World v2: village centres come from data/world-map.json (T-25), same ids and layouts.
  const at = new Map((t2 as unknown as { villages: { id: string; x: number; z: number; radius: number }[] }).villages.map((v) => [v.id, v]));
  return list.map((b) => {
    const v = at.get(b.id);
    return v ? { ...b, cx: v.x, cz: v.z } : b;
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

export function seedVillages(
  camp: { x: number; z: number },
  lake: { x: number; z: number },
  heightAt: (x: number, z: number) => number,
  rng: Rng,
  worldV: 1 | 2 = 1,
): { villages: VillageState[]; npcs: NpcState[] } {
  const bps = villageBlueprints(camp, lake, worldV);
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
