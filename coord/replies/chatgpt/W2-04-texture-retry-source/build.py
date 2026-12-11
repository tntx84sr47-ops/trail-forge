from pathlib import Path
import hashlib, json, zipfile, tarfile, io
from PIL import Image
root=Path('../w204-adopt/game/assets'); p=root/'loader-B9Fg5Dk0.js'; s=p.read_bytes()
repls=[(b'Ve.set(r,i),i}function rt',b'Ve.set(r,i),i.catch(()=>{if(Ve.get(r)===i)Ve.delete(r)}),i}function rt'),(b'return{kind:`img`,image:e,bytes:e.width*e.height*4}',b'return{kind:`img`,image:e,source:new ne(e),bytes:e.width*e.height*4}'),(b'e.source=new ne(t.image)',b'e.source=t.source')]
b=s
for old,new in repls:
 assert b.count(old)==1
 b=b.replace(old,new)
r=b
for old,new in reversed(repls):
 assert r.count(new)==1
 r=r.replace(new,old)
assert r==s
p.with_name('w204-texture-fixed.mjs').write_bytes(b)
print('base',hashlib.sha256(s).hexdigest(),'candidate',hashlib.sha256(b).hexdigest())
# actual image dimensions and manifest from retained build, browser decoding not simulated as verified
z=zipfile.ZipFile('../w2-04-pages-a34c5461.zip'); assert z.testzip() is None
wanted={'rock_diff','dirt_diff','grass_meadow','rock_nor'}; dims={}
with tarfile.open(fileobj=z.open('artifact.tar')) as t:
 for m in t:
  if m.name=='./game/asset-manifest.json': Path('manifest.json').write_bytes(t.extractfile(m).read())
  elif m.isfile() and m.name.startswith('./game/assets/ground/') and m.name.endswith('.webp') and Path(m.name).stem in wanted:
   raw=t.extractfile(m).read(); im=Image.open(io.BytesIO(raw)); im.load(); dims[m.name.removeprefix('./game/')]={'width':im.width,'height':im.height,'sha256':hashlib.sha256(raw).hexdigest()}
assert len(dims)==4
Path('images.json').write_text(json.dumps(dims,indent=2)+'\n')
