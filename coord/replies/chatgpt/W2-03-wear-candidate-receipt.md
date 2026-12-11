# W2-03 checkpoint 9 — narrow wear candidate, actual A/B core replay

Base: original artifact 16469221173, Pages run 48672543944, exact built head 5e33e153c14c3f1d7ebac395516ee84c47327bf1. Current main read 8ac005b94ca5c30fdf75b1d41b9a546e2ca21d1f; no new COMBAT/ITEMS ACK observed. Production files not changed. User-requested 18-weapon review catalog depends on correct wear/quality accounting.

## Executed
Node 22.16.0; original create-game-BSKN8Lva.js SHA256 a04f7acfc39427cba0ea599a6701348639b54540cc083cf74a0f100503d5e6f0; horse-gear-play-DbjdS2U1.js SHA256 2dae2aaa8174ed3017e09a58ad7ec40489c7400ddfebe36b868a18430dcf7a27. Copied all sibling JS via symlinks, unlinked the two modified candidate files before writing. Verified original hashes after run unchanged. 3 exact unique compiled replacements, exact reverse equality to original. No TS build or mocks; existing actual core command/tick code with prepared synthetic fixtures.

Reproduction recipe for disposable compiled copies only:
1. In horse-gear-play-DbjdS2U1.js replace exactly once:
`function wd(e,t,n){if(!t)return 1;let r=xd(e,t);return r?r.h.dur<=0?0:(vd(r.h,r.max,1,t,n),r.commit(),1):1}`
with
`function wd(e,t,n,commit=true){if(!t)return 1;let r=xd(e,t);return r?r.h.dur<=0?0:(commit&&(vd(r.h,r.max,1,t,n),r.commit()),1):1}`
2. In create-game-BSKN8Lva.js replace exactly once:
`function st(){let e=I();return Ke(A,e,N)?`
with `function st(commit=true){let e=I();return Ke(A,e,N,commit)?`
3. In same chunk replace exactly once:
`case\x60strike\x60:em(A,A.activeId,A.player.position,A.player.yaw,st(),A.vitals.level,{events:N,heightAt:h});break;`
with
`case\x60strike\x60:{let tool=I(),i0=N.length;em(A,A.activeId,A.player.position,A.player.yaw,st(false),A.vitals.level,{events:N,heightAt:h});if(N.slice(i0).some(e=>(e.type===\x60mob\x60||e.type===\x60boss\x60)&&e.name===\x60hit\x60&&e.pid===A.activeId))Ke(A,tool,N);break;}`
Here literal \x60 means ASCII backtick. Candidate compiled SHA256 create-game c6eed7484a7da19345fef34a64807d07cb762adad96871f4e210405525083884; horse-gear 2041238ad8d57a3c0dced2cdade60088abab8447c5b0f3b6e21355547aaaa6fd.

Prior 100 cases baseline 88/12 as recorded; candidate reran all four scripts: weapons 40/40, core28/28, boss24/24, rewards8/8, all exit0. Actual candidate stdout SHA256 respectively 21af5cad2fd5bb9c3232452dd250264734a2e953874603d73a54c0d802f50436, f7cedf5c94ba88de635f722c11214c0011b77dbe9f2f516049b5b81c8edbe7d6, 307feb0007b7894636b244030dbbfa5c472f45abc26d3d8e39e69c43e2e0030f, 50807f234186aeeba38822461be574176b37e0aefbdb653ee4938e4121138b0d.

New edge replay exact local/remote blob 0e0a21a0b1a41001974cd3db29b5278290a281f7 (6cca29f0c939a3e64b696117acee4920b092e170), script SHA256 94f3c91b9482393c84a8c75580c57f7949b9ae6e99036892e608a25d3c731874. Run next to both variants (or baseline import path pointing to original), seeds42/43/44/2026, actual baseline exit1 4/20, candidate exit0 20/20. Baseline stdout hash ca18461c97c463094d4c28f9d6b7ce24aed505c988985f74b8a897219bc32337; candidate c73982f2eb9f80fb710a170eea9436a94f4d59e0bd8d9afc9bc9ffd1a7671f57.
- Legendary axe durability1 loses grade on last hit baseline damage18; candidate damage21.96 then broken bare-hands6, one break warning.
- Two-target cleave preserves one wear (both variants).
- Phase-immune boss no damage/no hit: baseline axe100→99, candidate100.
- Guest successful hit wears own tool not host; baseline second cooldown strike99→98, candidate99.
- Crafted Family axe durability1→0 on denied strike baseline; candidate1, no break toast.
Combined baseline 92 pass /28 fail on 120 distinct fixture outcomes; candidate120/120. Prior 100 baseline receipt plus new 20 baseline run, not a fresh complete 120 baseline run. Not 28 distinct defects. No actual browser, socket or latest build.

## Source proposal (not applied to repo runtime)
Exact source-map originals local git blobs create-game 3afa35b42d825b4d216e518b8d3f46e56134cd8e and repair e107114194238f1dc4dfc6103197d8a3b8033d2c. Review-only unified diff blob 6f09a1830300607cb8e9d337122a743e3e0aa717 commit da57f0d84a5e12884ec4e3721ee563681c2c1134. In isolated two-file local git repository actual git apply --check, apply/reverse, diff --check and original diff exit0. Not typechecked/rebuilt full project. Event guard uses 'pid' in e because current GameEvent type does not declare that property on boss/mob events, although strike.ts dynamically tags them. This is a deliberately narrow bridge; COMBAT may prefer an explicit authoritative contact result. Other call sites unchanged, including native and Jacqueline; no conclusion about their wear correctness. No unconditional wear on a phase-immune/zero-damage target. Explicit owner decision needed if blocked physical contact should instead wear a tool. No production source commit, CI, merge or deploy.

Next COMBAT/ITEMS single writer: inspect and select narrow patch or equivalent structured result; add regression coverage to existing tests, typecheck, source build, rerun, then real browser and two-client acceptance. W2-03 does not create a competing engine. T1 arsenal remains review-only; no new weapon art or runtime entries. Suggestions #363: gate contact-based wear using a typed authoritative hit result, keep grade before wear, preserve existing actor and role behavior.
