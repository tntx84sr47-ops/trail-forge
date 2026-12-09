// node data/art-manifest/npc-portable-age-audit.mjs [--export]
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {heroGltfBuilder,weldedNormals,auditPortableGltf} from './hero-portable-export.mjs';
import {identityPoint,decodePortrait,buildNpcPortrait} from './npc-portable-identity.mjs';
import {npcAgeProfiles,ageIdentityPoint,agePortraitColor} from './npc-portable-age.mjs';
import {portraitSheet} from './npc-portable-preview.mjs';
const source=JSON.parse(readFileSync(new URL('./hero-portable-head.gltf',import.meta.url),'utf8')),read=decodePortrait(source),base=read(0),baseD=source.meshes[0].primitives[0].targets.map(t=>read(t.POSITION)),ix=read(source.meshes[0].primitives[0].indices);
const sub=(a,b)=>a.map((x,i)=>x-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),dist=(a,b)=>Math.hypot(...sub(a,b)),len=a=>Math.hypot(...a),eps=1e-8;
const variants=[],metrics=[];
function n(v,i){const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3;return cross(sub(v.slice(b,b+3),v.slice(a,a+3)),sub(v.slice(c,c+3),v.slice(a,a+3)));}
for(const profile of npcAgeProfiles){
 const doc=buildNpcPortrait(source,profile,heroGltfBuilder,weldedNormals,{point:ageIdentityPoint,color:agePortraitColor}),a=auditPortableGltf(doc),r=decodePortrait(doc),prim=doc.meshes[0].primitives[0],p=r(prim.attributes.POSITION),d=prim.targets.map(t=>r(t.POSITION));
 const s={id:profile.id,...a,maxShift:0,ageFeatureShift:0,protectedShift:0,blinkDelta:0,minNeutralAreaRatio:1,minNeutralNormalDot:1,newDegenerate:0,newReversed:0,morphCases:0,baseMorphDegenerate:0,variantMorphDegenerate:0,baseMorphReversed:0,variantMorphReversed:0,previewCases:0,previewNegativeDots:0,previewDegenerate:0,minPreviewNormalDot:1};
 for(let i=0;i<p.length;i+=3){const b=base.slice(i,i+3),q=p.slice(i,i+3);s.maxShift=Math.max(s.maxShift,dist(b,q));s.ageFeatureShift=Math.max(s.ageFeatureShift,dist(q,identityPoint(b,profile)));const eye=Math.hypot(Math.abs(b[0])-.038,b[1]-.03,b[2]-.14)<=.031;if(b[1]<=-.115||b[1]>=.056||eye)s.protectedShift=Math.max(s.protectedShift,dist(b,q));if(eye)for(let j=0;j<2;j++)s.blinkDelta=Math.max(s.blinkDelta,dist(d[j].slice(i,i+3),baseD[j].slice(i,i+3)));}
 for(let i=0;i<ix.length;i+=3){const x=n(base,i),y=n(p,i);s.minNeutralAreaRatio=Math.min(s.minNeutralAreaRatio,len(y)/len(x));s.minNeutralNormalDot=Math.min(s.minNeutralNormalDot,dot(x,y)/(len(x)*len(y)));assert.ok(len(y)>1e-10&&dot(x,y)>0);}
 for(const l of [0,.5,1])for(const rr of [0,.5,1])for(const m of [0,.5,1]){const b=base.map((x,i)=>x+l*baseD[0][i]+rr*baseD[1][i]+m*baseD[2][i]),q=p.map((x,i)=>x+l*d[0][i]+rr*d[1][i]+m*d[2][i]);assert.ok(q.every(Number.isFinite));s.morphCases++;
  for(let i=0;i<ix.length;i+=3){const nb=n(base,i),np=n(p,i),xb=n(b,i),xp=n(q,i),bd=len(xb)<1e-10,pd=len(xp)<1e-10,br=dot(nb,xb)<0,pr=dot(np,xp)<0;s.baseMorphDegenerate+=+bd;s.variantMorphDegenerate+=+pd;s.baseMorphReversed+=+br;s.variantMorphReversed+=+pr;s.newDegenerate+=+(pd&&!bd);s.newReversed+=+(pr&&!br);}
 }
 // Diagnostic preview envelope only; not a full blink or certified continuous range.
 for(const l of [0,.03125,.0625,.09375,.125])for(const rr of [0,.03125,.0625,.09375,.125])for(const m of [0,.03125,.0625,.09375,.125]){const q=p.map((x,i)=>x+l*d[0][i]+rr*d[1][i]+m*d[2][i]);s.previewCases++;for(let i=0;i<ix.length;i+=3){const x=n(p,i),y=n(q,i),c=dot(x,y)/(len(x)*len(y));s.previewDegenerate+=+(len(y)<1e-10);s.previewNegativeDots+=+(c<0);s.minPreviewNormalDot=Math.min(s.minPreviewNormalDot,c);}}
 assert.ok(s.previewNegativeDots===0&&s.previewDegenerate===0&&s.minPreviewNormalDot>.3);
 assert.ok(s.protectedShift===0&&s.blinkDelta<eps&&s.minNeutralAreaRatio>.5&&s.minNeutralNormalDot>.75);
 variants.push({id:profile.id,doc});metrics.push(s);
}
const svg=portraitSheet(source,variants,decodePortrait);
if(process.argv.includes('--export')){const dir=new URL('./npc-age-generated/',import.meta.url);mkdirSync(dir,{recursive:true});for(const v of variants)writeFileSync(new URL(v.id+'.gltf',dir),JSON.stringify(v.doc));writeFileSync(new URL('preview.svg',dir),svg);}
console.log(JSON.stringify(metrics,null,2));
