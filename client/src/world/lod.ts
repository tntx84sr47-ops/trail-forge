/** Shared draw-distance budgets (anti pop-in vs draw-call cap).
 * G157: raised so high-quality play shows a living field (owner: ArcheAge/Rust ceiling).
 * G166: buildings draw farther with mid/far LODs so villages read on the horizon. */
export const RESOURCE_DRAW_DIST = 85;
export const RESOURCE_DRAW_MAX = 14;
export const FAUNA_DRAW_DIST_FLY = 110;
export const FAUNA_DRAW_DIST_GROUND = 90;
export const FAUNA_DRAW_MAX = 10;
/** Max meshes (= draw calls) spent on animals in one frame. */
export const FAUNA_MESH_BUDGET = 40;
export const BUILD_DRAW_DIST = 160;
export const BUILD_DRAW_MAX = 28;
