import assert from 'node:assert/strict';
import {buildPilot,marinePilot,pilotKinds,sourcePin} from './marine07-export.mjs';
import {marineTextureMaps,marinePng} from './marine07-materials.mjs';
export function auditMarine07(bakeMaterial,SURFACES){
let checks=0;const check=(v,m)=>{checks++;assert.ok(v,m)};
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>a.map((v,i)=>v-b[i]);
function decode(s){const abc='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',out=[];for(let i=0;i<s.length;i+=4){const v=(abc.indexOf(s[i])<<18)|(abc.indexOf(s[i+1])<<12)|((abc.indexOf(s[i+2])&63)<<6)|(abc.indexOf(s[i+3])&63);out.push(v>>16&255);if(s[i+2]!=='=')out.push(v>>8&255);if(s[i+3]!=='=')out.push(v&255);}return Uint8Array.from(out);}
function pngAudit(p,expected,size,srgb){
 const dv=new DataView(p.buffer,p.byteOffset,p.byteLength),sig=[137,80,78,71,13,10,26,10];check(sig.every((v,i)=>p[i]===v),'PNG signature');let o=8,z=null,hasSrgb=false;const crc=bytes=>{let c=0xffffffff;for(const b of bytes){c^=b;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;};
 while(o<p.length){const n=dv.getUint32(o),type=String.fromCharCode(...p.slice(o+4,o+8)),data=p.slice(o+8,o+8+n);check(crc(p.slice(o+4,o+8+n))===dv.getUint32(o+8+n),'CRC');if(type==='IHDR')check(new DataView(data.buffer).getUint32(0)===size&&new DataView(data.buffer).getUint32(4)===size,'PNG dimensions');if(type==='sRGB')hasSrgb=true;if(type==='IDAT')z=data;o+=12+n;}
 check(hasSrgb===srgb&&z!==null,'PNG colorspace');let i=2,raw=[],a=1,b=0,last=false;while(!last){last=!!(z[i]&1);check((z[i]&6)===0,'stored deflate');let n=z[i+1]|z[i+2]<<8,nn=z[i+3]|z[i+4]<<8;check((n^nn)===65535,'block size');i+=5;for(let j=0;j<n;j++){const x=z[i++];raw.push(x);a=(a+x)%65521;b=(b+a)%65521;}}
 check(i+4===z.length&&new DataView(z.buffer).getUint32(i)===((b<<16)|a)>>>0,'Adler checksum');for(let y=0;y<size;y++){check(raw[y*(4*size+1)]===0,'filter');for(let x=0;x<4*size;x++)check(raw[y*(4*size+1)+1+x]===expected[y*4*size+x],'PNG byte roundtrip');}
}
const stats=[];
for(const kind of pilotKinds)for(const lod of ['near','mid']){
 const {g,parts,maps}=buildPilot(kind,lod,bakeMaterial,SURFACES,{size:64});
 check(g.scenes.length===2&&g.nodes[0].children.length===parts.length&&g.nodes[1].children.length===parts.length,'scene parity');
 for(const [i,p] of parts.entries()){const m=p.mesh,n=m.positions.length/3,aa=g.meshes[i*2].primitives[0],bb=g.meshes[i*2+1].primitives[0];check(JSON.stringify(aa.attributes)===JSON.stringify(bb.attributes),'same buffers');check(m.tangents.length===4*n&&m.uv.length===2*n,'attribute lengths');
 const tacc=g.accessors[aa.attributes.TANGENT],tv=g.bufferViews[tacc.bufferView],tbytes=decode(g.buffers[tv.buffer].uri.split(',')[1]),td=new DataView(tbytes.buffer);
 for(let j=0;j<m.tangents.length;j++)check(td.getFloat32(j*4,true)===Math.fround(m.tangents[j]),'tangent float roundtrip');
 for(let j=0;j<n;j+=3){const N=m.normals.slice(j*3,j*3+3),T=m.tangents.slice(j*4,j*4+3),B=cross(N,T);check(Math.abs(dot(N,T))<1e-8&&Math.abs(Math.hypot(...T)-1)<1e-8&&m.tangents[j*4+3]===1,'tangent basis');const a=m.positions.slice(j*3,j*3+3),b=m.positions.slice(j*3+3,j*3+6),c=m.positions.slice(j*3+6,j*3+9),uv=m.uv.slice(j*2,j*2+6),tile=maps[m.recipe].tileMeters;
 for(const [edge,dx,dy] of [[sub(b,a),uv[2]-uv[0],uv[3]-uv[1]],[sub(c,a),uv[4]-uv[0],uv[5]-uv[1]]])check(Math.abs(dot(edge,T)/tile-dx)<1e-8&&Math.abs(dot(edge,B)/tile-dy)<1e-8,'metric UV orientation');
 check(Math.abs((uv[2]-uv[0])*(uv[5]-uv[1])-(uv[3]-uv[1])*(uv[4]-uv[0]))>1e-12,'noncollapsed UV');}
 const mat=g.materials[aa.material];check(mat.normalTexture&&mat.occlusionTexture.index===mat.pbrMetallicRoughness.metallicRoughnessTexture.index,'ORM reuse');check(!g.materials[bb.material].normalTexture,'flat no maps');}
 for(const [recipe,m] of Object.entries(maps))for(const k of ['albedo','normal','orm']){const uri=g.images.find(x=>x.name===recipe+'-'+k).uri;pngAudit(decode(uri.split(',')[1]),m[k],m.size,k==='albedo');}
 stats.push({kind,lod,triangles:g.extras.triangleCount,parts:parts.length,images:g.images.length});
}
for(const kind of ['rowboat','ferry','coastal-skiff','sloop']){const a=marinePilot(kind,'near',SURFACES,0),b=marinePilot(kind,'near',SURFACES,1);check(a.length===b.length,'wet parts');for(let i=0;i<a.length;i++){check(JSON.stringify(a[i].mesh.positions)===JSON.stringify(b[i].mesh.positions)&&JSON.stringify(a[i].mesh.normals)===JSON.stringify(b[i].mesh.normals)&&JSON.stringify(a[i].mesh.sockets)===JSON.stringify(b[i].mesh.sockets),'wet geometry invariant');if(i===0)check(b[i].mesh.colors.some((v,j)=>v<a[i].mesh.colors[j])&&b[i].mesh.colors.every((v,j)=>v<=a[i].mesh.colors[j]),'wet diffuse darkens');}}
for(const size of [64,128,256]){const dry=marineTextureMaps(bakeMaterial,SURFACES,'oak_longgrain',{size,wet:0}),wet=marineTextureMaps(bakeMaterial,SURFACES,'oak_longgrain',{size,wet:1});check(wet.orm.every((v,i)=>i%4===1?v<=dry.orm[i]:v===dry.orm[i]),'wet ORM channel');check(wet.orm.some((v,i)=>i%4===1&&v<dry.orm[i]),'wet roughness decreases');pngAudit(marinePng(dry.albedo,size,true),dry.albedo,size,true);}
console.log('MARINE-07 PASS',checks,stats);return {checks,stats};
}

if(typeof process!=='undefined'&&process.argv[1]){const {readFile}=await import('node:fs/promises'),{createHash}=await import('node:crypto'),{resolve}=await import('node:path'),{pathToFileURL}=await import('node:url');const p=process.argv[2];if(!p)throw Error('usage: node marine07-check.mjs <pinned-m34-portable-pbr.mjs>');const b=await readFile(p),h=createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');if(h!==sourcePin.blob)throw Error('M3.4 source mismatch '+h);const m=await import(pathToFileURL(resolve(p)).href);auditMarine07(m.bakeMaterial,m.SURFACES);}
