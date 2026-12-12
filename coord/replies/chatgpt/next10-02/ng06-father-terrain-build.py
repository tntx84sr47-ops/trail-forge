"""Offline review only: reproduce checkpoint43 runners from checkpoint42 archive."""
from pathlib import Path
from hashlib import sha256
import sys
p=Path(sys.argv[1]);out=Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
def one(s,a,b):
    assert s.count(a)==1,a
    return s.replace(a,b)
h=(p/'ng06-g1-harness.mjs').read_text()
h=one(h,"if(route==='guard'){x=0;walk=false;", "if(route==='forward'){z=t*v;x=0;walk=true;if(s.mode==='sidechain'||s.mode==='directionchain')s.p.grounding.reviewStop=null;}\nif(route==='guard'){x=0;walk=false;")
s=(p/'ng06-g1-rest-audit.mjs').read_text().replace('hero-g1-adult-male','hero-g1-father-a').replace('./ng06-current/game/assets/hero-v2/','./ng06-father-pages/game/assets/hero-v2/').replace('5046fe7cd3d18b9c0b287f7457fefe8bfee4521f','213400bab6875dff3e11a3b4f117d18af0497822')
s=one(s,'const raw=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);','''// Offline geometry-only transport: remove texture references, preserve BIN byte-for-byte.
const n=bytes.readUInt32LE(12),j=JSON.parse(bytes.subarray(20,20+n).toString());
for(const m of j.materials){for(const k of ['normalTexture','occlusionTexture','emissiveTexture'])delete m[k];for(const k of ['baseColorTexture','metallicRoughnessTexture'])delete m.pbrMetallicRoughness?.[k];}delete j.images;delete j.textures;delete j.samplers;
const txt=Buffer.from(JSON.stringify(j)),pad=Buffer.alloc((4-txt.length%4)%4,32),bin=bytes.subarray(20+n),h=Buffer.alloc(20);h.write('glTF');h.writeUInt32LE(2,4);h.writeUInt32LE(20+txt.length+pad.length+bin.length,8);h.writeUInt32LE(txt.length+pad.length,12);h.write('JSON',16);const transport=Buffer.concat([h,txt,pad,bin]);const raw=transport.buffer.slice(transport.byteOffset,transport.byteOffset+transport.byteLength);''')
s=one(s,"modes=['sidefix-review-calibrated','sidefix-review-restik','sidefix-review-skinik']","modes=['sidefix-review-calibrated','sidefix-review-restik']")
s=one(s,'ng06-g1-rest-visual-meshes.json','ng06-father-rest-visual-meshes.json')
s=one(s,'./ng06-g1-harness.mjs','./ng06-father-harness.mjs')
s=one(s,"const hz=Number(process.argv[2]||60);", "const hz=Number(process.argv[2]||60),shape=process.argv[5]||'flat';")
s=one(s,"for(const route of ['guard','east-0.95','east-1.2','east-1.5','west-1.2'])", "for(const route of shape==='stairs'?['guard','forward']:['guard','east-0.95','east-1.2','east-1.5','west-1.2','forward'])")
s=one(s,"review?'sidechain':'base','flat'", "review?'sidechain':'base',shape")
s=one(s,'function footPoints(m,indices){','function footPoints(m,indices,height=()=>0){')
s=one(s,'min.min(v);max.max(v);','v.y-=height(v.x,v.z);min.min(v);max.max(v);')
s=one(s,'const pts=footPoints(mesh,groups[side]);r.vertexSamples', 'const pts=footPoints(mesh,groups[side],s.height);r.vertexSamples')
s=one(s,'const v=root.worldToLocal(joint.clone());cur.push(v);', '''const thigh=point(model.getObjectByName('thigh_'+side)),calf=point(model.getObjectByName('calf_'+side));const bend=calf.clone().sub(thigh).angleTo(joint.clone().sub(calf))*180/Math.PI;r.maxFlex=Math.max(r.maxFlex||0,bend);r.flexOver130=(r.flexOver130||0)+Number(bend>130);const v=root.worldToLocal(joint.clone());cur.push(v);''')
s=one(s,'if(f.target){r.maxLegacyTargetError', 'if(f.target){r.admitted=(r.admitted||0)+Number(f.adultSole);r.maxLegacyTargetError')
s=one(s,'JSON.stringify({hz,asset:', 'JSON.stringify({hz,shape,asset:')
for name,value,digest in [('ng06-father-harness.mjs',h,'f5605279fabd9242721eca38e161ddf7c2931a6385ce808403c851af73039d6f'),('ng06-father-terrain-audit.mjs',s,'7f2ece4694a63e89df891918702b04313939fa1e23e4ca162e6f31ce3eeb0eb9')]:
    b=value.encode();assert sha256(b).hexdigest()==digest,name
    (out/name).write_bytes(b)
