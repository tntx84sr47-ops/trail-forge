# M35 G2 — actual Godot import and exported texture validation

Review branch only; PR #956 stays draft. No edits to gameplay Godot project, WORLD or independent QA #874. G0 initial 93-file manifest remains unchanged and passed; G2 additions are later files, not covered by that manifest.

## Confirmed engine import
Source 22846a3a395697acf196c8160002384f38447567, [run 48442303465](https://github.com/tntx84sr47-ops/trail-forge/actions/runs/48442303465), job 148797007961, Godot 4.5.1.stable.official.f62fdbde1. Actual headless GLTFDocument import and generation of standalone scene trees. 42 mesh instances, 57 PBR surfaces, 10704 source triangles including regional swatches, 0 check failures. All checked surfaces have UV, normals, tangents, albedo, normal and ORM maps, correct R/G/B AO/roughness/metallic channels. Regional import uses base-level maps; custom mips not consumed or proved by this test. JSON log evidence in M35-LITTER-G2-GODOT-IMPORT.json.

## Confirmed PNG integrity
Source 906f43b48b6e3d3f9313ec413ea41c007c2143fe, [run 48442419557](https://github.com/tntx84sr47-ops/trail-forge/actions/runs/48442419557), offline job 148797334696. 13 Node tests passed, zero failed. Independent PNG decoder verified 8 states / 192 files / 524280 RGBA texels / 850073 encoded bytes. SHA256, CRC, dimensions, complete mip chain, sRGB chunk only on albedo, alpha/metallic and normal-vector lengths checked. Not GPU texture memory.

## Diagnostic rendering
Capture script and branch-only CI step added at 5ed3d7d7d260234f17489dc813bbbf115d699f5c: actual Godot Compatibility with Xvfb and software OpenGL, density and regional PNGs, 1200x720 target. Run/artifact success and human visual inspection not yet confirmed at this checkpoint. Not Apple/Metal, not gameplay or a performance benchmark. Version pinned by official release URL, not independently checksum-pinned.

## Next
G2 headless resource import PASS; editor import settings, native custom mips, artistic inspection and Apple rendering remain open. G1 still requires WORLD masks and authoritative collision. G3: globally stable instance identity, time-based transition limits, fitted world transforms, contact shading composition; no main merge. G4/G5/G6 remain independent native acceptance. LEAD reconcile task registry. Keep earlier fallback; no deployment or WD-4 release.
