from pathlib import Path
import hashlib
p=Path('../w204-adopt/game/assets/loader-B9Fg5Dk0.js');s=p.read_bytes();old=b'e.itemError=e=>{i(e)&&($=Math.max(0,$-1)),r(e)}';new=b'e.itemError=e=>{r(e)}';assert s.count(old)==1
b=s.replace(old,new);assert b.replace(new,old)==s
p.with_name('w204-loader-fixed.mjs').write_bytes(b)
print('base',hashlib.sha256(s).hexdigest(),'fixed',hashlib.sha256(b).hexdigest())
