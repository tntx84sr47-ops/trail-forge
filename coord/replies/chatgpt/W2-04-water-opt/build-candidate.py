from pathlib import Path
import hashlib
p=Path('game/assets/horse-gear-play-DbjdS2U1.js'); q=Path('candidate')/p
s=p.read_bytes();old=b'function et(e,t,n,r){let i=e.heightAt(t,n),a=Qe;if(Math.hypot(t-e.lake.x,n-e.lake.z)<e.lakeRadius){let t=e.waterLevel-i;';new=b'function et(e,t,n,r){let a=Qe;if(Math.hypot(t-e.lake.x,n-e.lake.z)<e.lakeRadius){let i=e.heightAt(t,n);let t=e.waterLevel-i;'
# block-scoped t shadows parameter, so calculate ground outside its declaration block? minifier old uses block let t; avoid TDZ by different name.
new=b'function et(e,t,n,r){let a=Qe;if(Math.hypot(t-e.lake.x,n-e.lake.z)<e.lakeRadius){let i=e.heightAt(t,n),depth=e.waterLevel-i;'
# replace whole condition body with renamed depth, avoid shadowing parameter t
old+=b't>.05&&(a={kind:$e(t,r),source:`lake`,surface:e.waterLevel,depth:t})}'
new+=b'depth>.05&&(a={kind:$e(depth,r),source:`lake`,surface:e.waterLevel,depth:depth})}'
assert s.count(old)==1
b=s.replace(old,new);assert b.count(new)==1 and b.replace(new,old)==s
q.write_bytes(b)
print('base',hashlib.sha256(s).hexdigest(),'candidate',hashlib.sha256(b).hexdigest())
