# ART-09 — actor anatomy vertical slices / 2026-12-08
Base: 24501b32b441510d3c1d52db2a370436158ddf7f. Owner asks for a qualitative leap for NPC, hero and horse, not more decorative primitives.

Three pilots, not three completed production characters:
- Adult hero: continuous head with cheekbone, brow, nose, chin, mouth/nostril pigment and shaped eyes; skull-fitted short hair with clear hairline. Contoured fitted torso and four limb profiles available for the pre-bake hook, not yet wired.
- Story resident_horsekeeper: same underlying facial surface with mature silhouette, folds and different profile; long scalp and subtle stubble. Keep actual NPC identity and occupation, not generic extra props. This pilot is NOT a replacement of WORLD's simulation villager rig.
- Procedural bay horse: continuous rump/barrel/shoulder/neck, jaw and muzzle, tapered front/hind legs, curved mane. Same animation pivots; old tail, ear/eye geometry and blaze remain; identity/coat/markings, GLB compatibility and rider fit need QA. No horse stats, breeding, behavior, care, physics or equipment rules changed. Do not duplicate PR #786 tack.

Files: anatomy-surface.ts, human-anatomy-model.ts, horse-anatomy-model.ts, anatomy-mesh.ts, anatomy-binding.ts, anatomy-lab.ts, anatomy.html. Source-generator execution after stripping TS annotations: 28/28 near/mid cases passed finite attributes, index ranges, topology checks (closed positive signed volume for body meshes, open manifold scalp). Near head 5248, scalp 3136, torso 2400; horse body 3936, head 1760, four legs 4928, mane 1200 = 11824 core nominal triangles. These are recipe counts, not measured scene GPU cost. Eye meshes and retained original accessories not included.

QA: CPU port of old primitive coordinates and new surface equations generated paired neutral render 1280x1060. First pass showed legacy hair masking eyes and blocky mane; corrected hairline and mane/muzzle, re-rendered. Final horse silhouette improved materially; humans still visibly stylized, eye/skin quality not acceptable as final realism. CPU primitive tessellation and neutral shading approximate Three.js; no original game textures or animation capture. No Three.js install, WebGL build or device QA confirmed. Do not merge as production-ready.

HOOKS:
- LEAD: opt-in before hero-adult bakeStatic, call mountHumanAnatomy with exact replaceable original face/torso/limb meshes and optional supported hair parts; preserve appearance customization, pelvis, belt, neck, gear sockets, tool/offhand and original pivots. Scope to approved adult pilot; never apply to child, teenager or spirit until separate shape/animation review. Existing NPC factory uses createHeroAdult; use explicit adult story NPC profile with maturity and actual colors, no override to quest identity. Cleanup ownership must be resolved for detached old primitives before enabling production; lab currently compares head only and torso study separately.
- WORLD/LEAD: opt-in mountHorseAnatomy with explicit original procedural mesh references, motionHead and motionLegs, mane references; supply coat palette from identity and preserve old marking logic. Do not enable for GLB until compatible rig; test batching, rider saddle and tack compatibility, gait and hoof ground contacts. Keep hoof source children for current paintHorse lookup. Unmount before rig teardown.
- QA run npm --prefix client run dev, /src/labs/anatomy.html; actual original factories and new geometry at matched camera/light; save PNG for each pilot, rotate and test on both iPhone viewports and MacBook M2. No fake game screenshots. Merge only after typecheck, visual approval and performance. Separate doc instead of shared HANDOFF to avoid recurring append-only merge conflict; append summary to journal and regenerate suggestions at integration.

Suggestions:
1. Prioritize a real production-quality human face mesh and PBR skin/eye/hair materials rather than more procedural parts.
2. Add facial animation through blend shapes or a minimal facial rig; do not replace identity customization.
3. Make age-specific silhouettes for the hero progression, retain owner 14-to-42.0 growth plan; current study is adult, not the initial 14-year-old.
4. Replace horse tail and painted blaze block, then validate actual horse coat types, head movement, gait and rider seat.
5. Integrate existing pending art PRs in controlled order; use real before/after engine frames as a gate, not reference images.
6. Measure full rig cost and introduce proper distance LOD and material batching; geometry counts alone do not measure performance.
7. Check actual worn gear fit after torso changes; do not invent displayed items from the inventory.
8. For photoreal quality, evaluate licensed authored/retopologized meshes with normal/roughness maps instead of endless primitive subdivision. Verify licenses, art direction and mobile budgets first.
