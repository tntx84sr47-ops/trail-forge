export interface VillagerMeshData {
  position: number[]; color: number[]; skinIndex: number[]; skinWeight: number[];
  bones: {name: string; parent: number; position: [number, number, number]}[];
  headY: number; triangles: number;
}
export function buildVillager(seed: number, job: string, body?: 'adult'|'child'|'elder'): VillagerMeshData;
export function testVillager(): {rigs: number; checks: number; min: number; max: number};
