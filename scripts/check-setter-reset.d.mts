// types for scripts/check-setter-reset.mjs (LIVEOPS SETTER-GUARD), used by tests/liveops-setter-reset-guard.test.ts
export type SetterFinding = { line: number; setter: string; kind: 'leak' | 'manual' };
export function findGlobalSetters(root?: string): Map<string, string[]>;
export function checkTestFile(path: string, setters: Map<string, string[]>): SetterFinding[];
export function scan(root?: string): { setters: Map<string, string[]>; findings: Array<SetterFinding & { file: string }> };
