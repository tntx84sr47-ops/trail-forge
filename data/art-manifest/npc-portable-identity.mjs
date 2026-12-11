// M3i: identity variants on existing CC0 MakeHuman portable head. Offline generation.
const profiles=[
 {id:'smith',jaw:.20,cheek:.12,nose:.013,chin:.010,brow:.005,skin:[.45,.265,.165],weather:.65},
 {id:'merchant',jaw:.09,cheek:.21,nose:-.005,chin:-.004,brow:.002,skin:[.58,.36,.24],weather:.15},
 {id:'ranger',jaw:-.13,cheek:-.10,nose:.008,chin:.006,brow:.003,skin:[.38,.225,.145],weather:.48},
 {id:'artisan',jaw:-.06,cheek:.06,nose:-.009,chin:-.007,brow:-.002,skin:[.53,.32,.22],weather:.25},
 {id:'ferryman',jaw:.14,cheek:-.08,nose:.016,chin:.003,brow:.006,skin:[.43,.255,.17],weather:.80},
 {id:'herbalist',jaw:-.17,cheek:.13,nose:-.003,chin:-.003,brow:-.003,skin:[.61,.39,.28],weather:.30}
];
export const npcPortraitProfiles=profiles;
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x);},gauss=(x,m,s)=>Math.exp(-(((x-m)/s)**2));
// Freeze the complete neck seam and shared scalp; protect both eye sockets.
export function identityPoint(p,v){
 const [x,y,z]=p,a=Math.abs(x),mask=smooth((y+.115)/.045)*(1-smooth((y-.044)/.012)),eye=smooth((Math.hypot(a-.038,y-.030,z-.140)-.031)/.025),front=smooth((z+.015)/.085),w=mask*eye;
 return [x+x*w*(v.jaw*gauss(y,-.076,.041)+v.cheek*gauss(y,-.013,.040))*front,
 y+w*v.chin*gauss(y,-.085,.030)*gauss(a,0,.042)*front,
 z+w*front*(v.nose*gauss(a,0,.024)*gauss(y,.002,.035)+v.brow*gauss(a,.038,.028)*gauss(y,.044,.020)+v.chin*.40*gauss(a,0,.044)*gauss(y,-.085,.035))];
}
export function portraitColor(p,v){
 const [x,y,z]=p,a=Math.abs(x),front=smooth((z-.025)/.075),cheek=gauss(a,.062,.033)*gauss(y,-.014,.032)*front,nose=gauss(a,0,.022)*gauss(y,-.008,.025)*front,lower=gauss(y,-.067,.036)*front,underEye=gauss(a,.037,.027)*gauss(y,.006,.016)*front;
 const noise=Math.sin(x*621+y*479+z*317)*Math.sin(x*277-y*829+z*213),freckle=v.weather*Math.max(0,noise-.76)*cheek;
 return v.skin.map((c,i)=>clamp(c*(1-.055*v.weather*lower-.085*underEye-.045*v.weather*noise)+[.055,.004,-.005][i]*cheek+[.047,.002,-.004][i]*nose-[.16,.10,.06][i]*freckle));
}
export function decodePortrait(doc){
 const s=doc.buffers[0].uri.split(',')[1],abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",out=[];
 for(let i=0;i<s.length;i+=4){const a=abc.indexOf(s[i]),b=abc.indexOf(s[i+1]),c=abc.indexOf(s[i+2]),d=abc.indexOf(s[i+3]),v=(a<<18)|(b<<12)|((c<0?0:c)<<6)|(d<0?0:d);out.push(v>>>16&255);if(c>=0)out.push(v>>>8&255);if(d>=0)out.push(v&255);}
 const dv=new DataView(Uint8Array.from(out).buffer);
 return id=>{const a=doc.accessors[id],v=doc.bufferViews[a.bufferView],n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type],s=a.componentType===5126?4:2;if(!n||![5126,5123].includes(a.componentType)||a.sparse||v.buffer!==0)throw Error('unsupported portrait accessor');return Array.from({length:a.count*n},(_,i)=>{const p=(v.byteOffset||0)+(a.byteOffset||0)+Math.floor(i/n)*(v.byteStride||s*n)+i%n*s;return s===4?dv.getFloat32(p,true):dv.getUint16(p,true);});};
}
export function buildNpcPortrait(source,profile,builder,weldedNormals,{point=identityPoint,color=portraitColor}={}){
 const read=decodePortrait(source),prim=source.meshes[0].primitives[0],p=read(prim.attributes.POSITION),indices=read(prim.indices),uv=read(prim.attributes.TEXCOORD_0),ids=[],positions=[],colors=[];
 // Weld exact duplicate position coordinates across UV seams, retaining split UV vertices.
 for(let i=0;i<p.length;i+=3){const x=p.slice(i,i+3);ids.push(x.join(','));positions.push(...point(x,profile));colors.push(...color(x,profile));}
 const {doc,accessor,finish}=builder(),normal=weldedNormals(positions,indices,ids);
 doc.materials=[{name:'Skin '+profile.id,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],metallicFactor:0,roughnessFactor:.76-profile.weather*.04}}];
 const attributes={POSITION:accessor(positions,'VEC3',5126,34962,true),NORMAL:accessor(normal,'VEC3',5126,34962),TEXCOORD_0:accessor(uv,'VEC2',5126,34962),COLOR_0:accessor(colors,'VEC3',5126,34962)};
 const targets=prim.targets.map(t=>{const delta=read(t.POSITION),d=[];for(let i=0;i<p.length;i+=3){const base=p.slice(i,i+3),moved=point(base.map((x,j)=>x+delta[i+j]),profile);d.push(...moved.map((x,j)=>x-positions[i+j]));}return {POSITION:accessor(d,'VEC3',5126,34962,true)};});
 doc.meshes=[{name:'NPC '+profile.id,primitives:[{attributes,indices:accessor(indices,'SCALAR',5123,34963),material:0,targets}],weights:targets.map(()=>0),extras:{targetNames:source.meshes[0].extras.targetNames}}];doc.nodes=[{name:'head',mesh:0}];doc.scenes[0].nodes=[0];
 doc.asset.extras={source:source.asset.extras,profile:profile.id,contract:'Adult head-local +Z forward; same scalp and neck seam, separate shared eyes/hair. Procedural identity and vertex color study, not authored final art.'};
 return finish();
}
