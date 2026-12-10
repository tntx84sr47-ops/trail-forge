# REAL-1 P0 — mounted contact integration intake
Parent #877; owner #181 comment 7571014567. Checkpoint 93b7368a39681f3e93f765d3c518710bd09c4034. No production edits.

## Integration delta
Main c45d9d9b6b4b32408d2f43b293d89bcdea6e216c full recursive tree (not truncated): portable complete hero, horse near/mid and rider pilot files absent. Existing web procedural tack path: client/src/actors/horse-tack-live.ts 9387c1a2ad25fe326b0b67a64c026acfcfde87f6, called by fauna.ts 72b5a7bbe646218defd8abcb9e918c1b196a6c18 lines 13,636. Gated by graphicsRequested; reads wornOf, body/head/leg pivots and tagged legacy tack. Binding 073fe4b90ad0507bee8fb4b68e63ee27660c0857 explicitly excludes GLB until animated sockets are supplied. Mesh 7e9d1c1fca8b7c19f16381ffb5f08ccc230f8b59; spec b14769cb83aaf65c57d84ca28f15ba74108e7551; shapes 6f92679b62f9493a805c0ea3f2e5263d4ea7b66d. Existing e2e tests/e2e/lead-horse-tack-art.spec.ts tests flag/worn/legacy-hidden, not geometry collision; not run. Do not attach portable rig blindly.
ART #826 head 0a77ee3fbe23ee78017277e60d904e323d24c93f and #940 review pin 32837f28d536729e2a64514b616082a8e35e9b58: compared files body/near/mid/rider unchanged. No actual HR correction in these compared pins. Found existing data/art-manifest/rider-portable-tack.mjs (prior B34 inventory incomplete): generator for saddle ovals, strap tubes, metal stirrup loops, reins and bit rings. Not main web tack or native asset.

## Executed regression
Exact Git blob pins rider d25a5fd18f316d8d359fa75166f3bd1fef2e619e; Near 182247a84cbde46fdd36736983bad06a313d7bfb; Mid ac4be2c4e5387960cf2ed0d82ebdecbaa14335fa; hero c343cb865887a248614cc2e1e235a1938fbd779b; tack 2110a4e2c517d15ede4dd140671b5ef7a32803b4; catalog 8bea65150d016a4a73fbdcefcf763777b73cec57.
Execute createMountedPilot/buildMountedTack in V8 (export binding adapted). Compare original vs B34a scratch substitutions [-sign*.8,0,1] -> [-sign*1.6,0,1], sign*.39 -> sign*.48. Idle0, Walk/Trot/Canter/Gallop phases0,.25,.5,.75, both LODs =34 fixtures,68 poses. For every pose generate work/trail/parade saddle+stirrups+bridle from actual catalog by slot/set, cond=max=1, adult/tamed true, detail=LOD. Independent embedded glTF weighted skin with inverse bind matrices and recursive global TR; BVH AABB broadphase, six directed triangle-edge tests against opposing triangle, det epsilon1e-12, barycentric/segment tolerance1e-9. Noncoplanar crossings only. 1,494,109 narrowphase candidate pair tests, 291584 generated tack triangle instances across repeated fixtures, no pose exceptions, max point contact residual9.568e-16m.
| LOD | original body crossing poses/pairs | scratch |
|---|---:|---:|
| Near |17/17;1309|0/17;0|
| Mid |17/17;1060|0/17;0|

| Tack vs hero | Near original | Near scratch | Mid original | Mid scratch |
|---|---:|---:|---:|---:|
| saddle/leather |19353|17631|15663|14481|
| stirrups/leather |6351|8694|4677|6606|
| stirrups/metal |4896|3672|4620|3672|
| bridle/leather |10692|10692|8953|8953|
| bridle/metal |0|0|0|0|

All 51 batches/LOD/mode for first four rows cross; metal bridle 0/34 each. Saddle vs horse 4284 Near,1836 Mid each mode; other tack/horse zero detected. Seat, grip, tread, saddle may have intended contacts; do not classify all crossings as forbidden without approved masks/depth. Stirrup leather/hero increases 11028->15300 (+38.74%), dominant knee.L/R and hip.L/R. Do not promote scratch widened seating as complete fix.
Exact Near original Work set Idle0: body75,saddle/hero380,saddle/horse84,strap/hero130,metal124,bridle leather240. Gallop.75: body84,saddle/hero361,saddle/horse84,strap110,metal72,bridle232. Scratch Idle body0 strap170 metal72; Gallop.75 body0 strap185 metal72. Mid original Idle54, Gallop.75 68; scratch both0. Original body2369 reproduces B34a. No new cross-rut replay this turn; B34d archived.

## Disposition
FAIL_LIMITED original B34-HR-01; HOLD scratch seat/tack fit, HR-02/03, TACK-01. No corrected ART pin in inspected versions. No main gameplay execution, physical collision, coplanar/containment/signed depth, native/device/visual acceptance. Git tree persistence attempt failed on unexpected commit response; standalone raw script and JSON were not saved; metrics and exact method saved here. Earlier archive intact.
Better: ART #940/#935 coordinate seat/knee/garment and actual portable strap; separate tread from ring; M3.6/ITEMS approve tack masks/socket dimensions. Simpler: LEAD/WORLD reuse existing opt-in path, one approved adapter, no competing renderer. Faster: Idle0/Gallop.75 exact retest, then 34 fixtures x three sets, B34d cross-rut, private matched render. LEAD registry intake and actual private preview required; no shared edits, merge/deploy.
