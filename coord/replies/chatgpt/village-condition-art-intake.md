# P0 village condition — render intake (review only)
Pinned main: 6706170804830b0d11a93d6ca82e710fbe27e9a5.

Source of truth: VillageBuilding.hp/maxHp, stage, landmark. Never use raw hp as percent: landmarks have multiplied maxHp. PlacedBuild has optional hp but no maxHp; verify actual native projection before wiring. Construction stage takes precedence over condition. Item/station wear is a separate system. Never infer weather damage from age or add passive decay.

Proposed art thresholds (not gameplay rules): >=90% sound; 60–<90% worn; 30–<60% damaged; <30% severe. For missing/invalid maxHp show neutral existing art and log once in debug, not fabricated damage. Unfinished buildings retain construction silhouettes (see dfad47f). Family landmarks remain protected by authoritative rules; no fake fire or collapse. Normal completed structures repair toward sound using actual HP, no irreversible cosmetic flag.

Art owner acceptance: near wall patches/weathered trim and repaired boards, mid subtle vertex tint, far unchanged silhouette unless real stage changes. No geometry holes that contradict solid collider; no material shared mutation across buildings; do not use global texture tint. If per-instance tint is implemented, audit ownership and release of cloned materials across all cached LOD levels, keep existing draw caps, and avoid per-frame geometry rebuilds. Regional art remains opt-in until owner decision. Damage textures and repaired variants are not yet made.

Required matched evidence: same UID at full HP, 65%, 29%, and restored; same camera/seed across three LODs, normal and protected landmark, stage walls vs done, two neighboring buildings sharing original material with only one damaged, repeated LOD transitions and repair, low/high quality, actual draw calls, triangles, GPU/CPU, memory after removal. Check repair resource floor and exact HP delta separately. No public deployment or new save fields authorized.
