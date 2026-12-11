"""Adapt the pinned W2-09 exact rebuild to verified Pages artifact 16559919542.
No source or game asset is modified. All original intermediate/output hashes remain.
Usage: python rebuild-newer.py PINNED_SOURCE RAW_ZIP NEW_WORK_DIR
"""
import hashlib, pathlib, shutil, subprocess, sys
source, archive, work = (pathlib.Path(p).resolve() for p in sys.argv[1:4])
def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()
def check(p, expected):
    if sha(p) != expected:
        raise RuntimeError(f'Unexpected SHA256: {p}')
def replace(p, before, after):
    s=p.read_text()
    if s.count(before)!=1:
        raise RuntimeError(f'Unexpected adapter preimage: {p}')
    p.write_text(s.replace(before,after))
check(archive,'585676392388be9e0da3b087114645be8a1a9256c5f6b4467edff55808a4e71f')
check(source/'rebuild-shrine.py','cf75afc2e7a471e0a431ec82f847bb8f7802d15e33813925eada831087774c8d')
work.mkdir(parents=True,exist_ok=False)
scratch=work/'source'
scratch.mkdir()
for name in ('build_shrine.py','build_complex.py','build_overgrowth.py.gz.b64','add-normals.py','dungeon-art-layout.js','shrine-site-survey.mjs','rebuild-shrine.py'):
    shutil.copyfile(source/name,scratch/name)
check(scratch/'dungeon-art-layout.js','d6db3d44ff32f33a1b1642445acbc3de1e62f69c784c09944909dc69523929c4')
check(scratch/'shrine-site-survey.mjs','d81daf90332d475af2531210cb6dec290d02d2ff92088a89d3af2db72f114734')
replace(scratch/'dungeon-art-layout.js',"import { hr as toWorld } from '../current/game/assets/create-game-DiBP3iiC.js';","import { Ot as toWorld } from '../current/game/assets/spaces-DU3fjeeg.js';")
replace(scratch/'shrine-site-survey.mjs',"import {t as createGame,In as world2Spaces,Jn as DUNGEON_DEFS,hr as toWorld} from '../current/game/assets/create-game-DiBP3iiC.js';","import {t as createGame} from '../current/game/assets/create-game-DYeFn_qJ.js';\nimport {o as world2Spaces,O as DUNGEON_DEFS} from '../current/game/assets/spaces-DU3fjeeg.js';")
check(scratch/'dungeon-art-layout.js','69b20cfd199713fa7b1db02d82c55ca89be00ba745eac43ef4e1c5f2a3fb720b')
check(scratch/'shrine-site-survey.mjs','cd6200b9d47016f3dbe5afb361c7ab4b50530a3c660bfdec81a5f765ccab15f9')
for before,after in [('1c03e39e4a89db535e5d1e4de0206b662be47c0238822bc8af6734af7191a495','585676392388be9e0da3b087114645be8a1a9256c5f6b4467edff55808a4e71f'),('d6db3d44ff32f33a1b1642445acbc3de1e62f69c784c09944909dc69523929c4','69b20cfd199713fa7b1db02d82c55ca89be00ba745eac43ef4e1c5f2a3fb720b'),('d81daf90332d475af2531210cb6dec290d02d2ff92088a89d3af2db72f114734','cd6200b9d47016f3dbe5afb361c7ab4b50530a3c660bfdec81a5f765ccab15f9')]:
    replace(scratch/'rebuild-shrine.py',before,after)
check(scratch/'rebuild-shrine.py','242b0f0b06f87dc14a522d334f409b4c919f25db87c7e0248c8e9dedd4a25ceb')
subprocess.run([sys.executable,str(scratch/'rebuild-shrine.py'),str(archive),str(work/'build')],check=True)
check(work/'build/out/w209-shrine-seed42.glb','6d315354045bdd08cd6a117a46e39374b4d62c5b34cb17482474ef635a74a1be')
