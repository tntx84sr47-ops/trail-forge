from pathlib import Path
import hashlib,json,subprocess
p=Path('../w204-adopt/game/assets/terrain-worker-BkJULXgd.js');s=p.read_bytes()
repls=[(b'get(e,t){let n=(Math.round(e)+4096)*8192+(Math.round(t)+4096),r=this.map.get(n);', b'prepareBuild(e){this.max=Math.max(this.max,e);if(this.n+e>this.max){this.map.clear();this.n=0}}get(e,t){let n=(Math.round(e)+4096)*8192+(Math.round(t)+4096),r=this.map.get(n);'),(b'let u=s*s,d=new Int32Array(u),f=new Float32Array(u);for(let e=0;e<s;e++)',b'let u=s*s,d=new Int32Array(u),f=new Float32Array(u);i.prepareBuild(u);for(let e=0;e<s;e++)')]
b=s
for old,new in repls:
 assert b.count(old)==1
 b=b.replace(old,new)
r=b
for old,new in reversed(repls):
 assert r.count(new)==1;r=r.replace(new,old)
assert r==s
Path('worker-fixed.js').write_bytes(b)
print('original',hashlib.sha256(s).hexdigest(),'candidate',hashlib.sha256(b).hexdigest())
m=json.loads(p.with_suffix('.js.map').read_text());src=next(s for f,s in zip(m['sources'],m['sourcesContent']) if f.endswith('/terrain-graded.ts'))
old='  /** Returns an offset into `data` holding the 7 values. */\n';new='''  /** Reserve a whole mesh before collecting offsets, so a reset cannot invalidate an in-progress build. */
  prepareBuild(maxNew: number): void {
    this.max = Math.max(this.max, maxNew);
    if (this.n + maxNew > this.max) {
      this.map.clear();
      this.n = 0;
    }
  }
'''+old
assert src.count(old)==1
fixed=src.replace(old,new);old2='  const N = n * n;\n  const at = new Int32Array(N);';new2='  const N = n * n;\n  cache.prepareBuild(N);\n  const at = new Int32Array(N);';assert fixed.count(old2)==1;fixed=fixed.replace(old2,new2)
assert fixed.replace(new2,old2).replace(new,old)==src
root=Path('source');f=root/'client/src/render/world2/terrain-graded.ts';f.parent.mkdir(parents=True,exist_ok=True);f.write_text(src)
subprocess.run(['git','init','-q',str(root)],check=True);subprocess.run(['git','-C',str(root),'add','.'],check=True);f.write_text(fixed)
patch=subprocess.check_output(['git','-C',str(root),'diff']);Path('terrain-cache-boundary.patch').write_bytes(patch)
subprocess.run(['git','-C',str(root),'diff','--check'],check=True);subprocess.run(['git','-C',str(root),'apply','--reverse','../terrain-cache-boundary.patch'],check=True);assert f.read_text()==src
subprocess.run(['git','-C',str(root),'apply','--check','../terrain-cache-boundary.patch'],check=True);subprocess.run(['git','-C',str(root),'apply','../terrain-cache-boundary.patch'],check=True);assert f.read_text()==fixed
print('source',subprocess.check_output(['git','hash-object','--stdin'],input=src.encode()).decode().strip(),'fixed source',subprocess.check_output(['git','hash-object','--stdin'],input=fixed.encode()).decode().strip())
