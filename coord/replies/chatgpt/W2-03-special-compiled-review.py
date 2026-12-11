from pathlib import Path
import shutil,hashlib
src=Path('/tmp/w203-t1-candidate'); dst=Path('/tmp/w203-special-candidate');dst.mkdir(exist_ok=True)
for f in src.iterdir():
 if f.suffix not in ('.js','.mjs'):continue
 p=dst/f.name
 if p.exists() or p.is_symlink():p.unlink()
 shutil.copyfile(f,p)
p=dst/'create-game-BSKN8Lva.js'; orig=p.read_text(); s=orig
pairs=[('x=!(`phase`in _)&&_.mode===`telegraph`;if(b(_,v*y(_)),','x=!(`phase`in _)&&_.mode===`telegraph`,qaPoiseStart=o.events.length;if(b(_,v*y(_)),'),('d.role===`stun`&&`phase`in _&&_.mode!==`stagger`){','d.role===`stun`&&u===`hammer`&&`phase`in _&&![`stagger`,`phase`,`defeated`,`calmed`].includes(_.mode)&&o.events.slice(qaPoiseStart).some(e=>e.type===`boss`&&e.name===`hit`&&e.pid===t)){')]
for a,b in pairs:
 assert s.count(a)==1,(a,s.count(a));s=s.replace(a,b)
rev=s
for a,b in reversed(pairs):
 assert rev.count(b)==1;rev=rev.replace(b,a)
assert rev==orig
p.write_text(s)
print('parent',hashlib.sha256(orig.encode()).hexdigest(),'candidate',hashlib.sha256(p.read_bytes()).hexdigest(),'reverse exact',len(pairs))
