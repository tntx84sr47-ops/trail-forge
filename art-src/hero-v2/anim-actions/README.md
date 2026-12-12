# H12 — action source motion (reference only)

Capture live game interactions on the mounted HERO v2 candidate, then build
**editable same-asset glTF Action clips** for Blender. These are **not** runtime
controllers, contact approval, or final authored animation.

## Capture

Requires Vite on `127.0.0.1:4851` and a LEAD-approved adapter blob that matches
the local `client/src/actors/hero-glb-live.ts`:

```bash
ADAPTER=$(git hash-object client/src/actors/hero-glb-live.ts)
H12_APPROVED_ADAPTER_BLOB=$ADAPTER \
H12_ACTION=gather \   # gather | craft | carry | mount
H12_MODEL=hero-g1-father-a-starter \
H12_OUT=docs/hero/actions/gather-20261212 \
TF_APP=http://127.0.0.1:4851/ \
node art-src/hero-v2/anim-actions/capture-live-actions.mjs
```

## Build Blender-editable reference

```bash
node art-src/hero-v2/anim-actions/build-reference-clip.mjs \
  client/public/assets/hero-v2/hero-g1-father-a-starter.glb \
  docs/hero/actions/gather-20261212/gather.json \
  art-src/hero-v2/anim-actions/references/hero-g1-father-a-starter-gather-h12.glb
```

Import the output GLB in Blender; edit the named `H12_reference_*` Action.
(Do not name outputs `*-ref.*` — that pattern is gitignored for privacy face crops.)
Do not retarget across identities. Contact / final art remain HOLD until H16.

## Runtime integration (Lead)

Served copies live at `client/public/assets/hero-v2/actions/*-h12.glb`.
With `?herov2=hero-g1-father-a-starter` (or LOD tiers), `hero-glb-live` loads the
four clips and plays the matching Action when the game is in gather/craft/carry/mount
(same mount, no second skeleton). Opt out: `?h12play=0`.
