from pathlib import Path
import json,hashlib
root=Path('/mnt/data/w204-opt/game/assets'); s=(root/'atmosphere-DWjA3j1N.js').read_text()
repls=[('n.add(g,v,y,x),n.name=`trees`,n}', 'n.add(g,v,y,x),n.name=`trees`,ownForest(n,[g,v,y,x],[g.geometry,v.geometry,y.geometry,x.geometry],[g.material,v.material,y.material,x.material]),n}'),('dispose(){this.target.dispose(),this.mesh.geometry.dispose(),this.mesh.material.dispose()}', 'dispose(){this.mesh.dispose(),this.target.dispose(),this.mesh.geometry.dispose(),this.mesh.material.dispose()}'),('console.warn(`tree impostors`,e)}return i}function oi', 'console.warn(`tree impostors`,e)}ownForest(i,[w,...E.flatMap(e=>e.meshes)],[x],[S],i.userData.lod);return i}function oi')]
b=s
for a,c in repls:
 assert b.count(a)==1; b=b.replace(a,c)
r=b
for a,c in reversed(repls): assert r.count(c)==1;r=r.replace(c,a)
assert r==s
(root/'w204-forest-fixed.mjs').write_text('import {ownForest} from "../../../../w204-forest/forest-lifetime.ts";\n'+b)
# path assets -> game -> w204-opt -> /mnt/data (3 parents)
p=root/'w204-forest-fixed.mjs';p.write_text(p.read_text().replace('../../../../w204-forest/','../../../w204-forest/'))
print('original',hashlib.sha256(s.encode()).hexdigest(),'candidate',hashlib.sha256(b.encode()).hexdigest())
# source map exact original main function and candidate
m=json.loads((root/'main-tGX4--Qa.js.map').read_text());c=next(c for f,c in zip(m['sources'],m['sourcesContent']) if f.endswith('/main.ts') and 'async function upgradeForest()' in c);Path('main.ts').write_text(c)
a=c.index('async function upgradeForest()');z=c.index('\nupgradeForest();',a);base=c[a:z];fix=base.replace('  // Volumetric','  const epoch = ++forestEpoch;\n  const source = game;\n  const key = forestKey(source);\n  // Volumetric').replace('createGlbForest(game, count, renderer);','createGlbForest(source, count, renderer);\n    if (epoch !== forestEpoch || source !== game || key !== forestKey(game)) {\n      releaseForest(next);\n      return;\n    }').replace('    scene.remove(trees);','    scene.remove(trees);\n    releaseForest(trees);');assert base!=fix
Path('upgrade-base.js').write_text(base);Path('upgrade-fixed.js').write_text(fix)
