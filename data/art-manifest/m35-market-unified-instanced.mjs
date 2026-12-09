import {capInstancingStudy} from "./m35-market-cap-instancing.mjs";
export function unifiedInstanceKit(control,dry,wet){
 const g=capInstancingStudy(control,dry),h=capInstancingStudy(control,wet);
 const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 if(!eq(g.control,h.control)||!eq(g.metrics,h.metrics)||!g.binary.every((v,i)=>v===h.binary[i]))throw Error("variant mismatch");
 for(const d of [g.control,g.pbr,h.pbr]){d.asset.generator="Trail Frontier M3.5 V11c.8 unified experimental cap instancing";d.buffers.forEach(b=>b.uri=b.uri.replace("../m35-market-wood-kit/","../m35-market-stone-kit/"))}
 const mips=(n,block)=>{let total=0;while(true){total+=Math.ceil(n/block)**2*16;if(n===1)break;n=Math.max(1,n>>1)}return total};
 const astc=[4,6,8].map(block=>({block,bytesPerThreeMapsWithMips:3*mips(128,block)}));
 return {control:g.control,dry:g.pbr,wet:h.pbr,binary:g.binary,metrics:{...g.metrics,geometryBytes:g.control.buffers.reduce((s,b)=>s+b.byteLength,0),textureBudget:{rgba8Base:196608,rgba8WithMips:262140,astcTheoretical:astc}}};
}
