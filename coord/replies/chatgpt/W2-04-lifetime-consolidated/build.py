from pathlib import Path
import hashlib
root=Path('../w204-opt/game/assets'); s=(root/'atmosphere-DWjA3j1N.js').read_text()
a='async function ei(e){let t=Yr.get(e);if(t)return t;let n=(await Jr.loadAsync(e)).scene;'
b='function ei(e){let t=Yr.get(e);if(t)return t;let p=w204BuildParts(e).catch(err=>{if(Yr.get(e)===p)Yr.delete(e);throw err});Yr.set(e,p);return p}async function w204BuildParts(e){let n=(await Jr.loadAsync(e)).scene;'
c='return Yr.set(e,a),a}';d='return a}'
assert s.count(a)==s.count(c)==1
p=s.replace(a,b).replace(c,d);assert p.replace(d,c,1)!=s # d is not unique; reverse exact whole function boundary below
# unique tail anchor for reversal
end=s.index(c,s.index(a)); orig=s[s.index(a):end+len(c)]; replacement=orig.replace(a,b).replace(c,d); assert s.replace(orig,replacement)==p and p.replace(replacement,orig)==s
(root/'w204-dedup-base.mjs').write_text(s+'\nexport {ei as loadParts};\n')
(root/'w204-dedup-fixed.mjs').write_text(p+'\nexport {ei as loadParts};\n')
print(hashlib.sha256(s.encode()).hexdigest(),hashlib.sha256(p.encode()).hexdigest())
