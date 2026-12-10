/** Conservative M36 material bridge. Geometry, palette, rig and original normals are immutable.
 * Only review copies; no gameplay changes. Local UV masks require separately authored islands.
 */
import {bakeMaterial} from './m34-portable-pbr.mjs';
const recipes=Object.freeze({
 'M36 padding':'linen','M36 leather':'vegetable_leather','M36 iron':'forged_iron',
 'iron shell':'forged_iron','iron rim':'forged_iron','iron lining':'linen'
});
// Pinned M36 torso texture-generator approximate mean roughness (not a decoded source image).
const torsoRough=Object.freeze({'M36 padding':.91,'M36 leather':.785,'M36 iron':.50});
const clamp=x=>Math.min(1,Math.max(0,x));
export function bridgeM36(input,{size=128,grade=2,condition=1,seed=42,encodePNG}={}){
 if(!input?.asset||!Array.isArray(input.materials)||!Array.isArray(input.meshes)||typeof encodePNG!=='function')throw Error('expected glTF and PNG encoder');
 if(![64,128,256].includes(size)||!Number.isFinite(condition)||condition<0||condition>1||![0,1,2,3,4].includes(grade))throw Error('invalid bridge settings');
 if(input.asset.extras?.m34Bridge)throw Error('bridge already applied');
 const d=JSON.parse(JSON.stringify(input)),plan=[];
 const scope=new Set();
 for(const node of d.nodes??[]){
  if(!/^M36_(Equipment_|iron_(shell|rim|lining)$)/.test(node.name??''))continue;
  const mesh=d.meshes[node.mesh];if(!mesh)throw Error('missing M36 mesh');
  for(const p of mesh.primitives){
   const m=d.materials[p.material];
   if(!Object.hasOwn(recipes,m?.name??''))continue;
   if(!Number.isInteger(p.attributes?.TEXCOORD_0)||!Number.isInteger(p.attributes?.COLOR_0))throw Error('missing M36 UV/palette');
   scope.add(p.material);
  }
 }
 if(!scope.size)throw Error('no supported M36 surfaces');
 for(const node of d.nodes??[]){
  if(!Number.isInteger(node.mesh)||/^M36_(Equipment_|iron_(shell|rim|lining)$)/.test(node.name??''))continue;
  if(d.meshes[node.mesh]?.primitives.some(p=>scope.has(p.material)))throw Error('M36 material shared outside approved nodes');
 }
 d.images??=[];d.textures??=[];d.samplers??=[];
 const sampler=d.samplers.push({magFilter:9729,minFilter:9987,wrapS:10497,wrapT:10497})-1;
 const cached=new Map();
 for(const index of scope){
  const m=d.materials[index],recipe=recipes[m.name],p=m.pbrMetallicRoughness;
  if(!p||!Number.isFinite(p.roughnessFactor)||!Number.isFinite(p.metallicFactor)||p.roughnessFactor<0||p.roughnessFactor>1||p.metallicFactor<0||p.metallicFactor>1||p.baseColorTexture||m.occlusionTexture)throw Error('unexpected M36 material layout '+m.name);
  const replaced=!!p.metallicRoughnessTexture;
  if(replaced&&(!Object.hasOwn(torsoRough,m.name)||p.metallicRoughnessTexture.texCoord>0||p.metallicRoughnessTexture.extensions))throw Error('unreviewed existing ORM layout '+m.name);
  const anchor=p.roughnessFactor*(replaced?torsoRough[m.name]:1);
  const key=[recipe,anchor,p.metallicFactor].join(':');
  let texture=cached.get(key);
  if(texture===undefined){
   const base=bakeMaterial(recipe,size,4,seed,1),target=bakeMaterial(recipe,size,grade,seed,condition),orm=new Uint8Array(size*size*4);
   // Anchor the old palette and roughness baseline; blend bounded changes from the authored material.
   // Do not sample a new normal or base-color map; preserve old COLOR_0 modulation.
   let sum=0;for(let i=1;i<base.orm.length;i+=4)sum+=base.orm[i]/255;
   const mean=sum/(size*size);
   for(let i=0;i<orm.length;i+=4){
    orm[i]=255;
    orm[i+1]=Math.round(255*clamp(anchor+.7*(target.orm[i+1]-base.orm[i+1])/255+.16*(base.orm[i+1]/255-mean)));
    orm[i+2]=Math.round(p.metallicFactor*target.orm[i+2]);
    orm[i+3]=255;
   }
   const uri=encodePNG(orm,size);
   if(typeof uri!=='string'||!uri.startsWith('data:image/png;base64,')||uri.length<32)throw Error('invalid encoder output');
   const image=d.images.push({name:'M34 '+key+' ORM',uri})-1;
   texture=d.textures.push({source:image,sampler})-1;cached.set(key,texture);
  }
  p.metallicRoughnessTexture={index:texture};p.metallicFactor=1;p.roughnessFactor=1;
  plan.push({material:m.name,recipe,texture,replaced,roughnessAnchor:anchor,anchorSource:replaced?'M36 generator approximate mean':'original glTF factor',localWear:false});
 }
 const report={size,grade,condition,seed,surfaces:plan.length,uniqueNewTextures:cached.size,addedSamplerMaterials:plan.filter(x=>!x.replaced).length,estimatedNewRGBA8MipBytes:Math.ceil(cached.size*size*size*4*4/3),plan};
 d.asset.extras={...d.asset.extras,m34Bridge:report};return {doc:d,report};
}
