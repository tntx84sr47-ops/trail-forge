# REAL-1 P0-C2 — texture dependency and recovery audit

Base c45d9d9b6b4b32408d2f43b293d89bcdea6e216c; prior C1 4da1cbabaff428718937425b50874921d471ab79. Main remained unchanged at inspection. P0 scope: availability and material-load recovery, not new graphics or a second loader.

## Asset dependency results
Executed pinned classify (blob 17015b14b15fa184a09298343055625bbe82c0e9) and config (3239cddbce777fbed3678b6bc6b9875330f50b5f) against complete nontruncated Git tree. Enumerated 46 path contracts: ground 8 (7 pass, sand_nor excluded C1), painted 19 (10 base +9 height maps from declared PaintedId), crops 4, sky 13, FX2. All 46 source paths exist. 45 correctly classified as KTX2 with expected color/data roles; 12 correct linear maps, 33 color maps. This covers these specific path contracts, not all scene references or all actual runtime paths. Source pins: models a91f20780d019b32fe944c555e93ffee771be2ce; terrain 87d5f791a9deac39624923a4d8f2c0a3cb6dd9e8; sky f7eb27bf9d1c2ac9dc6b7b913d1ebda2e77248cf; builds 3d0319c87d39c968a748c2a45a5bc4cc3e7e698b; gpu-particles 8fa494281b90dffd27f215e8aa7c1482abc9b1b8. Actual distribution files not inspected.

## Confirmed loader retry defect under controlled transport
client/src/assets/loader.ts blob 3dbf2b1a7437ef461d395371476b1ed02cb0c745. load() inserts promise into inflight map; on exhaustion rejects, removes activeKeys but never evicts rejected promise. Any later load for same key returns same failed promise, even if a transient failure has cleared. Tested actual extracted load() body in V8 (TS annotations stripped; import.meta.base substituted; URL, transport, manifest, transcode and queue injected; no browser/GPU/HTTP). Used actual rock_diff.jpg resource identity with simulated failure followed by recovery; concurrent first and retry requests, then third cache read.

| Mode | Initial attempts | Existing retry attempts | Existing recovered | Proposed retry attempts | Proposed recovered |
|---|---:|---:|---|---:|---|
| dev original |1|0|no|1|yes|
| built WebP |1|0|no|1|yes|
| built KTX2 |2|0|no|1|yes|
| built KTX2 fails / WebP succeeds |2|0|no|2|yes|

All four initial concurrent requests coalesced in both versions; both concurrent retry callers fulfilled only with candidate, later success cached. Active keys returned to zero. 4/4 existing failures, 4/4 candidate recoveries. Tested only failure eviction, not automatic retry of already assigned placeholder, priority escalation, persistent material caches, or actual mobile recovery. Treat P0 integration candidate for LEAD triage; actual player-visible severity not yet verified. No fresh issue/competing loader.

## Proposed minimal correction (not applied to production)
After inflight.set(key,p):
```ts
void p.catch(() => { if (inflight.get(key) === p) inflight.delete(key); });
```
Keep success dedupe. Owner must determine bounded retries for existing persistent placeholder; do not blindly retry excluded/permanent resources or reset all caches. Existing loader test or focused existing suite should use transport mocks. Private preview: interrupt selected ground/painted request after start, restore network, trigger legitimate existing reload/rebuild, verify request and texture role/status, no retry storm, no missing map, then matched captures. P0-C1 remains open until corrected SHA.

Better: recover failed resources without permanent placeholder. Simpler: evict rejected entries in existing cache; no competing pipeline. Faster: one coalesced retry per legitimate request and preserve successful cache. Peer LEAD/asset pipeline: confirm correction ownership and actual build pin, whether placeholder retry lifecycle is intended; QA-F confirm private preview capture, E separate native intake. Canonical registry by LEAD only. No production changes, no native/browser test, no full tsc/Vitest, no merge/deploy. Prior P1/P2 PARKED.
