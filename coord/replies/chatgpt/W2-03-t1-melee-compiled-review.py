from pathlib import Path
import shutil,json,hashlib
src=Path('/tmp/w203-migration-candidate'); dst=Path('/tmp/w203-t1-candidate');dst.mkdir(exist_ok=True)
files=['create-game-BSKN8Lva.js','horse-gear-play-DbjdS2U1.js','items-CqHqUH8P.js']
for f in src.iterdir():
 if f.suffix not in ('.js','.mjs'):continue
 p=dst/f.name
 if p.exists() or p.is_symlink():p.unlink()
 shutil.copyfile(f,p)
# All values are fictional engine tuning, not physical weapon performance.
rows=[('hist_staff',12,.6,3.1,105,'plain'),('hist_club',14,.7,2.4,100,'stun'),('hist_knife',8,.4,1.8,95,'quick'),('hist_gladius',16,.6,2.5,110,'plain'),('hist_hasta',18,.75,3.4,60,'plain')]
ids=','.join('`'+r[0]+'`' for r in rows)
roles=','.join(f'{i}:{{role:`{role}`,pace:{pace},reach:{reach},arc:{arc},mul:1}}' for i,hit,pace,reach,arc,role in rows)
base=json.dumps({r[0]:r[1] for r in rows},separators=(',',':'))
items=','.join(f'{i}:{{id:`{i}`,quality:{{enabled:!0,maxGrade:4,durability:100}},icon:`⚔`,stack:1,tool:!0,anim:`use_tool`,loadout:`main`}}' for i,*_ in rows)
patches={files[0]:[
('sickle:{role:`quick`,pace:.4,reach:2.4,arc:150,mul:.8}}','sickle:{role:`quick`,pace:.4,reach:2.4,arc:150,mul:.8},'+roles+'}'),
('qaCanUse=(t,fire=false)=>![`bow`,`crossbow`,`sling`].includes(t)','qaCanUse=(t,fire=false)=>![`bow`,`crossbow`,`sling`,'+ids+'].includes(t)'),
('function st(commit=true){let e=I();return Ke(A,e,N,commit)?','function st(commit=true){let e=I();if(['+ids+'].includes(e)&&(!qaCanUse(e,true)||O(A)))return 6;return Ke(A,e,N,commit)?'),
('e===`lasso`||e===`sling`?8:6:6}', 'e===`lasso`||e===`sling`?8:('+base+'[e]??6):6}'),
('case`strike`:{let tool=I(),i0=N.length;em','case`strike`:{let tool=I(),i0=N.length;if(['+ids+'].includes(tool)&&!qaCanUse(tool,true))break;em'),
],files[1]:[
('return t.add(`crossbow`),t}', 'return t.add(`crossbow`),['+ids+'].forEach(e=>t.add(e)),t}'),
('let select=[`bow`,`crossbow`,`sling`].includes(a.id)','let select=[`bow`,`crossbow`,`sling`,'+ids+'].includes(a.id)'),
],files[2]:[('items:{axe:', 'items:{'+items+',axe:')]}
for name,ps in patches.items():
 p=dst/name;original=p.read_text();s=original
 for a,b in ps:
  assert s.count(a)==1,(name,a,s.count(a));s=s.replace(a,b)
 rev=s
 for a,b in reversed(ps):
  assert rev.count(b)==1,(name,b,rev.count(b));rev=rev.replace(b,a)
 assert rev==original
 p.write_text(s);print(name,hashlib.sha256(p.read_bytes()).hexdigest(),len(ps),'reverse exact')
