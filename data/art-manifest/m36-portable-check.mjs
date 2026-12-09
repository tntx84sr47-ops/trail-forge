// Run from repo root: node data/art-manifest/m36-portable-check.mjs <body.gltf> [output-directory]
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {buildEquipment} from './m36-portable-equipment.mjs';
import {auditPoses} from './m36-portable-pose-audit.mjs';
import {buildLimbEquipment} from './m36-portable-limbs.mjs';
import {auditLimbPoses} from './m36-portable-limb-pose.mjs';
export function verifyEquipment(base,result){
 const {doc:d,audit}=result,fail=m=>{throw Error(m)},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
 function decode(uri){const s=uri.split(",")[1],a=[];for(let i=0;i<s.length;i+=4){const [x,y,z,w]=s.slice(i,i+4).split("").map(c=>abc.indexOf(c)),v=(x<<18)|(y<<12)|(Math.max(z,0)<<6)|Math.max(w,0);a.push(v>>16&255);if(z>=0)a.push(v>>8&255);if(w>=0)a.push(v&255);}return Uint8Array.from(a);}
 const old=decode(base.buffers[0].uri),buf=decode(d.buffers[0].uri);
 if(buf.length!==d.buffers[0].byteLength||old.some((x,i)=>buf[i]!==x))fail("old binary modified");
 for(const key of ["nodes","meshes","materials","accessors","bufferViews"])if(!same(base[key],d[key].slice(0,base[key].length)))fail("original "+key+" changed");
 if(!same(base.skins,d.skins)||!same(base.animations,d.animations))fail("rig/animation changed");
 const root=d.scenes[d.scene||0].nodes,oldRoot=base.scenes[base.scene||0].nodes;if(!same(root.slice(0,-1),oldRoot)||root.length!==oldRoot.length+1)fail("root list");
 const node=d.nodes[root[root.length-1]];if(node.skin!==0||d.meshes.length!==base.meshes.length+1)fail("not using shared skin");
 const dv=new DataView(buf.buffer),dims={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};function read(id){const a=d.accessors[id],b=d.bufferViews[a.bufferView],n=dims[a.type],s=a.componentType===5126?4:2,off=(b.byteOffset||0)+(a.byteOffset||0);if(!n||off%4||off<old.length||off+a.count*n*s>buf.length||a.count*n*s>b.byteLength)fail("accessor bounds");return Array.from({length:a.count*n},(_,i)=>s===4?dv.getFloat32(off+i*s,true):dv.getUint16(off+i*s,true));}
 let vertices=0,triangles=0,weightError=0,normalError=0;
 for(const p of d.meshes[node.mesh].primitives){const n=d.accessors[p.attributes.POSITION].count;for(const id of Object.values(p.attributes))if(d.accessors[id].count!==n)fail("attribute count");const pos=read(p.attributes.POSITION),normal=read(p.attributes.NORMAL),joints=read(p.attributes.JOINTS_0),weights=read(p.attributes.WEIGHTS_0),indices=read(p.indices);if(pos.some(x=>!Number.isFinite(x))||indices.some(x=>x>=n)||indices.length%3||joints.some(x=>x>=44)||weights.some(x=>x<0||x>1||!Number.isFinite(x)))fail("attribute range");for(let i=0;i<weights.length;i+=4)weightError=Math.max(weightError,Math.abs(weights.slice(i,i+4).reduce((s,x)=>s+x,0)-1));for(let i=0;i<normal.length;i+=3)normalError=Math.max(normalError,Math.abs(Math.hypot(...normal.slice(i,i+3))-1));vertices+=n;triangles+=indices.length/3;}
 if(vertices!==audit.vertices||triangles!==audit.triangles||weightError>1e-6||normalError>1e-6)fail("float32 audit");
 return {vertices,triangles,float32WeightError:weightError,float32NormalError:normalError,originalBytesUnchanged:true,originalRigAndClipsUnchanged:true};
}
const args=process.argv.slice(2),poses=args.includes('--poses'),limbs=args.includes('--limbs'),kit=args.includes('--kit'),[input,out]=args.filter(x=>!x.startsWith('--'));
if(!input)throw Error('pass the M3 portable complete body glTF path');
if(limbs&&kit)throw Error('choose --limbs or --kit');
const base=JSON.parse(readFileSync(input,'utf8'));if(out)mkdirSync(out,{recursive:true});
const slots=['gloves','bracers','greaves','boots'];
function save(name,doc){if(out)writeFileSync(join(out,name+'.gltf'),JSON.stringify(doc),{flag:'wx'});}
function limbCheck(body,slot){const r=buildLimbEquipment(body,slot);console.log(JSON.stringify({slot,...verifyEquipment(body,r)}));if(poses){const report=auditLimbPoses(body,r);console.log(JSON.stringify(report));if(report.reports.some(v=>v.negativeProjectedGapCount||v.reversedFaceCount||v.degenerateFaces))throw Error('limb pose regression');}return r;}
if(limbs){for(const slot of slots)save('m36-'+slot,limbCheck(base,slot).doc);}
else if(kit){for(const lod of ['near','mid']){const r=buildEquipment(base,'lamellar',lod);verifyEquipment(base,r);if(poses){const report=auditPoses(base,r);console.log(JSON.stringify(report));if(report.reports.some(v=>v.negativeProjectedGapCount))throw Error('torso pose regression');}let body=r.doc;for(const slot of slots)body=limbCheck(body,slot).doc;const extra=body.scenes[body.scene||0].nodes.length-base.scenes[base.scene||0].nodes.length;if(extra!==5||body.skins.length!==1)throw Error('kit assembly');save('m36-kit-'+lod,body);}}
else for(const family of ['quilt','lamellar','composite'])for(const lod of ['near','mid']){const result=buildEquipment(base,family,lod);console.log(JSON.stringify({family,lod,...verifyEquipment(base,result)}));if(poses){const report=auditPoses(base,result);console.log(JSON.stringify(report));if(report.reports.some(r=>r.negativeProjectedGapCount>0))throw Error('negative projected gap');}save('m36-'+family+'-'+lod,result.doc);}
