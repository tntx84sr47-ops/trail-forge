export interface AssetRule {
  match: RegExp;
  mode?: 'etc1s' | 'uastc';
  normal?: boolean;
  /** linear data (height / mask maps) */
  data?: boolean;
  /** false → no mip levels in the KTX2 (atlases / flipbooks) */
  mips?: boolean;
  quality?: number;
  maxPx?: number;
  rdo?: number;
}
export interface AssetConfig {
  version: number;
  exclude?: RegExp[];
  copy?: RegExp[];
  keepOriginal?: RegExp[];
  ktx2?: AssetRule[];
  web?: AssetRule[];
  png?: AssetRule[];
  glb?: AssetRule[];
  webInPlace?: boolean;
}
export type Classified =
  | { op: 'exclude' }
  | { op: 'copy' }
  | { op: 'ktx2' | 'web' | 'png' | 'glb'; rule: AssetRule; keepOriginal: boolean };
export function classify(rel: string, config: AssetConfig): Classified;
export function variant(rel: string, ext: string): string;
export function targetSize(w: number, h: number, maxPx?: number, multipleOf4?: boolean): [number, number];
export function stemCollisions(rels: string[]): Array<[string, string]>;
export function inlineManifest(html: string, manifest: unknown): string;
