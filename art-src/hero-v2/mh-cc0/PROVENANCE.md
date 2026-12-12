# MakeHuman / MPFB2 CC0 data subset (vendored)

Source: https://github.com/makehumancommunity/mpfb2 , commit `3dd4b202ab5c2f1ac47e391d89302e0258ca3803` (shallow clone 2026-12-12), directory `src/mpfb/data`.
Licence: the ASSETS (base mesh, targets, rigs, weights, poses, textures) are **CC0 1.0** (`LICENSE.ASSETS.md`, `LICENSE.md` section C and D:
no claim over output); the base mesh header says «explicitly released as CC0 in september 2020» by Data Collection AB, Joel Palmius, Jonas Hauquier.
The MPFB / MakeHuman SOURCE CODE is GPLv3 / AGPL and is NOT used, copied or imported anywhere in this repository (scripts/hero/mh_data.py is a
clean-room reader of the data files; the macro blending rule comes from `targets/macrodetails/macro.json`).
Only the files needed for the presets (adult male / female, child, toddler, the three father candidates) are kept; more are fetched from the same commit on demand (`HERO_MH_DATA_FULL` points a build at a full checkout).

| file | bytes | sha256 |
|---|---|---|
| `3dobjs/base.obj` | 1749303 | `8e761e6624b8f54536409135d1636da63b32486a90d4897f84e121d144f6fb4c` |
| `rigs/standard/rig.game_engine.json` | 40936 | `b324ddb4b707721c19630bfadb87c3e3b38eed3b6e4590bb3cead43ea918f799` |
| `rigs/standard/weights.game_engine.json` | 3026778 | `9f4a773e74ce5ba08415b4f30070338e9f75bae5971b5075b10cd6b9caa58473` |
| `targets/cheek/l-cheek-bones-incr.target.gz` | 305 | `ea5aa60abcc2926e61cdabf5d40701c2b23b3f8027f949cea0b80bcbc55df301` |
| `targets/cheek/l-cheek-volume-incr.target.gz` | 1274 | `75bf330b96d0036c46f779ed003782c7380c77dd06c14fd80f1fa20a5093fee1` |
| `targets/cheek/r-cheek-bones-incr.target.gz` | 310 | `c608528b9e5e1c670179cfb502dab3d9478a77bb942f7c8186cd072a7369e9b9` |
| `targets/cheek/r-cheek-volume-incr.target.gz` | 1288 | `4df3e61e843c2d3381ef534e90d347b6b8ea763428d69eba8ef2ed5ab0affb8c` |
| `targets/chin/chin-height-decr.target.gz` | 1136 | `1f4196d330b418d576e9400a754cb99d7e60b069ee8fdef645713f84db984e0c` |
| `targets/chin/chin-prominent-incr.target.gz` | 565 | `e0d5ec5e213b88719def0f43ddaa7107796fc02f7447e2b2f140d9fe513a6ac8` |
| `targets/chin/chin-width-decr.target.gz` | 768 | `6c3aaca074630e89951184130a4a158b6f62c9d0cf57cf8eb828c445ff40c21a` |
| `targets/chin/chin-width-incr.target.gz` | 1110 | `68764b6ec7c923597beaaf643f71c41f00c93639d9bb522c169c279db2ad299e` |
| `targets/eyebrows/eyebrows-angle-up.target.gz` | 1433 | `87bcf04d2bc5aad60d5a403c00eda5ec567141fc38fe6a19f8c65994ba7633b5` |
| `targets/eyes/l-eye-bag-incr.target.gz` | 355 | `45bd5a9415b7da13e42fb1b8f33e8023d2948cdfa27e40cf393496e827d754b4` |
| `targets/eyes/l-eye-height1-incr.target.gz` | 911 | `73292502793b0e5b5fd5fd9538dcf6862381a9c9403c549429af5a6fe33c5db5` |
| `targets/eyes/r-eye-bag-incr.target.gz` | 274 | `552483d9b4cd846d5bc864e6866d8bc9db79fdf44233cb30be2d084e5d4373d0` |
| `targets/eyes/r-eye-height1-incr.target.gz` | 841 | `1d6a7c7ee52419f42fdd1cf41a8d19f9589793342203f86fad6c5d786c0f15bc` |
| `targets/forehead/forehead-temple-incr.target.gz` | 1316 | `78d577f63b0e481a4ab6fd76316887c4ec71f39fdc97764c89b92891790fe2c7` |
| `targets/head/head-oval.target.gz` | 9625 | `057eea7c5535c325493b9107228052b03c78fac1bcb24905313fae6351179cb8` |
| `targets/head/head-round.target.gz` | 8351 | `9c5661568155231f4c5f13b0d332c09b0c27452cafc02f5685ff4d7c69010f50` |
| `targets/head/head-square.target.gz` | 3350 | `94b484ae145970e5368706d4f42711f50e18fcbf7d9f1ee800572c3fa69f855a` |
| `targets/macrodetails/african-female-baby.target.gz` | 153673 | `599de515efcd75069fe5186621c489d630c0a2d91a46ba1cc97966f98aae271e` |
| `targets/macrodetails/african-female-child.target.gz` | 140780 | `71478670a8285dc6469e10e74e4746c75fef0592190e4eb3a63130178e4fd865` |
| `targets/macrodetails/african-female-old.target.gz` | 125676 | `a097b300928d3be97f30b6182cb252c2de09433cb3a571de890952a1d25d3f18` |
| `targets/macrodetails/african-female-young.target.gz` | 123654 | `1147ae55ecb0f66bade3f45176b3af187e265878322db172ad1090e9f3108e84` |
| `targets/macrodetails/african-male-baby.target.gz` | 153573 | `e1000bed670bad91be11a6bbd3783975b3e9303ce85852635a5964078d52e339` |
| `targets/macrodetails/african-male-child.target.gz` | 135693 | `578c3aad252de0868da7445d095f5acd8925b182c80812154065a37687c29b72` |
| `targets/macrodetails/african-male-old.target.gz` | 127252 | `fb3477ab3c05d6ea421d82717c3df89ff23f926d1e5148092e30c0efe2ea96de` |
| `targets/macrodetails/african-male-young.target.gz` | 132860 | `05ed84d6df36e788cdfa8da0be15376850524b960cf2f17f3e592b9cf7d21c85` |
| `targets/macrodetails/asian-female-baby.target.gz` | 153644 | `4edf83ee2a3c103fce63756e1ed24571841d40dc2dc1bfbc6213e2e93d14003a` |
| `targets/macrodetails/asian-female-child.target.gz` | 144489 | `3791c73a4a0e05e475d88341ce32f29a6eeefb054217e900497a1723e89bf70d` |
| `targets/macrodetails/asian-female-old.target.gz` | 135183 | `b32b6d492ebf48cb26e11bf73bf979ba946316bf9e9f2ba291e0267a2846e3cf` |
| `targets/macrodetails/asian-female-young.target.gz` | 135687 | `ee17da733288434e5b6fa120497f1fa6e72bf7faad5d694b0431d7275139170d` |
| `targets/macrodetails/asian-male-baby.target.gz` | 153662 | `1cf994fc7a23aa2ab369aa3dcb1a48b36f7db6c46f47e72558907b1d3f76e2b9` |
| `targets/macrodetails/asian-male-child.target.gz` | 140790 | `f2a9d1ba67aa79b613ff4ce245787b1ff2c7420f34d63bc7cfb5df2950b623e2` |
| `targets/macrodetails/asian-male-old.target.gz` | 130281 | `8f931e96529904375a442c77be0c31d60ace6c0461645ed7ab1a43a3c378a247` |
| `targets/macrodetails/asian-male-young.target.gz` | 130005 | `0928ed8b9f08f60afb9884cf9e9f33a939ed3a85d7f136de9ccc88a76981d6d7` |
| `targets/macrodetails/caucasian-female-baby.target.gz` | 153652 | `400eecd4da943ce1018e0bd008d46249f7f1aca1280737d13fe13bc4ef819fcc` |
| `targets/macrodetails/caucasian-female-child.target.gz` | 142183 | `ad1ce6b7955e4d610b75648ebdcc456cc8aa7e9e46af399f65265164ea39c844` |
| `targets/macrodetails/caucasian-female-old.target.gz` | 116944 | `2f2e27968953da08ab3bb048ce178e2936e32856f65f397968499567d3afd08f` |
| `targets/macrodetails/caucasian-female-young.target.gz` | 127369 | `e9d6212373ac5f1e2c596fa145e363385f4d169c3c6c88ede3bab93b681af041` |
| `targets/macrodetails/caucasian-male-baby.target.gz` | 153631 | `b8806d6636653b72da0514321f939061d224d90237c6bf758e4198daef805abb` |
| `targets/macrodetails/caucasian-male-child.target.gz` | 137652 | `18188350f6cfca20725f4057ba207ac5c7c759bfcc5badb212edabfd8563a544` |
| `targets/macrodetails/caucasian-male-old.target.gz` | 112944 | `123cb7758c86aa2aa71d80ea0c8f5f4b3e96f394180edc1682e34720c4949df6` |
| `targets/macrodetails/caucasian-male-young.target.gz` | 127922 | `ffe69537e53148edff2776204ba48cf3bf1f3cbc72966592c8a562ab80b07333` |
| `targets/macrodetails/height/male-old-averagemuscle-averageweight-maxheight.target.gz` | 147114 | `c522d7c8595c9c3f1ef21ec9c087f060c13f12c54c616d482e5da3296dca02b8` |
| `targets/macrodetails/height/male-old-averagemuscle-maxweight-maxheight.target.gz` | 147110 | `e4dacc999dfc4047dd29d18f78cd7889abcafe8a114ead0187bb29a76fe87c01` |
| `targets/macrodetails/height/male-old-maxmuscle-averageweight-maxheight.target.gz` | 147110 | `8de399aac5578568f214628e26e23c899f11c629a10dbca462fa515ea0499c9d` |
| `targets/macrodetails/height/male-old-maxmuscle-maxweight-maxheight.target.gz` | 147106 | `369b48f241b11a6d5007023107c6815649f12bb0bba8a54d9de930453966fe72` |
| `targets/macrodetails/height/male-young-averagemuscle-averageweight-maxheight.target.gz` | 147116 | `d9cfea6360e29628fdcaeb1991ba1fb11f64e4ae5067cd7d0ebc494e393d83e5` |
| `targets/macrodetails/height/male-young-averagemuscle-maxweight-maxheight.target.gz` | 147112 | `b606aefb157a0732da16ce7326f9c987ab0b2defbee113710ca3c0015015ee7e` |
| `targets/macrodetails/height/male-young-maxmuscle-averageweight-maxheight.target.gz` | 147112 | `76258b59bd6d0230f012054bf8d7c1294e57cb5fdb4ebeae3dbcfd974b0e6ed4` |
| `targets/macrodetails/height/male-young-maxmuscle-maxweight-maxheight.target.gz` | 147108 | `ea4997a07594db525823be61fb344c79f95e5f5ee7af94c8e1e9d486fd89a9a8` |
| `targets/macrodetails/proportions/female-old-averagemuscle-averageweight-idealproportions.target.gz` | 90173 | `d71c02d6c49d9f36e3da5f12c03ab333bab303065a96a564784605af0d506660` |
| `targets/macrodetails/proportions/female-old-averagemuscle-maxweight-idealproportions.target.gz` | 90955 | `6040f2ef8379111d804d0fef6a17633a5e3a494f9218560e61ba2040f4fb233f` |
| `targets/macrodetails/proportions/female-young-averagemuscle-averageweight-idealproportions.target.gz` | 90112 | `e23ce571fde4469264a520c5631f19b8a75f20a2bb0a56d315ca7fbeb683d19f` |
| `targets/macrodetails/proportions/female-young-averagemuscle-maxweight-idealproportions.target.gz` | 90125 | `0802fe0c7b2aa79b2091fcb734cda7d920e66f8d53599cad92ebcf6f51a0e998` |
| `targets/macrodetails/proportions/male-old-averagemuscle-averageweight-idealproportions.target.gz` | 38093 | `65cfc244948e8dff2ccf899d595d403f26fba3c6b5ece3ec78812816248b54a9` |
| `targets/macrodetails/proportions/male-old-averagemuscle-maxweight-idealproportions.target.gz` | 38089 | `d8a506d51a36b3f32c6f8d95345f1b8d6848ed5c89a9d5e790f743a0bb58629e` |
| `targets/macrodetails/proportions/male-old-maxmuscle-averageweight-idealproportions.target.gz` | 38089 | `456ed4fcd20130dd660f6aeca984d2f73879374b36b913e09d848f42659da8c7` |
| `targets/macrodetails/proportions/male-old-maxmuscle-maxweight-idealproportions.target.gz` | 38085 | `a618ba54a7ff64262ae148b1dcd7d105d60ef13fcca24b7b8658994dde0f3ae8` |
| `targets/macrodetails/proportions/male-young-averagemuscle-averageweight-idealproportions.target.gz` | 39334 | `b6cccc61b5f5af2e7c668b0a18013e5f3fa8ff082bf8513dcb9578c41275baeb` |
| `targets/macrodetails/proportions/male-young-averagemuscle-maxweight-idealproportions.target.gz` | 39136 | `89e85432718a5cb0b0d57ce0837eec05ebf114cc139f00da344ba1012e8d8ebe` |
| `targets/macrodetails/proportions/male-young-maxmuscle-averageweight-idealproportions.target.gz` | 38091 | `6a6dee42f9acddd3cf4c29eb498757e4cde1b694ade455298d38ee56dbe7f25a` |
| `targets/macrodetails/proportions/male-young-maxmuscle-maxweight-idealproportions.target.gz` | 38087 | `4f0c94305105ab3578f52027de3678bac3f4c101fb7894f7c8b5c26099a34d67` |
| `targets/macrodetails/universal-female-baby-averagemuscle-averageweight.target.gz` | 77 | `dd77911ad616b3cce48e9a0ea4ec9d505fc6c6494a5f3f1ba3d98874aa3d8cc9` |
| `targets/macrodetails/universal-female-child-averagemuscle-averageweight.target.gz` | 78 | `8cd73335ac6f84b1f85b2fa2f44a5b23586aa7f152f0beb189b184761a8cc0ed` |
| `targets/macrodetails/universal-female-old-averagemuscle-averageweight.target.gz` | 76 | `e592836eee975b83de976b30a04444a36c1f4da7abe8c7c910e751926f040a7e` |
| `targets/macrodetails/universal-female-old-averagemuscle-maxweight.target.gz` | 45526 | `020f83918f355e2a6a5b46d4707c0fa6a713c0e2923d686cb0f999978c34d956` |
| `targets/macrodetails/universal-female-young-averagemuscle-averageweight.target.gz` | 78 | `30046c85a461249824548d5319d74c16392842a1ee00ca9a4485ea3eeb06e2e8` |
| `targets/macrodetails/universal-female-young-averagemuscle-maxweight.target.gz` | 36449 | `eaec00c7fe67738765170b94648e6cdf1078ff15a2c0f745645750eb6fef45bf` |
| `targets/macrodetails/universal-male-baby-averagemuscle-averageweight.target.gz` | 75 | `4ee9b113ba3d0cf51ca28ada2b1f2356b960d9a940ae72c4b3f79209aec6892f` |
| `targets/macrodetails/universal-male-child-averagemuscle-averageweight.target.gz` | 76 | `2249784050014a68afac7efdbb9cae9e427fd8bdd2d7965f7898a6e8aec019dc` |
| `targets/macrodetails/universal-male-old-averagemuscle-averageweight.target.gz` | 74 | `3721ecc3f7a6af1d7c22ef20c709b1d37402445b3d203fe31e762b12356b59a6` |
| `targets/macrodetails/universal-male-old-averagemuscle-maxweight.target.gz` | 44277 | `185c7fba104d170770240e8700f0ff8ea03b348412af7f3496d6f047d50beb39` |
| `targets/macrodetails/universal-male-old-maxmuscle-averageweight.target.gz` | 46209 | `d2443e0ce0b3acc60ee68e5617ab15c9ee2dffc646ef4ea2411ab4d123310327` |
| `targets/macrodetails/universal-male-old-maxmuscle-maxweight.target.gz` | 57285 | `d62997eae51a94b30ab91fb04c34698e2a019c43a36c21b975b8024649eed941` |
| `targets/macrodetails/universal-male-young-averagemuscle-averageweight.target.gz` | 76 | `e814651195c53971503d9823d6841216718a561951ef064f81d132297f4fa494` |
| `targets/macrodetails/universal-male-young-averagemuscle-maxweight.target.gz` | 45230 | `13b79074ecf00a0d028495a51865ae9e86c06b5801b6a614257b455ffbec7d10` |
| `targets/macrodetails/universal-male-young-maxmuscle-averageweight.target.gz` | 45597 | `833caafc302bd9306de494f32ee1bc51d3a2e6641183329b031ac06ef0f4277e` |
| `targets/macrodetails/universal-male-young-maxmuscle-maxweight.target.gz` | 57195 | `4c88d7850d64ae8a455bd375755769a2153cce98a7e0b1acce6fa0454083d14d` |
| `targets/mouth/mouth-angles-up.target.gz` | 1529 | `81fb84776356e4f1f1f99bd6f7d16707f385568ed585df4d1826de8ff76e778f` |
| `targets/mouth/mouth-lowerlip-volume-incr.target.gz` | 896 | `6eefdf010318ac86aa59aeefffdf1f7e566f280a04e9843003b0543b4dc99179` |
| `targets/mouth/mouth-upperlip-volume-incr.target.gz` | 861 | `e11c109910b3941d5b6c809f6a1c28c12bf08f67f5c126d109002c1aacd43ef6` |
| `targets/nose/nose-scale-vert-decr.target.gz` | 1352 | `3eea81bc82ddca8e20c8fc4279092eb2c8540d05e0c2aacf868af5da4ebac108` |
| `targets/nose/nose-volume-incr.target.gz` | 790 | `52c8b7528e3a817a21a17c6d5f9a0fb1c3a1b980d685024f90489386c037cc21` |
| `targets/nose/nose-width1-decr.target.gz` | 297 | `2810435d8aa494ddfbfebb69fa04cdf0f3e4587129c8aa051c9364c00849ce7f` |
