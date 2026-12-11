"""Rebuild the exact review-only shrine from the pinned official Pages ZIP.
Usage: python rebuild-shrine.py /path/artifact.zip /new/output-directory
Run from an isolated review checkout. Never stages or modifies production assets.
"""
import base64, gzip, hashlib, json, shutil, subprocess, sys, tarfile, zipfile
from pathlib import Path, PurePosixPath

HERE = Path(__file__).resolve().parent
archive, root = (Path(p).resolve() for p in sys.argv[1:3])
def digest(p):
    with p.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()
def check(p, expected):
    actual = digest(p)
    if actual != expected:
        raise RuntimeError(f'{p.name}: SHA256 {actual}, expected {expected}')
    return actual
check(archive, '1c03e39e4a89db535e5d1e4de0206b662be47c0238822bc8af6734af7191a495')
root.mkdir(parents=True, exist_ok=False)
lab, out = root/'lab', root/'out'
lab.mkdir(); out.mkdir()
inputs = {
    'build_shrine.py': ('build_shrine_v1.py','198aa5cbef1bfbfdbce85782f6b15589ccd1f56712a8a2dae343c94c8b5ae0cc'),
    'build_complex.py': ('build_complex.py','44979506fc9430c187068592bd27452507cdac115d5ee6cb9c2c198d17203070'),
    'add-normals.py': ('add-normals.py','adc7f10fe6a8e43e1502af85778c6ca44480aabd7919ef9ab4198ab77a97ff14'),
}
for name,(dest,sha) in inputs.items():
    check(HERE/name,sha); shutil.copyfile(HERE/name,out/dest)
(out/'build_overgrowth.py').write_bytes(gzip.decompress(base64.b64decode((HERE/'build_overgrowth.py.gz.b64').read_bytes())))
check(out/'build_overgrowth.py','674a93c74a62efa8dc813fb95b38ac6ce6568b83dfd281e3f5e59aa703ed6422')
for name,sha in [('dungeon-art-layout.js','d6db3d44ff32f33a1b1642445acbc3de1e62f69c784c09944909dc69523929c4'),('shrine-site-survey.mjs','d81daf90332d475af2531210cb6dec290d02d2ff92088a89d3af2db72f114734')]:
    check(HERE/name,sha); shutil.copyfile(HERE/name,lab/name)
# Only extract ordinary JS modules and the three exact texture inputs from a verified archive.
textures = {'ground/rock_diff.webp': 'b39a1c72a77117f8c444b03ebffb5bdb225e3513086a9cadb6fc4afb880c51dd','ground/rock_nor.webp':'1bfc87760f7775d8e45845dc947f4a49bd6b602824dbd4c9ef73ef4ac266ea90','painted/materials/moss.webp':'b78b728979f26fc5b1d0ce7be4e8906264f01bdb4fba747ea88d1bd254fe61f9'}
with zipfile.ZipFile(archive) as z, tarfile.open(fileobj=z.open('artifact.tar'),mode='r|') as tar:
    for m in tar:
        path = PurePosixPath(m.name)
        if not m.isfile() or path.is_absolute() or '..' in path.parts or path.parts[:2] != ('game','assets'):
            continue
        rel = '/'.join(path.parts[2:])
        if not (rel.endswith('.js') or rel in textures): continue
        dest = root/'current'/Path(*path.parts)
        dest.parent.mkdir(parents=True,exist_ok=True)
        with tar.extractfile(m) as f, dest.open('wb') as g: shutil.copyfileobj(f,g)
        if rel in textures:
            check(dest,textures[rel]); shutil.copyfile(dest,out/dest.name)
for rel,sha in textures.items(): check(out/PurePosixPath(rel).name,sha)
(root/'package.json').write_text('{"type":"module"}\n')
with (out/'site-survey.json').open('wb') as f:
    subprocess.run(['node',str(lab/'shrine-site-survey.mjs')],stdout=f,check=True)
check(out/'site-survey.json','8f3501368eb113873fe71cf5080424752f598d9aee8b2f33aee4ce855238bb10')
for script,args in [('build_complex.py',[str(out)]),('build_overgrowth.py',[str(out)]),('add-normals.py',[str(out/'shrine-overgrowth-foliage-lod-seed42.glb'),str(out/'w209-shrine-seed42.glb')])]:
    with (root/(script+'.log')).open('wb') as f:
        subprocess.run([sys.executable,str(out/script),*args],stdout=f,check=True)
    if script == 'build_complex.py': check(out/'flooded-shrine-complex-seed42.glb','9b7acedaab16cb02e7a7e04fcf1e7f397b2466bcffb5e48f4a04fb55fca210c0')
    if script == 'build_overgrowth.py': check(out/'shrine-overgrowth-foliage-lod-seed42.glb','eb5b3953bff43dbee254465149e4796265e9fb0938c0e21708f0e4c7bc2de6af')
result = out/'w209-shrine-seed42.glb'
sha = check(result,'6d315354045bdd08cd6a117a46e39374b4d62c5b34cb17482474ef635a74a1be')
print(json.dumps({'status':'EXACT_REBUILD_REVIEW_ONLY','path':str(result),'bytes':result.stat().st_size,'sha256':sha},indent=2))
