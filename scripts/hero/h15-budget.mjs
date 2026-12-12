// H15 G1 export preflight. Proposed authoring caps, NOT measured device limits.
// Run alongside Khronos validation; does not replace it or modify any GLB.
const MiB=1048576;
const CAPS={high:{triangles:60000,vertices:45000,draws:8,joints:64,edge:2048,textureBytes:80*MiB},medium:{triangles:30000,vertices:24000,draws:5,joints:40,edge:1024,textureBytes:32*MiB},low:{triangles:12000,vertices:10000,draws:3,joints:24,edge:512,textureBytes:12*MiB}};
function requireOK(ok,msg){if(!ok)throw Error(msg)}
function parseGLB(bytes){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 requireOK(bytes.length>=20&&v.getUint32(0,true)===0x46546c67&&v.getUint32(4,true)===2&&v.getUint32(8,true)===bytes.length,'invalid GLB header');
 let j=null,bin=null,offset=12;
 while(offset<bytes.length){requireOK(offset+8<=bytes.length,'truncated chunk');let n=v.getUint32(offset,true),t=v.getUint32(offset+4,true);offset+=8;requireOK(n%4===0&&offset+n<=bytes.length,'bad chunk length');let c=bytes.subarray(offset,offset+n);if(t===0x4e4f534a){requireOK(j===null&&offset===20,'duplicate/out-of-order JSON');j=JSON.parse(Array.from(c,x=>String.fromCharCode(x)).join(''));}else if(t===0x004e4942){requireOK(bin===null,'duplicate BIN');bin=c;}else throw Error('unsupported chunk');offset+=n;}
 requireOK(j&&bin,'embedded GLB required');return {j,bin};
}
function imageSize(b,mime){
 const v=new DataView(b.buffer,b.byteOffset,b.byteLength);
 if(mime==='image/png'){requireOK(b.length>=24&&v.getUint32(0)===0x89504e47&&v.getUint32(4)===0x0d0a1a0a&&v.getUint32(12)===0x49484452,'invalid PNG header');return [v.getUint32(16),v.getUint32(20)];}
 if(mime==='image/jpeg'){requireOK(b.length>=4&&b[0]===255&&b[1]===216,'bad JPEG');let p=2;while(p+3<b.length){requireOK(b[p++]===255,'bad JPEG marker');while(b[p]===255)p++;let m=b[p++];if(m===217||m===218)break;requireOK(p+2<=b.length,'truncated JPEG');let n=v.getUint16(p);requireOK(n>=2&&p+n<=b.length,'bad JPEG segment');if([192,193,194].includes(m)){requireOK(n>=8,'bad SOF');return [v.getUint16(p+5),v.getUint16(p+3)];}p+=n;}throw Error('JPEG dimensions unavailable');}
 throw Error('unsupported image format '+mime);
}
function mipBytes(w,h){let n=0;for(;;){n+=w*h*4;if(w===1&&h===1)return n;w=Math.max(1,Math.floor(w/2));h=Math.max(1,Math.floor(h/2));}}
function assess(j,bin,tier){
 const cap=CAPS[tier];requireOK(cap,'unknown tier');requireOK((j.buffers||[]).length===1&&!j.buffers[0].uri&&j.buffers[0].byteLength<=bin.length,'single embedded buffer required');
 requireOK(!(j.extensionsRequired||[]).length&&!(j.extensionsUsed||[]).length,'extensions require separate budget review');
 const stats={triangles:0,vertices:0,draws:0,joints:0,edge:0,textureBytes:0};const acc=j.accessors||[],meshes=j.meshes||[],nodes=j.nodes||[],skins=j.skins||[];
 for(const node of nodes){if(node.mesh===undefined)continue;requireOK(meshes[node.mesh],'missing mesh');for(const p of meshes[node.mesh].primitives){requireOK((p.mode??4)===4,'triangles required');let v=acc[p.attributes.POSITION]?.count,i=p.indices===undefined?v:acc[p.indices]?.count;requireOK(Number.isSafeInteger(v)&&v>0&&Number.isSafeInteger(i)&&i>0&&i%3===0,'invalid accessor count');stats.vertices+=v;stats.triangles+=i/3;stats.draws++;}}
 // Count all declared skin slots, conservatively across skins.
 for(const skin of skins){requireOK(Array.isArray(skin.joints)&&skin.joints.length>0&&skin.joints.every(i=>Number.isInteger(i)&&nodes[i]),'bad skin joints');stats.joints+=skin.joints.length;}
 requireOK(stats.draws>0&&stats.joints>0,'skinned character required');
 // Each texture object conservatively charged twice (possible sRGB + linear views),
 // full RGBA8 mip pyramid even if sampler disables mipmaps. Unused textures charged.
 for(const t of j.textures||[]){const img=(j.images||[])[t.source];requireOK(img&&!img.uri&&Number.isInteger(img.bufferView),'embedded image required');const b=(j.bufferViews||[])[img.bufferView];requireOK(b&&b.buffer===0,'invalid image view');const start=b.byteOffset||0,end=start+b.byteLength;requireOK(Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&start>=0&&end>start&&end<=j.buffers[0].byteLength,'invalid image range');let [w,h]=imageSize(bin.subarray(start,end),img.mimeType);requireOK(w>0&&h>0&&w<=16384&&h<=16384,'invalid dimensions');stats.edge=Math.max(stats.edge,w,h);stats.textureBytes+=2*mipBytes(w,h);}
 const violations=Object.keys(cap).filter(k=>stats[k]>cap[k]).map(k=>({key:k,actual:stats[k],cap:cap[k]}));return {tier,policy:'provisional authoring cap; no device claim',stats,cap,violations,pass:violations.length===0};
}
function check(bytes,tier){const {j,bin}=parseGLB(bytes);return assess(j,bin,tier);}

// CLI: node scripts/hero/h15-budget.mjs <asset.glb> <high|medium|low>
import fs from 'node:fs';
try { const result=check(new Uint8Array(fs.readFileSync(process.argv[2])),process.argv[3]); console.log(JSON.stringify(result,null,2)); if(!result.pass)process.exitCode=1; } catch(e){console.error(e.message);process.exitCode=2;}
