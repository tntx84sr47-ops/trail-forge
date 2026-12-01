export type BuildId =
  | 'foundation'
  | 'wall'
  | 'door'
  | 'window'
  | 'roof'
  | 'gate'
  | 'stairs'
  | 'crate'
  | 'workbench'
  | 'furnace'
  | 'bed'
  | 'pen';

export type BuildMat = 'wood' | 'stone' | 'metal';

export interface Buildable {
  id: BuildId;
  size: [number, number, number];
  snap: number;
  cost: { wood?: number; stone?: number; scrap?: number; fiber?: number };
}

export const BUILDABLES: Buildable[] = [
  { id: 'foundation', size: [2, 0.25, 2], snap: 2, cost: { wood: 6 } },
  { id: 'wall', size: [2, 2.2, 0.2], snap: 2, cost: { wood: 4 } },
  { id: 'door', size: [1.2, 2.2, 0.2], snap: 2, cost: { wood: 5 } },
  { id: 'window', size: [2, 1.2, 0.2], snap: 2, cost: { wood: 3 } },
  { id: 'roof', size: [2.2, 0.2, 2.2], snap: 2, cost: { wood: 5 } },
  { id: 'gate', size: [2.4, 2.2, 0.25], snap: 2, cost: { wood: 6, scrap: 1 } },
  { id: 'stairs', size: [2, 1.2, 2], snap: 2, cost: { wood: 5 } },
  { id: 'crate', size: [0.9, 0.9, 0.9], snap: 1, cost: { wood: 3 } },
  { id: 'workbench', size: [1.4, 1.0, 0.8], snap: 1, cost: { wood: 8, scrap: 2 } },
  { id: 'furnace', size: [1.0, 1.2, 1.0], snap: 1, cost: { stone: 10, scrap: 2 } },
  { id: 'bed', size: [2, 0.5, 1.2], snap: 1, cost: { wood: 4, fiber: 4 } },
  { id: 'pen', size: [4, 1.4, 4], snap: 2, cost: { wood: 12 } },
];
