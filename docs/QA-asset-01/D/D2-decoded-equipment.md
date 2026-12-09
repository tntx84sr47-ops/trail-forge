# QA-D checkpoint D4–D6 — decoded mesh and equipment witnesses

Independent V8 execution on frozen #826 and M3.6 generator pins from D1. No Node CLI, Khronos, Godot, rendering or device run. This supersedes D1's BLOCKED binary audit for the nine frozen committed glTF files, and partially unblocks M3.6. No source modification. 

Method: parse actual glTF JSON, independently decode embedded data URI into bytes; read POSITION/NORMAL/index accessors using buffer view offsets, component widths and stride. Inspect finite values, index range, triangle area <1e-10 m², length error, accessor min/max vs decoded positions, dot(face cross product, sum of three vertex normals). A nonpositive dot is a shading/orientation witness, NOT alone proof of reversed winding. Smooth normals across sharp edges can cause such witnesses. Record zero-based primitive and face IDs. M3.6 exact pure functions generated in memory from frozen source using #826 body blob c343cb865887a248614cc2e1e235a1938fbd779b (missing from the M3.6 branch itself, but exact expected base blob in ART audit). For gear audit only last added mesh, no duplicate base counts. Tested both legacy generation and core-fit (primary decoded results below), limb seam-fit; standalone stored iron mid headgear. Source blob IDs: equipment 43eee7ea15a5a860a0e930ddf777c894825a028e; limbs df9b2329f2335495b01fb3e92365c9729df88c03; helmet 4d1faaabbcf7631b60124db691f746c36396ff82.

## Results
All 23 decoded mesh variants: 0 nonfinite positions/normals, 0 out-of-range triangle indices, 0 triangles below area cutoff, exact recomputed position bounds, max normal length error <=4.204e-8. The following normal-direction checks are FAIL/REVIEW, not P0 corruption. Others PASS this limited test. Total 696 nonpositive face/normal witnesses including 23 legacy outfit faces repeated in complete body. Do not count these as 696 unique geometric defects.

| Frozen glTF | Triangles | Vertices | Nonpositive face/normal | Min area m² |
|---|---:|---:|---:|---:|
| Hero complete body | 8404 | 4678 | 23 | 2.50156e-6 |
| Hero eyes | 172 | 96 | 0 | 3.04133e-6 |
| Hero hair mid | 1354 | 1611 | 0 | 2.98627e-7 |
| Hero hair near | 3994 | 5131 | 0 | 2.64829e-7 |
| Hero head | 8612 | 4531 | 0 | 8.61901e-8 |
| Legacy outfit | 4840 | 2732 | 23 | 3.84634e-6 |
| Horse mid | 2912 | 1625 | 0 | 1.28843e-6 |
| Horse near | 5096 | 2747 | 0 | 9.11050e-7 |
| NPC smith head | 8440 | 4435 | 0 | 7.98936e-8 |

| M3.6 core-fit or seam-fit | Triangles | Vertices | Added buffer bytes | Nonpositive face/normal |
|---|---:|---:|---:|---:|
| Quilt near | 4076 | 3555 | 266196 | 0 |
| Quilt mid | 988 | 1051 | 77396 | 0 |
| Lamellar near | 6748 | 5255 | 397828 | 247 |
| Lamellar mid | 2044 | 1775 | 132964 | 169 |
| Composite near | 3328 | 3005 | 224308 | 128 |
| Composite mid | 1444 | 1375 | 102164 | 84 |
| Shoulder lames | 200 | 104 | 8272 | 9 |
| Shoulder trim | 104 | 56 | 4432 | 3 |
| Shoulders | 304 | 156 | 12432 | 10 |
| Gloves | 1640 | 922 | 72536 | 0 |
| Bracers | 108 | 92 | 6904 | 0 |
| Greaves | 178 | 124 | 9504 | 0 |
| Boots | 128 | 132 | 9744 | 0 |
| Iron helmet mid (committed) | 768 | 452 | 24496 | 0 |

Torso generator budget 7000 near/2500 mid/<=3 primitives; all core-fit variants within source limits. Lamellar near margin only 252 triangles, not a device-specific budget. Limb generator cap 2200 triangles, 1400 vertices; all within source limits. No aggregate kit budget specified/verified. Body+head+hair+eyes ~21010 visible triangles (D1), lamellar near adds 6748 before limb gear or held items and excluding hidden body masks. Do not treat that arithmetic as actual scene draw, FPS or memory. Added bytes are binary payload delta; embedded texture data URI may be outside those bytes. 

## Reproducible defect witnesses
D-05 P1 ART-11/hero outfit: complete body mesh 0 primitive 0 Cloth face 1555 ids [1119,1100,1103], cos -0.987646, centroid [-.000646,.801072,.044216] m; 23 of 4840 faces with nonpositive sum, one face with all 3 individual normals opposing. Legacy outfit also 23, likely shared geometry; not counted twice in defect routing. Compare actual backface culling, topology, crease normals and appearance. Escalate P0 only if malformed import/critical blocker confirmed. 

D-06 P1 ART M3.6 torso metal: primitive 2 M36 iron, zero-based:
| Variant | Affected / metal tris | Worst face | Cosine | Vertex IDs |
|---|---:|---:|---:|---|
| Lamellar near | 247/4700 | 4163 | -.611719 | 2730,2736,2739 |
| Lamellar mid | 169/1020 | 954 | -.675805 | 635,633,637 |
| Composite near | 128/1280 | 1131 | -.580508 | 728,740,737 |
| Composite mid | 84/420 | 354 | -.735685 | 235,233,237 |
None of those affected metal faces has all three individual normals opposing. Strongest hypothesis is smooth normals across thickness edges, not confirmed outward winding fault. Inspect hard-edge splits / face groups on metal rim; avoid global flip. Retest both LODs and matched grazing-light view.

D-07 P1 ART M3.6 shoulder seam-fit: lames p0 face94 [24,16,42] cos -.144263; p1 face98 [24,25,51] -.135688. Trim p0 face48 [13,12,26] -.049594; p1 same face/ids -.150463. Shoulders p0 face146 [37,31,70] -.137465; p1 face150 [37,38,77] -.111588. All 22 witnesses have at least one vertex normal not opposing. Triage with source owner; likely thickness-side smoothing.

## Static clearance limits
Exact legacy torso generation returned nominal minRadialClearanceM .007 for all 6 generated variants; generator-reported scalar, not independently verified collision clearance. Seam-fit generator minNormalOffsetM: shoulders .015, lames .022, trim .029, gloves .00136, bracers .006, greaves .0064, boots .0028. These are source-aligned offsets, NOT min mesh-to-mesh gaps. Full gear kit pose contact, independent triangle-triangle collision, rig/held props, fit at age presets and actual body mask BLOCKED, no false PASS. QA-B owns animated attachment contacts. Actual collision N/A for static unrigged fauna; physical boat cargo, seats and oars still BLOCKED in engine. Newer PR heads must be delta-audited separately.

Suggestions:
1. Route D-05 to ART-11; D-06/D-07 to M3.6. Preserve near/mid sockets and authored topology; no global normal reversal.
2. Split metal cap/rim normals only after matching actual face IDs; verify tangent/crease lighting in QA-C/F and Godot import in QA-E.
3. LEAD: pin M3.6 body dependency by Git blob and archive generated SHA256; maintain aggregate kit/LOD budget after actual device profiling. 
4. Keep this issue claimed/in progress. Independent full clearance, all marine generation batches, rendered silhouette and hardware resource evidence still open.
