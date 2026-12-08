# ART 03 — materials, regional construction and light review

Base: 1127341fb4e4ef762a62bd5729149a922405eaf5.
Files: surface-art-data.mjs + .d.mts, surface-art.ts, surface-art-check.mjs, regional-architecture-art.ts, labs/surface-art.ts. HOOKS: isolated entry.ts route, append-only coord/HANDOFF.md with three new intake lines. No live renderer, save, collision or climate changes.

## Material contract
Eight deterministic periodic procedural tile recipes: timber, stone, plaster, iron, cloth, leather, slate, thatch. Each has sRGB colour, tangent normal and packed linear roughness/metalness channels. Age is quantized to 0/0.5/1; shared cached tile per kind/resolution/age, with ref-count disposal. Low 32 px, medium 64, high/ultra 128, low omits normal sampling. Wetness is a material multiplier, not a new game-state variable. Geometry must have correctly oriented UVs. These are generated starter PBR textures, not photographic assets. No procedural baking in the steady frame loop. The textures are individual cached tiles, not yet a packed atlas. For eight distinct medium tiles at one age the estimated mipmapped GPU bytes for the three RGBA textures per tile are 524,288; actual GPU accounting can differ.

## Regional silhouettes
Meadow: tall thatched gable and exposed frames; forest: broad timber roof and log courses; lake: elevated stilt platform and gable; ridge: stone walls, corner masonry and low slate roof; lighthouse: coastal stucco, stone trim and hip roof. Fixed decorative entrance, not a walkable interior. Roof/beam UVs follow local geometry. Geometries merged by material kind rather than all into a single vertex-color mesh; measure trade-off before live integration.

## Tests and review
160 pure JS assertions executed on the exact generator functions before committing: deterministic colour and normals, lengths, upper normal hemisphere, opacity, periodic sampling, wetness roughness and brightness. All passed. Added standalone regression script: node client/src/render/gfx/surface-art-check.mjs (152 assertions; this script itself was not executed in repository). No client TypeScript or WebGL build run: container cannot resolve github.com, and connector does not provide a build environment. Previous #749 and #755 remain open drafts with zero reported check runs at inspection; do not assume their code compiles.

Build this branch and open ?surfaceartlab=1. Compare materials and houses, region/age/quality, rain and dry, morning/noon/dusk/overcast, orbit. Copy report or read window.__tfSurfaceArtLab. Review roof normals and grain direction, seams at repeated UVs, weathered surfaces, shadows and wet roughness. Lab light presets are isolated artistic comparisons, not changes to sky.ts or the day/night cycle. Check 956x440 and 844x390, physical iPhone and M2, memory and total world draw calls. Do not enable textured village art until fitting existing anchors and passing full scene budgets. Coordinate entry.ts and HANDOFF with #749/#755; preserve all append-only lines, run npm run suggestions after merge.

## Suggestions
Nine ideas submitted through HANDOFF after the material, architecture and light-review blocks. Do not manually edit generated board/archive or claim live completion before acceptance.
