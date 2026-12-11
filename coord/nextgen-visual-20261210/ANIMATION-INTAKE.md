# UAL free animation intake — executable-host handoff (2026-12-10 ET)

Owner explicitly approved Q2 at #181/7605461554. NG06 / existing actor owners own retarget and runtime, NG08 owns resource intake. This is coordinator sourcing support, not another animation system. Current main 51d173745130c42940a974d854f64e86194be6f5. #1255 face pivots is separate, ready review, not yet merged.

## Exact archive acquisition
Official [UAL1](https://quaternius.com/packs/universalanimationlibrary.html) publisher explicitly lists CC0, GLB, root-motion and in-place versions, a free subset vs full 120+; [free publisher download](https://quaternius.itch.io/universal-animation-library/purchase). [UAL2](https://quaternius.com/packs/universalanimationlibrary2.html), [free publisher download](https://quaternius.itch.io/universal-animation-library-2/purchase). No purchase. The free tier is not 120+ per pack. No gun-related assets/clips in the game.

Local container curl publisher DNS exit6, Blender not installed. Claude host previously reported download blocked. Alternative archive mirror read-only inspected via GitHub connector: MightyBubble/Ludots-Assets pinned fab331eff1cb9c552c60399ea10186ef675cd460, [manifest](https://github.com/MightyBubble/Ludots-Assets/blob/fab331eff1cb9c552c60399ea10186ef675cd460/manifest.animations.json) blob95e7a4aef83de0a5ca2fae12ef3845889e33a374. Both actual Git LFS pointer oid and size independently match manifest.

| Archive | Bytes | SHA256 |
|---|---:|---|
| Quaternius-Universal-Animation-Library-Standard.zip | 15904933 | cc73fc4e495b82958207316596317a3f40b9fa38065bde1027937452da537724 |
| Quaternius-Universal-Animation-Library-2-Standard.zip | 18735003 | 4008ea208a604773a2b2177d965f0f5d3195498b5bf838c3f5785d68e95f2a68 |

Prefer direct publisher free ZIP. If host cannot use publisher download, verify mirror archive origin/license and exact hash before using. On authorized host, outside project repository, with Git LFS installed:
```sh
GIT_LFS_SKIP_SMUDGE=1 git clone --no-checkout https://github.com/MightyBubble/Ludots-Assets.git ual-source
cd ual-source
git checkout --detach fab331eff1cb9c552c60399ea10186ef675cd460
git lfs pull --include='animations/Quaternius-Universal-Animation-Library-Standard.zip,animations/Quaternius-Universal-Animation-Library-2-Standard.zip' --exclude=''
python3 - <<'PY'
from pathlib import Path
from hashlib import sha256
import zipfile
pins = {
'Quaternius-Universal-Animation-Library-Standard.zip': (15904933,'cc73fc4e495b82958207316596317a3f40b9fa38065bde1027937452da537724'),
'Quaternius-Universal-Animation-Library-2-Standard.zip': (18735003,'4008ea208a604773a2b2177d965f0f5d3195498b5bf838c3f5785d68e95f2a68')
}
for name, (size, digest) in pins.items():
    p = Path('animations') / name
    b = p.read_bytes()
    assert len(b) == size and sha256(b).hexdigest() == digest, name
    with zipfile.ZipFile(p) as z:
        assert z.testzip() is None, name
        print(name, [n for n in z.namelist() if n.lower().endswith(('.glb','.txt','.md'))])
PY
```
This command sequence not executed here (network blocked); no ZIP bytes downloaded here, no official original integrity claim. Mirror is a third-party archive, pointer/manifest agreement is not proof of upstream authenticity. Record actual ZIP hash and included license when retrieved. Do not fetch all 213 unrelated packs.

## Actual accessible derivative GLB metadata (read-only, not shipping asset)
An independently accessible optimized UAL1 Standard derivative from public repo Seyamalam/blood-league-kickoff pinned aa02a4e6d8337a0604d2da131bcbbeb1f01badf0 was fetched as actual full base64 binary, decoded in V8. [GLB](https://github.com/Seyamalam/blood-league-kickoff/blob/aa02a4e6d8337a0604d2da131bcbbeb1f01badf0/public/assets/vendor/quaternius/universal-animation-library.glb) blob4fccf561b9b2ef73f611efe21981ef8739080065, 2714756 bytes, valid GLB magic/version2/declared byte length, JSON decoded. Generator glTF-Transform v4.4.1. [Included license](https://github.com/Seyamalam/blood-league-kickoff/blob/aa02a4e6d8337a0604d2da131bcbbeb1f01badf0/public/assets/vendor/quaternius/LICENSE-ANIMATIONS.txt) states CC0 and Quaternius. Actual 43 named clips, 195 channels each, one 65-joint skin. This copy has been transformed by another project: use metadata as a concrete retarget feasibility reference only, NOT as unmodified official source or production dependency. No full glTF validation, animation sample playback or native import performed.

### First nonviolent production allowlist (actual names and declared duration seconds from derivative)
| Clip | s | Existing gameplay meaning |
|---|---:|---|
| Idle_Loop | 2.50 | idle |
| Idle_Talking_Loop | 2.93 | real speaker/listen interaction |
| Walk_Loop | 1.33 | walk |
| Jog_Fwd_Loop | 0.93 | run |
| Sprint_Loop | 0.67 | sprint |
| Crouch_Fwd_Loop | 2.00 | crouch if existing state |
| Crouch_Idle_Loop | 2.93 | crouch idle if existing state |
| Interact | 2.00 | validated interaction |
| Fixing_Kneeling | 5.20 | repair/work at actual station |
| PickUp_Table | 0.83 | existing pickup action/hand contact |
| Push_Loop | 2.67 | existing push event only |
| Idle_Torch_Loop | 1.27 | existing torch socket |
| Sitting_Enter | 1.30 | actual seat transition |
| Sitting_Idle_Loop | 1.67 | actual seat occupied |
| Sitting_Exit | 1.03 | actual seat leave |
| Sitting_Talking_Loop | 2.93 | actual seated speaker |
| Swim_Fwd_Loop | 1.33 | existing swim state |
| Swim_Idle_Loop | 3.33 | existing swim idle |
| Jump_Start | 1.33 | existing jump presentation |
| Jump_Loop | 2.50 | existing airborne state only |
| Jump_Land | 1.27 | existing ground contact |

Select first Idle, Walk, Jog, Interact, Fixing_Kneeling, Sitting and actual speaker. Start smaller, not all 21 at once. Actual free pack contains six explicitly firearm-named clips plus other inappropriate/unneeded actions; do not import raw pack wholesale. Filter by positive allowlist before shipping, run existing rules audit/asset validator, no gun assets or clips in runtime. UAL2 farming/fishing to verify actual names when original bytes available, not assumed by this document.

## Rig mapping and technical boundary
The derivative actual 65-joint hierarchy contains root/pelvis/spine_01–03/neck_01/Head, clavicle_l/r, upperarm_l/r, lowerarm_l/r, hand_l/r, each hand's finger chains, thigh_l/r, calf_l/r, foot_l/r, ball_l/r and leaf ends. Current [hero-adult.ts](https://github.com/tntx84sr47-ops/trail-forge/blob/51d173745130c42940a974d854f64e86194be6f5/client/src/actors/hero-adult.ts) blob025fcee6, [pose.ts](https://github.com/tntx84sr47-ops/trail-forge/blob/51d173745130c42940a974d854f64e86194be6f5/client/src/actors/pose.ts) blob4ee59f5f, [npc-look.ts](https://github.com/tntx84sr47-ops/trail-forge/blob/51d173745130c42940a974d854f64e86194be6f5/client/src/actors/npc-look.ts) blobf130a969 and [character.ts](https://github.com/tntx84sr47-ops/trail-forge/blob/51d173745130c42940a974d854f64e86194be6f5/client/src/actors/character.ts) blobd502f04e were inspected. Existing live rigs use torso/head, shoulder/elbow and hip/knee/foot pivots, existing Poser, W10 rigid-part batching; not the source humanoid hierarchy. A name-only animation copy is not a valid retarget. Source retarget owner must use verified rest transforms, local axis/basis conversions and age-specific body/stride constraints. Existing position, collision, action timing, tool sockets and server authority unchanged. Use in-place export; don't let imported root motion move game entities. Preserve existing foot IK/grounding and pose composition; no new parallel gameplay animator. Never simply scale adult gait to toddler. New realistic family is separate ART-11/NG05 production, not visually approved.

Next actual deliverable: authorized host downloads one free original, verifies origin/license/hash, extracts in-place allowlisted clips and runs existing glTF admission. Retarget one walking adult and one real worker job to approved rig, compare exact same in-game camera/role and actual feet/tool contact; then extend to other roles and child-specific motion. Existing LEAD/NG06/NG05 owners do this, coordinator does not create competing rig or runner. No source import into main, no purchase, no release.

Suggestions: source pack archive hash pin, positive allowlist, preserve server authority, no new renderer/clock, actual character and work-cycle review rather than numerical acceptance only.


## Actual binary channel audit follow-up (not playback or retarget acceptance)
Fetched exact same 2,714,756-byte CC0 derivative GLB blob 4fccf561b9b2ef73f611efe21981ef8739080065 on frozen external commit aa02a4e6d8337a0604d2da131bcbbeb1f01badf0. Decoded complete base64, GLB JSON and little-endian BIN float accessors in connector V8. No compressed bufferViews, no extension required, float32 SCALAR/VEC3/VEC4 animation data, no sparse accessors. Each channel had matching nonempty input/output counts, finite values, strictly increasing per-channel time, LINEAR interpolation, unique node/path. Bounds checked for each stored accessor; implicit missing bufferView correctly means all-zero accessor rather than missing bytes.

Actual results: 21 allowlisted clips, 4,095 distinct per-clip node/path channels, 30,478 channel output key tuples (NOT distinct timeline frames), 3,454 unique referenced accessors, 21 implicit zero outputs. Zero detected shape/time/duplicate/nonfinite issues. Maximum absolute rotation quaternion norm error 1.3444179902677433e-7. Every scale sample exactly unit. All 21 root translation channels constant zero on every axis. These are limited animation-data checks, not full Khronos/glTF conformance, CPU/GPU playback, semantic foot contact, retarget, original publisher ZIP verification or visual acceptance.

### Production implications, measured not guessed
Source root rest quaternion = [-0.7071067691,0,0,0.7071067691] (rotation about X -90°); pelvis local rest translation [0,0.0501000285,0.9167000055]. Source skeleton uses Z for local pelvis height under that root. Do NOT map source local coordinates directly to current game's Y-up joints. Parent basis, rest rotation and inverse bind verification required. Zero root travel does not mean zero pelvis travel; retain local body motion while never applying it to authoritative position/collider. The following measurements use source-local axes and Euclidean endpoint translation, sign-invariant quaternion chord distance (not degrees).

| Clip | Duration s | Pelvis local range X/Y/Z m | Endpoint pelvis delta m | Maximum rotation endpoint chord |
|---|---:|---|---:|---:|
| Walk_Loop | 1.3333 | .0708/.0003/.0526 | 0 | 0 |
| Jog_Fwd_Loop | .9333 | .0359/.0001/.2448 | 0 | .00568 |
| Sprint_Loop | .6667 | .0359/.0003/.1382 | 0 | .00568 |
| Idle_Loop | 2.5000 | .0078/.0020/.0085 | .000118 | .00342 |
| Idle_Talking_Loop | 2.9333 | .0051/.0012/.0057 | 0 | 0 |
| Fixing_Kneeling | 5.2000 | .0506/.1703/.4976 | 0 | .00797 |
| Sitting_Enter | 1.3000 | .0029/.2490/.3361 | .415544 | .83157 |
| Sitting_Idle_Loop | 1.6667 | 0/0/0 | 0 | 0 |
| Sitting_Exit | 1.0333 | .0029/.2627/.3358 | .415544 | .83157 |
| Jump_Start | 1.3333 | .0395/.1252/.3542 | .355557 | .81026 |
| Jump_Loop | 2.5000 | .0220/.0036/.0007 | 0 | 0 |
| Jump_Land | 1.2667 | .0330/.0896/.4960 | .057850 | .81026 |

LEAD/NG06: preserve existing animator authority and action timings; sitting enter/exit and jump start/land are one-shot transitions, never unconditional loops. Exact endpoints alone don't certify smooth velocities, stance contacts or blend quality. Repair/kneeling has ~.50m local height range, so check knee/hand/tool/ground against actual station and body age. Walk/Jog/Sprint have distinct natural cadence; synchronize to actual displacement and foot locks rather than fixed playback speed. Do not transfer adult gait wholesale to toddler. Retarget only after approved skeleton and actual client review. Existing positive allowlist remains; no excluded clips in runtime.

Repro algorithm: GLB header -> JSON chunk size at byte12 -> BIN data at byte28+JSON length. For each allowlisted animation/channel resolve sampler input/output accessor; width SCALAR=1,VEC3=3,VEC4=4; componentType=5126; stride bufferView.byteStride or 4*width; offset view.byteOffset+accessor.byteOffset; absent bufferView yields zeros; check count and view/file bounds, read float32 little-endian, compare ordered times, finite data, norm/scale, first/last and ranges. Count distinct accessors across clips. Compare quaternions with min(norm(a-b),norm(a+b)). Existing QA owner can reproduce these checks; no new admission validator or runner created.

Status at main51d173745130c42940a974d854f64e86194be6f5: #1255 and #1247 open ready, not merged. LEAD admitted regional lanterns (W2-09 reports actual source + LEAD E2E3/3 at #375/7605643745); do not redo. W2-08 consolidated owner reset/gallery intake at #935/7605596180 and W2-01 fade solution at #375/7605615567; reconcile with W2-08 existing material patch, pick one, no double application. Owner's realistic family redesign still outstanding, no new approved assets or actual family render acceptance. Original UAL archives not acquired by this audit. No main or publication changes.

Suggestions: source-coordinate conversion and explicit one-shot transitions are part of retarget intake, keep root authority and source/target bind tests, actual foot/tool contact/age-specific movement on existing host.
