/* LIVEOPS (main red #1472): CI installs only the root deps, so a root test may not import a client module that imports
   `three` (CLAUDE.md). This reads a plain numeric `export const NAME = <number>` straight from the source file instead. */
import { readFileSync } from 'node:fs';

export function srcConst(file: string, name: string): number {
  const m = new RegExp(`export const ${name}\\s*=\\s*(0x[0-9a-fA-F]+|-?[0-9]*\\.?[0-9]+(?:e-?[0-9]+)?)\\s*;`).exec(readFileSync(file, 'utf8'));
  if (!m) throw new Error(`srcConst: no numeric export const ${name} in ${file}`);
  return Number(m[1]);
}
