import { regionalLodRecipe } from '../../client/src/render/gfx/regional-village-lod-recipe.mjs';
import { regionalAtlasView } from '../../client/src/render/gfx/regional-village-atlas-raster.mjs';
const dims={"house":[4.6,5.4],"barn":[6,7],"forge":[5,5.6],"dock":[4,7.5],"watchtower":[3.6,3.6]},palettes={"meadow":{"wood":9597001,"edge":5586217,"stone":11182996,"roof":10057545},"forest":{"wood":7491641,"edge":4469545,"stone":7960682,"roof":5133636},"lake":{"wood":9668469,"edge":6181186,"stone":9608341,"roof":5466985},"ridge":{"wood":8942681,"edge":5327680,"stone":8947329,"roof":5396058},"lighthouse":{"wood":11575690,"edge":7102027,"stone":11577749,"roof":8344902}},iron={"meadow":6446932,"forest":5593427,"lake":5857631,"ridge":6710890,"lighthouse":6977398};
function run(recipe,view,dims,palettes,iron) {
 let cases=0,checks=0,minOpaque=4096,maxOpaque=0;const ok=(v,m)=>{checks++;if(!v)throw Error(m)};
 for(const [k,[w,d]] of Object.entries(dims))for(const [r,p] of Object.entries(palettes))for(const axis of (k==='dock'?['front','side','top']:['front','side'])){
  const parts=recipe(k,r,'mid',w,d),base=view(parts,p,axis),variants=[base,view(parts,{...p,wood:p.stone},axis),view(parts,{...p,wood:iron[r]},axis)];
  for(const v of variants){cases++;let opaque=0;for(let i=0;i<4096;i++){
   const a=v.rgba[i*4+3];ok(a===0||a===255,'alpha');ok(a===base.rgba[i*4+3],'same silhouette');if(a)opaque++;
   if(i%64<2||i%64>=62||Math.floor(i/64)<2||Math.floor(i/64)>=62)ok(a===0,'padding');
  }minOpaque=Math.min(minOpaque,opaque);maxOpaque=Math.max(maxOpaque,opaque);ok(opaque>0,'empty');ok(v.bounds.every(Number.isFinite),'bounds');ok(v.bounds.every((x,i)=>x===base.bounds[i]),'stable bounds');}
  for(const v of variants.slice(1))ok(v.rgba.some((x,i)=>i%4!==3&&base.rgba[i+3-i%4]===255&&x!==base.rgba[i]),'material visible');
  if(k==='dock'&&axis!=='top')ok(base.bounds[3]-base.bounds[2]<2,'dock height');
  if(k==='dock'&&axis==='top')ok(base.bounds[3]-base.bounds[2]>7,'dock deck depth');
 }
 return {cases,checks,minOpaque,maxOpaque};
}
console.log(JSON.stringify(run(regionalLodRecipe,regionalAtlasView,dims,palettes,iron)));

let depthChecks=0;
const p={wood:0xaabbcc,stone:0x112233,roof:0x778899,edge:0x010203};
const ok=(x)=>{depthChecks++;if(!x)throw Error('depth test failed')};
for(const axis of ['front','side','top']){
 const d=axis==='front'?[0,0,1]:axis==='side'?[1,0,0]:[0,1,0];
 const parts=[{shape:'box',key:'wood',p:[0,0,0],size:[1,1,1]},{shape:'box',key:'stone',p:d,size:[1,1,1]}];
 const a=regionalAtlasView(parts,p,axis),b=regionalAtlasView(parts.slice().reverse(),p,axis);
 ok(a.rgba.every((v,i)=>v===b.rgba[i]));
 const k=(32*64+32)*4;ok(a.rgba[k]===17&&a.rgba[k+1]===34&&a.rgba[k+2]===51&&a.rgba[k+3]===255);
}
console.log(JSON.stringify({depthChecks}));
