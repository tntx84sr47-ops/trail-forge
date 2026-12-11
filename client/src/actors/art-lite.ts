/** LEAD: one flag for the ChatGPT art adapters (hero body/face, anatomical horse): true on the LITE tier (quality Low, battery saver,
 *  software GL) so they build their `mid` (about half the triangles) surfaces and the camp frame stays inside the 200k-triangle LITE
 *  budget (`tests/e2e/lead-g3-perf-budget.spec.ts`). main.ts feeds it once per frame. */
let lite = false;
export function setArtLite(v: boolean): void { lite = v; }
export function artLite(): boolean { return lite; }
export const artDetail = (): 'near' | 'mid' => (lite ? 'mid' : 'near');
