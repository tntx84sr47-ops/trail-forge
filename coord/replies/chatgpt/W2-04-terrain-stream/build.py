from pathlib import Path
import hashlib
root=Path('/mnt/data/w204-opt/game/assets');a=root/'atmosphere-DWjA3j1N.js';w=root/'terrain-worker-ByV5pY90.js'
s=a.read_bytes();q=w.read_bytes(); pairs=[(b'b&&(b.onmessage=e=>void S.push(e.data))',b'b&&(b.onmessage=e=>{if(e.data.type===`unchanged`)K.pending=!1;else S.push(e.data)})'),(b'if(S.length){let e=S.shift();',b'if(S.length&&!T){let e=S.shift();'),(b'if(C){b.postMessage({type:`delta`,id:++x,delta:C}),C=null;return}',b'if(C){K.pending=!0,b.postMessage({type:`delta`,id:++x,delta:C}),C=null;return}')];p=s
for old,new in pairs:
 assert p.count(old)==1,(old,p.count(old));p=p.replace(old,new)
r=p
for old,new in reversed(pairs):assert r.count(new)==1;r=r.replace(new,old)
assert r==s
old=b'n&&n.length&&r&&_e(t.id,r.cx,r.cz)';new=b'n&&n.length&&r?_e(t.id,r.cx,r.cz):self.postMessage({type:`unchanged`,id:t.id})';assert q.count(old)==1;z=q.replace(old,new);assert z.replace(new,old)==q
# export-only instrumentation for compiled host function, no alteration to original; test transport controls actual worker bytes.
for label,raw in [('base',s),('fixed',p)]: (root/f'w204-stream-{label}.mjs').write_bytes(raw+b'\nexport {hn as terrainStream};\n')
Path('worker-fixed.js').write_bytes(z)
print('source',hashlib.sha256(s).hexdigest(),hashlib.sha256(q).hexdigest(),'candidate',hashlib.sha256(p).hexdigest(),hashlib.sha256(z).hexdigest())
