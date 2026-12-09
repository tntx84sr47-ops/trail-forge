# M3.3 — optional six-joint mane rig
Existing procedural mane lofts are rigidly attached to neck. New opt-in exporter recognizes exact existing topology (12 near / 6 mid locks, 35 vertices per lock), adds six common crest bones, new inverse bind matrices and per-vertex weights; roots stay neck-rigid, middle row blends 48%, tips 100% split between neighboring crest bones. Existing geometry, materials, original buffer bytes, original animation channels and attachment nodes preserved. Four gait-specific periodic 3D motions plus normalized static lateral wind bias -1..1; not a cloth/hair simulation or actual wind response. Added tracks loop on original key times. Existing assets remain default; export CLI composes optional mounted/unmounted secondary bake and refuses overwrite. New rig has 25 joints; integration consumers that hardcode 19 must be adapted before use.
## Executed audit
Exact source functions executed in JS isolate on both actual glTFs after mounted secondary bake, three wind values. New variants generated in memory, no generated files committed, Node entrypoints not separately executed. Rest pose and weighted vertex motion at existing keyframes, original attachments and ankle transforms checked. 
```json
{
  "variants": 6,
  "frames": 1368,
  "sourceJoints": 19,
  "newJoints": 25,
  "addedTracksPerModel": 24,
  "maneVertices": {
    "near": 420,
    "mid": 210
  },
  "maxRestErrorM": 1.2543338936185765e-7,
  "maxRootShiftM": 0,
  "maxTailShiftM": 0,
  "maxTipShiftM": 0.054612766431938256,
  "maxAttachmentShiftM": 0,
  "maxAnkleShiftM": 0,
  "maxWeightSumError": 2.9802322387695312e-8,
  "maxQuaternionError": 2.9783635557834032e-8,
  "maxLoopDeg": 0.0000024148365394514667,
  "maxLODAngleDiffDeg": 0.000004182619578303746,
  "maxAddedBytes": 37096,
  "invalidRejected": 2
}
```
The new tracks match across LODs but vertex meshes have different density; no claim of identical silhouette or seamless LOD transition. No actual Godot import, native skinning, hair collision, motion capture or Apple device benchmark. Original topology is still procedural, not professionally authored. Unmounted preset changes bridle transform as previously documented.
## Suggestions
P0 LEAD/WORLD: rebase #826 and import combined mounted variant, validate 25-joint skeleton consumers, check LOD transitions and silhouette/mesh intersections in actual video. P1 ART: authored strand/card geometry and physically driven motion only after native visual review. P1 WORLD: compare frame times for 1/4/12 horses on real devices. P0 gallop continuity unresolved; do not hide with hair motion.
