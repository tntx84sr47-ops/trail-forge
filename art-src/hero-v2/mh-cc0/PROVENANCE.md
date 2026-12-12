# MakeHuman / MPFB2 CC0 data subset (vendored)

Source: https://github.com/makehumancommunity/mpfb2 , commit `3dd4b202ab5c2f1ac47e391d89302e0258ca3803` (shallow clone 2026-12-12), directory `src/mpfb/data`.
Licence: the ASSETS (base mesh, targets, rigs, weights, poses, textures) are **CC0 1.0** (`LICENSE.ASSETS.md`, `LICENSE.md` section C and D:
no claim over output); the base mesh header says «explicitly released as CC0 in september 2020» by Data Collection AB, Joel Palmius, Jonas Hauquier.
The MPFB / MakeHuman SOURCE CODE is GPLv3 / AGPL and is NOT used, copied or imported anywhere in this repository (scripts/hero/mh_data.py is a
clean-room reader of the data files; the macro blending rule comes from `targets/macrodetails/macro.json`).
Only the files needed for the four family presets (adult male, adult female, child, toddler) are kept; more are fetched from the same commit on demand.

| file | bytes | sha256 |
|---|---|---|
| `3dobjs/base.obj` | 1749303 | `8e761e6624b8f54536409135d1636da63b32486a90d4897f84e121d144f6fb4c` |
| `rigs/standard/rig.game_engine.json` | 40936 | `b324ddb4b707721c19630bfadb87c3e3b38eed3b6e4590bb3cead43ea918f799` |
| `rigs/standard/weights.game_engine.json` | 3026778 | `9f4a773e74ce5ba08415b4f30070338e9f75bae5971b5075b10cd6b9caa58473` |
| `targets/macrodetails/african-female-baby.target.gz` | 153673 | `599de515efcd75069fe5186621c489d630c0a2d91a46ba1cc97966f98aae271e` |
| `targets/macrodetails/african-female-child.target.gz` | 140780 | `71478670a8285dc6469e10e74e4746c75fef0592190e4eb3a63130178e4fd865` |
| `targets/macrodetails/african-female-young.target.gz` | 123654 | `1147ae55ecb0f66bade3f45176b3af187e265878322db172ad1090e9f3108e84` |
| `targets/macrodetails/african-male-baby.target.gz` | 153573 | `e1000bed670bad91be11a6bbd3783975b3e9303ce85852635a5964078d52e339` |
| `targets/macrodetails/african-male-child.target.gz` | 135693 | `578c3aad252de0868da7445d095f5acd8925b182c80812154065a37687c29b72` |
| `targets/macrodetails/african-male-young.target.gz` | 132860 | `05ed84d6df36e788cdfa8da0be15376850524b960cf2f17f3e592b9cf7d21c85` |
| `targets/macrodetails/asian-female-baby.target.gz` | 153644 | `4edf83ee2a3c103fce63756e1ed24571841d40dc2dc1bfbc6213e2e93d14003a` |
| `targets/macrodetails/asian-female-child.target.gz` | 144489 | `3791c73a4a0e05e475d88341ce32f29a6eeefb054217e900497a1723e89bf70d` |
| `targets/macrodetails/asian-female-young.target.gz` | 135687 | `ee17da733288434e5b6fa120497f1fa6e72bf7faad5d694b0431d7275139170d` |
| `targets/macrodetails/asian-male-baby.target.gz` | 153662 | `1cf994fc7a23aa2ab369aa3dcb1a48b36f7db6c46f47e72558907b1d3f76e2b9` |
| `targets/macrodetails/asian-male-child.target.gz` | 140790 | `f2a9d1ba67aa79b613ff4ce245787b1ff2c7420f34d63bc7cfb5df2950b623e2` |
| `targets/macrodetails/asian-male-young.target.gz` | 130005 | `0928ed8b9f08f60afb9884cf9e9f33a939ed3a85d7f136de9ccc88a76981d6d7` |
| `targets/macrodetails/caucasian-female-baby.target.gz` | 153652 | `400eecd4da943ce1018e0bd008d46249f7f1aca1280737d13fe13bc4ef819fcc` |
| `targets/macrodetails/caucasian-female-child.target.gz` | 142183 | `ad1ce6b7955e4d610b75648ebdcc456cc8aa7e9e46af399f65265164ea39c844` |
| `targets/macrodetails/caucasian-female-young.target.gz` | 127369 | `e9d6212373ac5f1e2c596fa145e363385f4d169c3c6c88ede3bab93b681af041` |
| `targets/macrodetails/caucasian-male-baby.target.gz` | 153631 | `b8806d6636653b72da0514321f939061d224d90237c6bf758e4198daef805abb` |
| `targets/macrodetails/caucasian-male-child.target.gz` | 137652 | `18188350f6cfca20725f4057ba207ac5c7c759bfcc5badb212edabfd8563a544` |
| `targets/macrodetails/caucasian-male-young.target.gz` | 127922 | `ffe69537e53148edff2776204ba48cf3bf1f3cbc72966592c8a562ab80b07333` |
| `targets/macrodetails/universal-female-baby-averagemuscle-averageweight.target.gz` | 77 | `dd77911ad616b3cce48e9a0ea4ec9d505fc6c6494a5f3f1ba3d98874aa3d8cc9` |
| `targets/macrodetails/universal-female-child-averagemuscle-averageweight.target.gz` | 78 | `8cd73335ac6f84b1f85b2fa2f44a5b23586aa7f152f0beb189b184761a8cc0ed` |
| `targets/macrodetails/universal-female-young-averagemuscle-averageweight.target.gz` | 78 | `30046c85a461249824548d5319d74c16392842a1ee00ca9a4485ea3eeb06e2e8` |
| `targets/macrodetails/universal-male-baby-averagemuscle-averageweight.target.gz` | 75 | `4ee9b113ba3d0cf51ca28ada2b1f2356b960d9a940ae72c4b3f79209aec6892f` |
| `targets/macrodetails/universal-male-child-averagemuscle-averageweight.target.gz` | 76 | `2249784050014a68afac7efdbb9cae9e427fd8bdd2d7965f7898a6e8aec019dc` |
| `targets/macrodetails/universal-male-young-averagemuscle-averageweight.target.gz` | 76 | `e814651195c53971503d9823d6841216718a561951ef064f81d132297f4fa494` |
