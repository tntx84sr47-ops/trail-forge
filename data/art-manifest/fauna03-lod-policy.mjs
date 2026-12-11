import {farClips,farSource} from "./fauna03-far-gltf.mjs";
// Presentation recommendations only; screen height supplied by host, no culling of simulation.
export function faunaLodAdvice({kind,previous="mid",pixels,clip,visible=true,flat=false}){
 if(!["deer","boar","raccoon"].includes(kind)||!["near","mid","far","hidden"].includes(previous)||!Number.isFinite(pixels)||pixels<0||typeof clip!=="string")throw Error("LOD input");
 const canFar=flat&&farClips.includes(clip);
 if(!visible||pixels<=(previous==="hidden"?5:3))return {tier:"hidden",poseHz:0,reason:"screen/visibility",simulationUnaffected:true};
 let tier=previous;
 if(previous==="hidden")tier=pixels>=120?"near":canFar&&pixels<=40?"far":"mid";
 else if(previous==="near")tier=pixels<96?(canFar&&pixels<=40?"far":"mid"):"near";
 else if(previous==="mid")tier=pixels>=120?"near":canFar&&pixels<=40?"far":"mid";
 else tier=pixels>=120?"near":!canFar||pixels>=52?"mid":"far";
 return {tier,poseHz:tier==="near"?60:tier==="mid"?30:pixels<=20?15:kind==="deer"?20:30,reason:tier==="far"?"flat supported clip":!canFar?"preserve base clip or terrain":"screen hysteresis",simulationUnaffected:true};
}
export function faunaPaletteKey(kind,individual,tier){
 if(!Number.isSafeInteger(individual)||!["near","mid","far"].includes(tier))throw Error("palette key");const s=farSource(kind),n=(Math.imul(individual|0,2654435761)>>>0)%s.variants.length;
 return {kind,tier,variant:s.variants[n],seed:s.seed,key:[kind,tier,s.variants[n],s.seed].join(":")};
}
// Shared local flat pose cache; phase remains host-supplied and independent per animal.
export function buildFarPoseTable(mesh,clip,hz=15){
 if(mesh.tier!=="far"||!farClips.includes(clip)||!Number.isInteger(hz)||hz<8||hz>60)throw Error("pose table inputs");
 const s=farSource(mesh.kind),period=s.pose(mesh,clip,0).period,N=Math.ceil(period*hz),frames=Array.from({length:N+1},(_,i)=>{const p=s.pose(mesh,clip,i/N);return {rootY:p.rootY,angles:p.angles};});
 return {kind:mesh.kind,clip,period,hz,N,frames,joints:mesh.bones.length};
}
export function sampleFarPose(table,phase){
 if(!Number.isFinite(phase))throw Error("phase");const x=((phase%1)+1)%1*table.N,i=Math.min(table.N-1,Math.floor(x)),t=x-i,a=table.frames[i],b=table.frames[i+1],tau=2*Math.PI;
 return {rootY:a.rootY+(b.rootY-a.rootY)*t,angles:a.angles.map((v,k)=>v+t*(((b.angles[k]-v+Math.PI)%tau+tau)%tau-Math.PI))};
}
