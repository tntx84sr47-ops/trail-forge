from pathlib import Path
import hashlib
p=Path('candidate/game/assets/create-game-DiBP3iiC.js');q=Path('corridor/game/assets/create-game-DiBP3iiC.js');s=p.read_bytes();repls=[(b'function Jf(e,t,n){if(e.heightAt(t,n)<e.waterLevel+Gf)',b'function Jf(e,t,n,ground=e.heightAt(t,n)){if(ground<e.waterLevel+Gf)'),(b'for(let a=0;a<=70;a+=d){for(let l of o?[0]:[-3,0,3])c++,Jf(e,t+r*a+i*l,n+i*a-r*l)&&s++;if(a>0){let o=e.heightAt(t+r*a,n+i*a);l=Math.max(l,Math.abs(o-u)/d),u=o}}',b'for(let a=0;a<=70;a+=d){let h=a===0?u:e.heightAt(t+r*a,n+i*a);for(let side of o?[0]:[-3,0,3])c++,Jf(e,t+r*a+i*side,n+i*a-r*side,side===0?h:void 0)&&s++;if(a>0){l=Math.max(l,Math.abs(h-u)/d),u=h}}')];b=s
for old,new in repls:
 assert b.count(old)==1;b=b.replace(old,new)
r=b
for old,new in reversed(repls):assert r.count(new)==1;r=r.replace(new,old)
assert r==s;q.write_bytes(b);print(hashlib.sha256(s).hexdigest(),hashlib.sha256(b).hexdigest())
