from pathlib import Path
for tag in ['candidate','corridor']:
 p=Path(tag)/'game/assets/create-game-DiBP3iiC.js';s=p.read_bytes();old=b'function ep(e,t){let n=Ff(e,t,2),r={seed:e,mapId:t,worldV:2}';new=b'function ep(e,t){let base=Ff(e,t,2),n={...base,heightAt(x,z){globalThis.__heightCount++;return base.heightAt(x,z)}},r={seed:e,mapId:t,worldV:2}'
 assert s.count(old)==1;b=s.replace(old,new);assert b.replace(new,old)==s;p.with_name('create-game-count.mjs').write_bytes(b)
