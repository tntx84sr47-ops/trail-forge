# M3.3 secondary animation bake
Original near/mid models unchanged. Existing ear tracks were static; existing tail tracks were simple single-axis sinusoids. New optional bake appends normalized quaternion tracks to original embedded glTF buffer and rewires only selected output accessors; all original bytes, topology, timings, skin and material data preserved. Mounted preset changes four bones (ears and two tail segments), preserves neck/head and rider attachment transforms. Unmounted preset also changes neck/head; do not use it with rider until reins and grip are solved. Bounded gait-specific periodic phase offsets, not a physical spring or wind simulation, no new mane joints. Original assets remain default. Export CLI refuses overwrite. 
## Executed audit
Exact new source functions executed in JS isolate against both actual embedded glTF assets, both presets, four gaits. New glTF variants constructed in memory; checked-in CLI/Node entrypoints not separately executed; no generated variant files committed. Vertex motion evaluated at existing keyframes using actual skin joint weights and bind translations (portable rig rest orientations identity). 
```json
{
  "variants": 4,
  "frames": 912,
  "mountedTracks": 32,
  "unmountedTracks": 48,
  "maxQuaternionError": 2.9801489387359936e-8,
  "maxLoopErrorDeg": 0.0000024148365394514667,
  "maxAddedAngleDeg": 7.116782657268718,
  "maxAddedBytes": 21888,
  "maxMountedAttachmentShiftM": 0,
  "maxUnmountedBridleShiftM": 0.03144324078681842,
  "maxHoofShiftM": 0,
  "maxTailVertexShiftM": 0.09653222805724765,
  "maxEarVertexShiftM": 0.033254328015412525,
  "maxLODAngleDiffDeg": 0.000004182619578303746,
  "earOriginalRangeDeg": 0,
  "earNewRangeDeg": 6.878356655449215
}
```
No native Godot import/render or swept mesh/skin intersection, no authored anatomy or validated biomechanics. Ear/tail motion is numerical deformation, not visual quality proof. No claims on Metal FPS. Unmounted bridle moves intentionally; mounted attachments and ankle positions unchanged. 
## Suggestions
P0 LEAD/WORLD: rebase #826 and import optional mounted export into native replay, compare ear/tail silhouette, rider attachment and actual performance on iPhone/M2. P1 ART: independent mane bones/strand silhouette, hair collisions and authored muscles only after actual rendered review. P0 ART: steady gallop continuity remains blocked; coordinate with predictive terrain owner, do not hide with secondary motion.
